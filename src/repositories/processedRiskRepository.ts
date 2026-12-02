import type {
  ProcessedGridFeature,
  ProcessedGridContext,
  ProcessedRiskReconstruction,
  ProcessedRiskOutlook,
  ProcessedRiskDataset,
  ProcessedRiskManifest,
  ProcessedRiskObservation,
} from '@/types/processedRisk'
import type { QuarterNumber } from '@/types/viewModels/common'
import type { RiskDataModeVM } from '@/types/viewModels/riskForecast'
import type {
  GridGeometryCollectionVM,
  GridGeometryVM,
} from '@/types/viewModels/map'

export type ProcessedJsonLoader = (url: string) => Promise<unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`processed 数据加载失败：${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<unknown>
}

function resolveSiblingUrl(manifestUrl: string, filename: string) {
  if (filename.startsWith('/')) return filename
  const separatorIndex = manifestUrl.lastIndexOf('/')
  return `${manifestUrl.slice(0, separatorIndex + 1)}${filename}`
}

function parseManifest(payload: unknown): ProcessedRiskManifest {
  if (!isRecord(payload) || payload.schemaVersion !== 'mosquitoai_processed_risk_v4') {
    throw new Error('processed 风险清单格式不正确')
  }
  if (payload.classificationVersion !== 'gzcdc_rmax_v1') {
    throw new Error('processed 风险分类版本不是 gzcdc_rmax_v1')
  }
  if (!Array.isArray(payload.availableYears) || !Array.isArray(payload.availableQuarters)) {
    throw new Error('processed 风险清单缺少年份或季度')
  }
  return payload as unknown as ProcessedRiskManifest
}

function decodeCompactTable<TRecord extends object>(payload: unknown): TRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.columns) || !Array.isArray(payload.rows)) {
    throw new Error('processed 紧凑表格式不正确')
  }
  const columns = payload.columns
  if (!columns.every((column) => typeof column === 'string')) {
    throw new Error('processed 紧凑表包含无效列名')
  }

  return payload.rows.map((rawRow, index) => {
    if (!Array.isArray(rawRow) || rawRow.length !== columns.length) {
      throw new Error(`processed 紧凑表第 ${index + 1} 行列数不一致`)
    }
    return Object.fromEntries(columns.map((column, columnIndex) => [column, rawRow[columnIndex]])) as TRecord
  })
}

function parseGeometry(payload: unknown): GridGeometryCollectionVM {
  if (!isRecord(payload) || payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) {
    throw new Error('processed 网格几何不是有效 FeatureCollection')
  }

  return {
    type: 'FeatureCollection',
    features: payload.features.map((rawFeature, index) => {
      if (!isRecord(rawFeature) || !isRecord(rawFeature.properties) || !isRecord(rawFeature.geometry)) {
        throw new Error(`processed 网格几何第 ${index + 1} 个要素格式不正确`)
      }
      const gridId = rawFeature.properties.grid_id
      const geometryType = rawFeature.geometry.type
      if (typeof gridId !== 'string' || (geometryType !== 'Polygon' && geometryType !== 'MultiPolygon')) {
        throw new Error(`processed 网格几何第 ${index + 1} 个要素缺少 grid_id 或多边形`)
      }
      return {
        id: gridId,
        geometry: rawFeature.geometry as unknown as GridGeometryVM,
      }
    }),
  }
}

/**
 * repository 只负责静态资源加载、缓存和 DTO 恢复，不计算业务统计。
 * TODO：接入 FastAPI 后由 API repository 返回相同 ProcessedRiskDataset，Adapter 无需变化。
 */
export function createProcessedRiskRepository(
  manifestUrl: string,
  jsonLoader: ProcessedJsonLoader = fetchJson,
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

  /**
   * 专题分析只需要网格几何和当前季度特征。单独暴露这一入口，避免热点页为复用
   * geometry 而额外下载四个风险时间片；后续 FastAPI 也可保持相同网格上下文契约。
   */
  async function loadGridContext(quarter: QuarterNumber): Promise<ProcessedGridContext> {
    const manifest = await loadManifest()
    const featureFile = manifest.featureFiles[String(quarter)]
    if (!featureFile) throw new Error(`processed 清单缺少 Q${quarter} 特征分片`)
    const [geometryPayload, featurePayload] = await Promise.all([
      loadCached(resolveSiblingUrl(manifestUrl, manifest.geometryFile)),
      loadCached(resolveSiblingUrl(manifestUrl, featureFile)),
    ])
    return {
      manifest,
      geometry: parseGeometry(geometryPayload),
      features: decodeCompactTable<ProcessedGridFeature>(featurePayload),
    }
  }

  async function loadForecastDataset(
    year: number,
    quarter: QuarterNumber,
    mode: RiskDataModeVM = 'monitoring',
  ): Promise<ProcessedRiskDataset> {
    const manifest = await loadManifest()
    const availableYears: readonly number[] = mode === 'future-outlook'
      ? manifest.futureOutlookYears
      : manifest.availableYears
    if (!availableYears.includes(year)) throw new Error(`${year} 年不在当前风险模式的数据范围内`)
    if (!manifest.availableQuarters.includes(quarter)) throw new Error(`Q${quarter} 不在 processed 数据范围内`)

    const featureFile = manifest.featureFiles[String(quarter)]
    if (!featureFile) throw new Error(`processed 清单缺少 Q${quarter} 特征分片`)
    const recordEntries = manifest.availableQuarters.map((availableQuarter) => {
      const key = `${year}-Q${availableQuarter}`
      const filename = mode === 'monitoring'
        ? manifest.observationFiles[key]
        : mode === 'historical-reconstruction'
          ? manifest.historicalReconstructionFiles[key]
          : manifest.futureOutlookFiles[key]
      if (!filename) {
        const label = mode === 'monitoring'
          ? '监测'
          : mode === 'historical-reconstruction'
            ? '历史重建'
            : '2026 风险展望'
        throw new Error(`processed 清单缺少 ${key} ${label}分片`)
      }
      return [availableQuarter, filename] as const
    })

    const [geometryPayload, featurePayload, ...recordPayloads] = await Promise.all([
      loadCached(resolveSiblingUrl(manifestUrl, manifest.geometryFile)),
      loadCached(resolveSiblingUrl(manifestUrl, featureFile)),
      ...recordEntries.map(([, filename]) => loadCached(resolveSiblingUrl(manifestUrl, filename))),
    ])
    const common = {
      manifest,
      geometry: parseGeometry(geometryPayload),
      features: decodeCompactTable<ProcessedGridFeature>(featurePayload),
    }
    if (mode === 'historical-reconstruction') {
      const yearReconstructions = Object.fromEntries(
        recordEntries.map(([availableQuarter], index) => [
          availableQuarter,
          decodeCompactTable<ProcessedRiskReconstruction>(recordPayloads[index]),
        ]),
      ) as Record<QuarterNumber, ProcessedRiskReconstruction[]>
      return {
        ...common,
        mode,
        reconstructions: yearReconstructions[quarter],
        yearReconstructions,
      }
    }
    if (mode === 'future-outlook') {
      const yearOutlooks = Object.fromEntries(
        recordEntries.map(([availableQuarter], index) => [
          availableQuarter,
          decodeCompactTable<ProcessedRiskOutlook>(recordPayloads[index]),
        ]),
      ) as Record<QuarterNumber, ProcessedRiskOutlook[]>
      return {
        ...common,
        mode,
        outlooks: yearOutlooks[quarter],
        yearOutlooks,
      }
    }

    const yearObservations = Object.fromEntries(
      recordEntries.map(([availableQuarter], index) => [
        availableQuarter,
        decodeCompactTable<ProcessedRiskObservation>(recordPayloads[index]),
      ]),
    ) as Record<QuarterNumber, ProcessedRiskObservation[]>
    return {
      ...common,
      mode,
      observations: yearObservations[quarter],
      yearObservations,
    }
  }

  return {
    loadManifest,
    loadGridContext,
    loadForecastDataset,
  }
}
