import type {
  ProcessedSceneDataset,
  ProcessedSceneGridRecord,
  ProcessedSceneManifest,
  ProcessedScenePoiCatalog,
  ProcessedScenePoiRecord,
} from '@/types/processedScene'
import type { QuarterNumber } from '@/types/viewModels/common'
import type {
  GridGeometryCollectionVM,
  GridGeometryVM,
} from '@/types/viewModels/map'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

export type ProcessedSceneJsonLoader = (url: string) => Promise<unknown>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`processed Scene数据加载失败：${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<unknown>
}

function resolveSiblingUrl(manifestUrl: string, filename: string) {
  if (filename.startsWith('/')) return filename
  const separatorIndex = manifestUrl.lastIndexOf('/')
  return `${manifestUrl.slice(0, separatorIndex + 1)}${filename}`
}

function parseManifest(payload: unknown): ProcessedSceneManifest {
  if (!isRecord(payload) || payload.schemaVersion !== 'mosquitoai_processed_scene_v1') {
    throw new Error('processed Scene清单格式不正确')
  }
  if (!Array.isArray(payload.availableYears) || !Array.isArray(payload.availableQuarters)) {
    throw new Error('processed Scene清单缺少年份或季度')
  }
  return payload as unknown as ProcessedSceneManifest
}

function decodeCompactTable<TRecord extends object>(payload: unknown): TRecord[] {
  if (!isRecord(payload) || !Array.isArray(payload.columns) || !Array.isArray(payload.rows)) {
    throw new Error('processed Scene紧凑表格式不正确')
  }
  if (!payload.columns.every((column) => typeof column === 'string')) {
    throw new Error('processed Scene紧凑表包含无效列名')
  }
  const columns = payload.columns as string[]
  return payload.rows.map((rawRow, index) => {
    if (!Array.isArray(rawRow) || rawRow.length !== columns.length) {
      throw new Error(`processed Scene紧凑表第 ${index + 1} 行列数不一致`)
    }
    return Object.fromEntries(
      columns.map((column, columnIndex) => [column, rawRow[columnIndex]]),
    ) as TRecord
  })
}

function parseGeometry(payload: unknown): GridGeometryCollectionVM {
  if (!isRecord(payload) || payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) {
    throw new Error('processed Scene网格几何不是有效FeatureCollection')
  }
  return {
    type: 'FeatureCollection',
    features: payload.features.map((feature, index) => {
      if (!isRecord(feature) || !isRecord(feature.properties) || !isRecord(feature.geometry)) {
        throw new Error(`processed Scene网格几何第 ${index + 1} 个要素格式不正确`)
      }
      const gridId = feature.properties.grid_id
      const geometryType = feature.geometry.type
      if (typeof gridId !== 'string' || (geometryType !== 'Polygon' && geometryType !== 'MultiPolygon')) {
        throw new Error(`processed Scene网格几何第 ${index + 1} 个要素缺少grid_id或多边形`)
      }
      return { id: gridId, geometry: feature.geometry as unknown as GridGeometryVM }
    }),
  }
}

function parseDistrictBoundaries(payload: unknown): SceneDistrictBoundaryCollectionVM {
  if (!isRecord(payload) || payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) {
    throw new Error('processed Scene区县边界不是有效FeatureCollection')
  }
  return {
    type: 'FeatureCollection',
    features: payload.features.map((feature, index) => {
      if (!isRecord(feature) || !isRecord(feature.properties) || !isRecord(feature.geometry)) {
        throw new Error(`processed Scene区县边界第 ${index + 1} 个要素格式不正确`)
      }
      const districtId = feature.properties.districtId
      const districtName = feature.properties.districtName
      const geometryType = feature.geometry.type
      if (typeof districtId !== 'string' || typeof districtName !== 'string'
        || (geometryType !== 'Polygon' && geometryType !== 'MultiPolygon')) {
        throw new Error(`processed Scene区县边界第 ${index + 1} 个要素字段不正确`)
      }
      return {
        type: 'Feature',
        properties: { districtId: districtId as `district-${string}`, districtName },
        geometry: feature.geometry as unknown as GridGeometryVM,
      }
    }),
  }
}

/**
 * 每次只恢复当前year+quarter的轻量Scene事实；geometry、POI和边界按URL缓存。
 * TODO：接入FastAPI后只替换jsonLoader，返回的ProcessedSceneDataset保持不变。
 */
export function createProcessedSceneRepository(
  manifestUrl: string,
  jsonLoader: ProcessedSceneJsonLoader = fetchJson,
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

  async function loadDataset(year: number, quarter: QuarterNumber): Promise<ProcessedSceneDataset> {
    const manifest = await loadManifest()
    if (!manifest.availableYears.includes(year)) throw new Error(`${year}年不在Scene数据范围内`)
    if (!manifest.availableQuarters.includes(quarter)) throw new Error(`Q${quarter}不在Scene数据范围内`)
    const periodKey = `${year}-Q${quarter}`
    const periodFile = manifest.periodFiles[periodKey]
    if (!periodFile) throw new Error(`Scene清单缺少 ${periodKey} 分片`)

    const [periodPayload, geometryPayload, poiPayload, districtPayload] = await Promise.all([
      loadCached(resolveSiblingUrl(manifestUrl, periodFile)),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.geometryFile)),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.poiFile)),
      loadCached(resolveSiblingUrl(manifestUrl, manifest.districtBoundaryFile)),
    ])
    const records = decodeCompactTable<ProcessedSceneGridRecord>(periodPayload)
    const gridById = new Map(records.map((record) => [record.grid_id, record]))
    if (records.length !== manifest.gridCount || gridById.size !== records.length) {
      throw new Error(`${periodKey} Scene网格数量或grid_id唯一性不正确`)
    }
    return {
      manifest,
      geometry: parseGeometry(geometryPayload),
      records,
      gridById,
      pois: decodeCompactTable<ProcessedScenePoiRecord>(poiPayload),
      districtBoundaries: parseDistrictBoundaries(districtPayload),
    }
  }

  async function loadPoiCatalogInternal(): Promise<ProcessedScenePoiCatalog> {
    const manifest = await loadManifest()
    const poiPayload = await loadCached(resolveSiblingUrl(manifestUrl, manifest.poiFile))
    const pois = decodeCompactTable<ProcessedScenePoiRecord>(poiPayload)
    const allowedTypes = new Set(['school', 'hospital', 'market'])
    const ids = new Set<string>()
    const typeCounts: Record<'school' | 'hospital' | 'market', number> = {
      school: 0,
      hospital: 0,
      market: 0,
    }

    for (const [index, poi] of pois.entries()) {
      if (typeof poi.poi_id !== 'string' || poi.poi_id.trim().length === 0) {
        throw new Error(`processed Scene POI第 ${index + 1} 行缺少poi_id`)
      }
      if (ids.has(poi.poi_id)) {
        throw new Error(`processed Scene POI存在重复poi_id：${poi.poi_id}`)
      }
      ids.add(poi.poi_id)
      if (!allowedTypes.has(poi.poi_type)) {
        throw new Error(`processed Scene POI存在未知类型：${String(poi.poi_type)}`)
      }
      if (typeof poi.name !== 'string' && poi.name !== null) {
        throw new Error(`processed Scene POI第 ${index + 1} 行name格式不正确`)
      }
      if (!Number.isFinite(poi.wgs84_lon) || !Number.isFinite(poi.wgs84_lat)) {
        throw new Error(`processed Scene POI第 ${index + 1} 行坐标不是有限数值`)
      }
      if (typeof poi.district_code !== 'string' || poi.district_code.trim().length === 0) {
        throw new Error(`processed Scene POI第 ${index + 1} 行缺少district_code`)
      }
      if (typeof poi.grid_id !== 'string' || poi.grid_id.trim().length === 0) {
        throw new Error(`processed Scene POI第 ${index + 1} 行缺少grid_id`)
      }
      typeCounts[poi.poi_type] += 1
    }

    if (pois.length !== manifest.poiCount) {
      throw new Error(`processed Scene POI数量不正确：期望${manifest.poiCount}，实际${pois.length}`)
    }
    if (JSON.stringify(typeCounts) !== JSON.stringify(manifest.poiTypeCounts)) {
      throw new Error(`processed Scene POI类型计数不正确：期望${JSON.stringify(manifest.poiTypeCounts)}，实际${JSON.stringify(typeCounts)}`)
    }
    return { manifest, pois }
  }

  let poiCatalogPromise: Promise<ProcessedScenePoiCatalog> | null = null

  function loadPoiCatalog(): Promise<ProcessedScenePoiCatalog> {
    if (poiCatalogPromise) return poiCatalogPromise
    const pending = loadPoiCatalogInternal().catch((error: unknown) => {
      poiCatalogPromise = null
      throw error
    })
    poiCatalogPromise = pending
    return pending
  }

  return { loadManifest, loadDataset, loadPoiCatalog }
}
