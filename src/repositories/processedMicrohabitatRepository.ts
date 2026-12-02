import { processedRiskAssetManifestUrl } from '@/generated/processedRiskManifest'
import type {
  ProcessedAttributionMetadata,
  ProcessedAnnualDominantDriver,
  ProcessedGlobalAttribution,
  ProcessedGridAttribution,
  ProcessedHotspotMicrohabitatComparison,
  ProcessedMicrohabitatDataset,
  ProcessedMicrohabitatDistrictSummary,
  ProcessedMicrohabitatManifest,
  ProcessedMicrohabitatProfile,
} from '@/types/processedMicrohabitat'
import type { ProcessedGridContext } from '@/types/processedRisk'
import type { QuarterNumber } from '@/types/viewModels/common'
import { createProcessedRiskRepository } from './processedRiskRepository'

export type ProcessedMicrohabitatJsonLoader = (url: string) => Promise<unknown>
export type ProcessedMicrohabitatGridContextLoader = (
  quarter: QuarterNumber,
) => Promise<ProcessedGridContext>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`processed 环境归因数据加载失败：${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<unknown>
}

function resolveSiblingUrl(manifestUrl: string, filename: string) {
  if (filename.startsWith('/')) return filename
  const separatorIndex = manifestUrl.lastIndexOf('/')
  return `${manifestUrl.slice(0, separatorIndex + 1)}${filename}`
}

function parseManifest(payload: unknown): ProcessedMicrohabitatManifest {
  if (!isRecord(payload) || payload.schemaVersion !== 'mosquitoai_processed_microhabitat_v1') {
    throw new Error('processed 环境归因清单格式不正确')
  }
  if (!Array.isArray(payload.availableQuarters) || !Array.isArray(payload.hotspotYears)) {
    throw new Error('processed 环境归因清单缺少季度或历史热点年份')
  }
  return payload as unknown as ProcessedMicrohabitatManifest
}

function decodeCompactTable<TRecord extends object>(payload: unknown): TRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.columns) || !Array.isArray(payload.rows)) {
    throw new Error('processed 环境归因紧凑表格式不正确')
  }
  const columns = payload.columns
  if (!columns.every((column) => typeof column === 'string')) {
    throw new Error('processed 环境归因紧凑表包含无效列名')
  }
  return payload.rows.map((rawRow, index) => {
    if (!Array.isArray(rawRow) || rawRow.length !== columns.length) {
      throw new Error(`processed 环境归因紧凑表第 ${index + 1} 行列数不一致`)
    }
    return Object.fromEntries(
      columns.map((column, columnIndex) => [column, rawRow[columnIndex]]),
    ) as TRecord
  })
}

const sharedRiskRepository = createProcessedRiskRepository(processedRiskAssetManifestUrl)

/**
 * M4 Repository 只加载当前 SHAP 季度与当前历史热点比较时间片；静态画像和区汇总会缓存。
 * TODO：接入 FastAPI 后返回同一 ProcessedMicrohabitatDataset，页面和 Mapper 无需理解接口字段。
 */
export function createProcessedMicrohabitatRepository(
  manifestUrl: string,
  jsonLoader: ProcessedMicrohabitatJsonLoader = fetchJson,
  gridContextLoader: ProcessedMicrohabitatGridContextLoader = (quarter) =>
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
    attributionQuarter: QuarterNumber,
    hotspotYear: number,
    hotspotQuarter: QuarterNumber,
    includeAttribution = true,
  ): Promise<ProcessedMicrohabitatDataset> {
    const manifest = await loadManifest()
    if (!manifest.availableQuarters.includes(attributionQuarter)) {
      throw new Error(`Q${attributionQuarter} 不在环境归因季度范围内`)
    }
    if (includeAttribution && !manifest.hotspotYears.includes(hotspotYear)) {
      throw new Error(`${hotspotYear} 年不在 M4 历史热点比较范围内`)
    }
    const globalFile = manifest.globalAttributionFiles[String(attributionQuarter)]
    const localFile = manifest.gridAttributionFiles[String(attributionQuarter)]
    const hotspotFile = manifest.hotspotComparisonFiles[`${hotspotYear}-Q${hotspotQuarter}`]
    if (includeAttribution && (!globalFile || !localFile || !hotspotFile)) {
      throw new Error('processed 环境归因清单缺少当前季度或历史热点分片')
    }

    const [globalPayload, localPayload, profilePayload, districtPayload, hotspotPayload, metadataPayload, annualDominantDriverPayload, gridContext] = await Promise.all([
      includeAttribution && globalFile
        ? loadCached(resolveSiblingUrl(manifestUrl, globalFile))
        : Promise.resolve(null),
      includeAttribution && localFile
        ? loadCached(resolveSiblingUrl(manifestUrl, localFile))
        : Promise.resolve(null),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.profileFile)),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.districtSummaryFile)),
      includeAttribution && hotspotFile
        ? loadCached(resolveSiblingUrl(manifestUrl, hotspotFile))
        : Promise.resolve(null),
      includeAttribution
        ? loadCached(resolveSiblingUrl(manifestUrl, manifest.metadataFile))
        : Promise.resolve(null),
      manifest.annualDominantDriverFile
        ? loadCached(resolveSiblingUrl(manifestUrl, manifest.annualDominantDriverFile))
        : Promise.resolve(null),
      gridContextLoader(attributionQuarter),
    ])

    return {
      manifest,
      gridContext,
      globalAttribution: globalPayload
        ? decodeCompactTable<ProcessedGlobalAttribution>(globalPayload)
        : [],
      localAttribution: localPayload
        ? decodeCompactTable<ProcessedGridAttribution>(localPayload)
        : [],
      profiles: decodeCompactTable<ProcessedMicrohabitatProfile>(profilePayload),
      districtSummary: decodeCompactTable<ProcessedMicrohabitatDistrictSummary>(districtPayload),
      hotspotComparison: hotspotPayload
        ? decodeCompactTable<ProcessedHotspotMicrohabitatComparison>(hotspotPayload)
        : [],
      metadata: metadataPayload
        ? decodeCompactTable<ProcessedAttributionMetadata>(metadataPayload)
        : [],
      annualDominantDrivers: annualDominantDriverPayload
        ? decodeCompactTable<ProcessedAnnualDominantDriver>(annualDominantDriverPayload)
        : [],
    }
  }

  return { loadManifest, loadDataset }
}
