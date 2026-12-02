import { processedRiskAssetManifestUrl } from '@/generated/processedRiskManifest'
import type {
  ProcessedGistarRecord,
  ProcessedHotspotDataset,
  ProcessedHotspotExposure,
  ProcessedHotspotManifest,
  ProcessedHotspotMigration,
  ProcessedLisaRecord,
} from '@/types/processedHotspot'
import type { ProcessedGridContext } from '@/types/processedRisk'
import type { QuarterNumber } from '@/types/viewModels/common'
import type { HotspotAnalysisModeVM } from '@/types/viewModels/hotspot'
import { createProcessedRiskRepository } from './processedRiskRepository'

export type ProcessedHotspotJsonLoader = (url: string) => Promise<unknown>
export type ProcessedGridContextLoader = (
  quarter: QuarterNumber,
) => Promise<ProcessedGridContext>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`processed 热点数据加载失败：${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<unknown>
}

function resolveSiblingUrl(manifestUrl: string, filename: string) {
  if (filename.startsWith('/')) return filename
  const separatorIndex = manifestUrl.lastIndexOf('/')
  return `${manifestUrl.slice(0, separatorIndex + 1)}${filename}`
}

function parseManifest(payload: unknown): ProcessedHotspotManifest {
  if (!isRecord(payload) || payload.schemaVersion !== 'mosquitoai_processed_hotspot_v1') {
    throw new Error('processed 热点清单格式不正确')
  }
  if (!Array.isArray(payload.availableYears) || !Array.isArray(payload.availableQuarters)) {
    throw new Error('processed 热点清单缺少年份或季度')
  }
  return payload as unknown as ProcessedHotspotManifest
}

function decodeCompactTable<TRecord extends object>(payload: unknown): TRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.columns) || !Array.isArray(payload.rows)) {
    throw new Error('processed 热点紧凑表格式不正确')
  }
  const columns = payload.columns
  if (!columns.every((column) => typeof column === 'string')) {
    throw new Error('processed 热点紧凑表包含无效列名')
  }
  return payload.rows.map((rawRow, index) => {
    if (!Array.isArray(rawRow) || rawRow.length !== columns.length) {
      throw new Error(`processed 热点紧凑表第 ${index + 1} 行列数不一致`)
    }
    return Object.fromEntries(
      columns.map((column, columnIndex) => [column, rawRow[columnIndex]]),
    ) as TRecord
  })
}

const sharedRiskRepository = createProcessedRiskRepository(processedRiskAssetManifestUrl)

/**
 * 热点 Repository 只负责按时间片加载、缓存和 DTO 恢复。网格几何与季度特征
 * 始终来自风险 processed 资产，避免复制第二份 7,866 格 geometry。
 */
export function createProcessedHotspotRepository(
  manifestUrl: string,
  jsonLoader: ProcessedHotspotJsonLoader = fetchJson,
  gridContextLoader: ProcessedGridContextLoader = (quarter) =>
    sharedRiskRepository.loadGridContext(quarter),
) {
  const cache = new Map<string, Promise<unknown>>()

  function loadCached(url: string) {
    const cached = cache.get(url)
    if (cached) return cached
    const pending = jsonLoader(url).catch((error: unknown) => {
      cache.delete(url)
      throw error
    })
    cache.set(url, pending)
    return pending
  }

  async function loadManifest() {
    return parseManifest(await loadCached(manifestUrl))
  }

  async function loadDataset(
    year: number,
    quarter: QuarterNumber,
    mode: HotspotAnalysisModeVM,
  ): Promise<ProcessedHotspotDataset> {
    const manifest = await loadManifest()
    if (!manifest.availableYears.includes(year)) throw new Error(`${year} 年不在热点数据范围内`)
    if (!manifest.availableQuarters.includes(quarter)) throw new Error(`Q${quarter} 不在热点数据范围内`)
    const periodKey = `${year}-Q${quarter}`
    const recordFile = mode === 'lisa'
      ? manifest.lisaFiles[periodKey]
      : manifest.gistarFiles[periodKey]
    if (!recordFile) throw new Error(`热点清单缺少 ${periodKey} ${mode} 分片`)

    const [recordPayload, migrationPayload, exposurePayload, gridContext] = await Promise.all([
      loadCached(resolveSiblingUrl(manifestUrl, recordFile)),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.migrationFile)),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.exposureFile)),
      gridContextLoader(quarter),
    ])
    const common = {
      manifest,
      gridContext,
      migration: decodeCompactTable<ProcessedHotspotMigration>(migrationPayload),
      exposure: decodeCompactTable<ProcessedHotspotExposure>(exposurePayload),
    }
    if (mode === 'lisa') {
      return {
        ...common,
        mode,
        records: decodeCompactTable<ProcessedLisaRecord>(recordPayload),
      }
    }
    return {
      ...common,
      mode,
      records: decodeCompactTable<ProcessedGistarRecord>(recordPayload),
    }
  }

  return { loadManifest, loadDataset }
}
