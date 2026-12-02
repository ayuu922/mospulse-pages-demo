import type {
  ProcessedFutureRiskDataset,
  ProcessedHistoricalRiskDataset,
  ProcessedRiskDataset,
} from '@/types/processedRisk'
import type { GridGeometryVM, MapViewModel, RiskLevelVM } from '@/types/viewModels/map'
import type { RiskDataModeVM } from '@/types/viewModels/riskForecast'
import type { RiskScenePageVM, ScenePoiVM } from '@/types/viewModels/riskScene'

export type RuntimeRiskSource = 'monitoring' | 'historical_reconstruction' | 'future_outlook'

export interface MapGisRuntimeGridProperties {
  gridId: string
  district: string
  districtCode: string
  riskValue: number | null
  riskLevel: RiskLevelVM | null
  riskSource: RuntimeRiskSource
  extrusionHeight: number
  fillColor?: string
  riskLevelHeight?: number
  rmaxVisualHeight?: number
  gistarClass?: string
  formalHotspot?: boolean
  lisaCluster?: string
  candidatePriorityLabel?: string
}

export interface MapGisRuntimeGridFeature {
  type: 'Feature'
  id: string
  geometry: GridGeometryVM
  properties: MapGisRuntimeGridProperties
}

export interface MapGisRuntimeGridCollection {
  type: 'FeatureCollection'
  features: MapGisRuntimeGridFeature[]
  /** 只由 runtime 使用的稳定内容版本；不序列化完整 7866-feature source。 */
  contentSignature?: string
}

function updateContentHash(hash: number, value: unknown) {
  const text = String(value ?? '')
  let next = hash
  for (let index = 0; index < text.length; index += 1) {
    next ^= text.charCodeAt(index)
    next = Math.imul(next, 16777619)
  }
  next ^= 124
  return Math.imul(next, 16777619)
}

function createGridContentSignature(features: MapGisRuntimeGridFeature[]) {
  let hash = 2166136261
  features.forEach((feature) => {
    const properties = feature.properties
    ;[
      feature.id,
      properties.gridId,
      properties.district,
      properties.districtCode,
      properties.riskValue,
      properties.riskLevel,
      properties.riskSource,
      properties.fillColor,
      properties.gistarClass,
      properties.formalHotspot,
      properties.lisaCluster,
      properties.candidatePriorityLabel,
    ].forEach((value) => {
      hash = updateContentHash(hash, value)
    })
  })
  return `grid:${features.length}:${(hash >>> 0).toString(16)}`
}

const extrusionHeightByRiskLevel: Record<RiskLevelVM, number> = {
  1: 80,
  2: 180,
  3: 360,
  4: 640,
}

/**
 * 高度只负责让四级风险在倾斜视角下可辨识，不表示建筑高度、海拔或风险分值。
 * 原始 riskValue 始终保存在 feature properties 中供详情展示。
 */
export function getRiskExtrusionHeight(riskLevel: RiskLevelVM) {
  return extrusionHeightByRiskLevel[riskLevel]
}

/**
 * Rmax高度仅用于视觉编码。对极端值使用上限避免柱体遮挡，但正式riskValue不被截断。
 * 平方根缩放保留低值差异，同时维持风险值增大时高度单调不减。
 */
export function getRmaxVisualHeight(riskValue: number) {
  const boundedValue = Math.min(Math.max(riskValue, 0), 9)
  return Math.round(80 + Math.sqrt(boundedValue / 9) * 640)
}

/** 正式Scene VM与唯一geometry按gridId合并，不复制或重算业务事实。 */
export function createFormalSceneGridCollection(page: RiskScenePageVM): MapGisRuntimeGridCollection {
  const gridById = new Map(page.grids.map((grid) => [grid.gridId, grid]))
  const features = page.gridGeometry.features.flatMap((geometryFeature) => {
    const grid = gridById.get(geometryFeature.id)
    if (!grid) return []
    const riskLevelHeight = getRiskExtrusionHeight(grid.riskLevel)
    return [{
      type: 'Feature' as const,
      id: grid.gridId,
      geometry: geometryFeature.geometry,
      properties: {
        gridId: grid.gridId,
        district: grid.districtName,
        districtCode: grid.districtId.replace('district-', ''),
        riskValue: grid.riskValue,
        riskLevel: grid.riskLevel,
        riskSource: page.semantics.periodType,
        extrusionHeight: riskLevelHeight,
        riskLevelHeight,
        rmaxVisualHeight: getRmaxVisualHeight(grid.riskValue),
        gistarClass: grid.gistarClass,
        formalHotspot: grid.formalHotspot,
        lisaCluster: grid.lisaCluster,
        candidatePriorityLabel: grid.candidatePriority.label,
      },
    }]
  })
  return {
    type: 'FeatureCollection',
    features,
    contentSignature: createGridContentSignature(features),
  }
}

function runtimeRiskSource(dataMode: RiskDataModeVM): RuntimeRiskSource {
  if (dataMode === 'monitoring') return 'monitoring'
  return dataMode === 'future-outlook' ? 'future_outlook' : 'historical_reconstruction'
}

const FORMAL_HOTSPOT_CLASSES = new Set(['hotspot_95', 'hotspot_99'])
const FORMAL_POI_TYPES = new Set<ScenePoiVM['poiType']>(['school', 'hospital', 'market'])
const GUANGZHOU_POI_BOUNDS = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.9,
}

/**
 * 风险页以当前 Risk ViewModel 的数值和颜色为准，只按 gridId 从 Scene VM 搬运
 * H95/H99、区县编码等既有事实。这里不重新分级，也不从Ⅳ级风险推断正式热点。
 */
export function createRiskForecastGridCollection(
  map: MapViewModel,
  dataMode: RiskDataModeVM,
  scenePage: RiskScenePageVM | null,
): MapGisRuntimeGridCollection {
  if (!map.geometry) return { type: 'FeatureCollection', features: [] }
  const cellById = new Map(map.grids.map((cell) => [cell.id, cell]))
  const sceneGridById = new Map(scenePage?.grids.map((grid) => [grid.gridId, grid]) ?? [])

  const features = map.geometry.features.flatMap((geometryFeature) => {
    const cell = cellById.get(geometryFeature.id)
    if (!cell) return []
    const sceneGrid = sceneGridById.get(geometryFeature.id)
    const parsedRiskValue = cell.value ? Number(cell.value.value) : Number.NaN
    const riskValue = Number.isFinite(parsedRiskValue) ? parsedRiskValue : null
    const riskLevel = cell.riskLevel ?? null
    const riskLevelHeight = riskLevel ? getRiskExtrusionHeight(riskLevel) : 0

    return [{
      type: 'Feature' as const,
      id: geometryFeature.id,
      geometry: geometryFeature.geometry,
      properties: {
        gridId: geometryFeature.id,
        district: sceneGrid?.districtName
          ?? cell.tooltip.find((item) => item.id === 'district')?.value
          ?? '未知区县',
        districtCode: sceneGrid?.districtId.replace('district-', '') ?? '',
        riskValue,
        riskLevel,
        riskSource: runtimeRiskSource(dataMode),
        extrusionHeight: riskLevelHeight,
        riskLevelHeight,
        rmaxVisualHeight: riskValue === null ? 0 : getRmaxVisualHeight(riskValue),
        fillColor: cell.fillColor,
        gistarClass: sceneGrid?.gistarClass,
        formalHotspot: sceneGrid?.formalHotspot,
        lisaCluster: sceneGrid?.lisaCluster,
        candidatePriorityLabel: sceneGrid?.candidatePriority.label,
      },
    }]
  })
  return {
    type: 'FeatureCollection',
    features,
    contentSignature: createGridContentSignature(features),
  }
}

/** 只投影已有正式Gi*事实，不重新计算、分类或修改输入风险Feature。 */
export function createRiskHotspotCollection(
  collection: MapGisRuntimeGridCollection,
): MapGisRuntimeGridCollection {
  const features = collection.features.filter((feature) => (
    typeof feature.properties.gistarClass === 'string'
    && FORMAL_HOTSPOT_CLASSES.has(feature.properties.gistarClass)
  ))
  return {
    type: 'FeatureCollection',
    features,
    contentSignature: createGridContentSignature(features),
  }
}

export interface ScenePoiPointCollection {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    id: string
    geometry: { type: 'Point'; coordinates: [number, number] }
    properties: { poiId: string; poiType: ScenePoiVM['poiType']; name: string; gridId: string; districtId: string }
  }>
  contentSignature?: string
}

export function createScenePoiCollection(pois: ScenePoiVM[]): ScenePoiPointCollection {
  const features = pois
    .filter((poi) => (
      FORMAL_POI_TYPES.has(poi.poiType)
      && Number.isFinite(poi.longitude)
      && Number.isFinite(poi.latitude)
      && poi.longitude >= GUANGZHOU_POI_BOUNDS.xmin
      && poi.longitude <= GUANGZHOU_POI_BOUNDS.xmax
      && poi.latitude >= GUANGZHOU_POI_BOUNDS.ymin
      && poi.latitude <= GUANGZHOU_POI_BOUNDS.ymax
    ))
    .map((poi) => ({
      type: 'Feature' as const,
      id: poi.poiId,
      geometry: { type: 'Point' as const, coordinates: [poi.longitude, poi.latitude] as [number, number] },
      properties: {
        poiId: poi.poiId,
        poiType: poi.poiType,
        name: poi.name ?? '未命名重点场所',
        gridId: poi.gridId,
        districtId: poi.districtId,
      },
    }))
  let hash = 2166136261
  features.forEach((feature) => {
    ;[
      feature.id,
      feature.properties.poiType,
      feature.properties.name,
      feature.properties.gridId,
      feature.properties.districtId,
      feature.geometry.coordinates[0],
      feature.geometry.coordinates[1],
    ].forEach((value) => {
      hash = updateContentHash(hash, value)
    })
  })
  return {
    type: 'FeatureCollection',
    features,
    contentSignature: `poi:${features.length}:${(hash >>> 0).toString(16)}`,
  }
}

type RuntimeDataset = ProcessedHistoricalRiskDataset | ProcessedFutureRiskDataset

function assertRuntimeDataset(dataset: ProcessedRiskDataset): asserts dataset is RuntimeDataset {
  if (dataset.mode === 'monitoring') {
    throw new Error('MapGIS Runtime Proof 只接受全网格历史重建或2026风险展望数据')
  }
}

/**
 * 将正式 DTO 与唯一网格 geometry 按 grid_id 合并为 MapGIS source。
 * 这里不重新分类风险，也不推断热点，避免 Runtime 层复制 M2/M3 业务规则。
 */
export function createRuntimeGridCollection(
  dataset: ProcessedRiskDataset,
): MapGisRuntimeGridCollection {
  assertRuntimeDataset(dataset)
  const featureById = new Map(dataset.features.map((feature) => [feature.grid_id, feature]))
  const riskById = new Map<string, {
    value: number
    level: RiskLevelVM
    source: RuntimeRiskSource
  }>()
  if (dataset.mode === 'historical-reconstruction') {
    dataset.reconstructions.forEach((record) => {
      riskById.set(record.grid_id, {
          value: record.risk_score_reconstructed,
          level: record.risk_level_code,
          source: record.risk_source,
      })
    })
  } else {
    dataset.outlooks.forEach((record) => {
      riskById.set(record.grid_id, {
          value: record.risk_score_outlook,
          level: record.risk_level_code,
          source: record.risk_source,
      })
    })
  }

  const features = dataset.geometry.features.map((geometryFeature) => {
    const gridFeature = featureById.get(geometryFeature.id)
    const risk = riskById.get(geometryFeature.id)
    if (!gridFeature || !risk) {
      throw new Error(`MapGIS Runtime 缺少网格 ${geometryFeature.id} 的正式属性或风险值`)
    }
    return {
      type: 'Feature' as const,
      id: geometryFeature.id,
      geometry: geometryFeature.geometry,
      properties: {
        gridId: geometryFeature.id,
        district: gridFeature.district,
        districtCode: gridFeature.district_code,
        riskValue: risk.value,
        riskLevel: risk.level,
        riskSource: risk.source,
        extrusionHeight: getRiskExtrusionHeight(risk.level),
      },
    }
  })
  return {
    type: 'FeatureCollection',
    features,
    contentSignature: createGridContentSignature(features),
  }
}

export function filterRuntimeGridCollection(
  collection: MapGisRuntimeGridCollection,
  districtCode: string | null,
): MapGisRuntimeGridCollection {
  if (districtCode === null) return collection
  const features = collection.features.filter((feature) => feature.properties.districtCode === districtCode)
  return {
    type: 'FeatureCollection',
    features,
    contentSignature: createGridContentSignature(features),
  }
}

function visitCoordinates(value: unknown, visit: (coordinate: [number, number]) => void) {
  if (!Array.isArray(value)) return
  if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
    visit([value[0], value[1]])
    return
  }
  value.forEach((item) => visitCoordinates(item, visit))
}

export type RuntimeBounds = [[number, number], [number, number]]

export function getRuntimeCollectionBounds(
  collection: MapGisRuntimeGridCollection,
): RuntimeBounds | null {
  if (collection.features.length === 0) return null
  let minLongitude = Number.POSITIVE_INFINITY
  let minLatitude = Number.POSITIVE_INFINITY
  let maxLongitude = Number.NEGATIVE_INFINITY
  let maxLatitude = Number.NEGATIVE_INFINITY
  collection.features.forEach((feature) => {
    visitCoordinates(feature.geometry.coordinates, ([longitude, latitude]) => {
      minLongitude = Math.min(minLongitude, longitude)
      minLatitude = Math.min(minLatitude, latitude)
      maxLongitude = Math.max(maxLongitude, longitude)
      maxLatitude = Math.max(maxLatitude, latitude)
    })
  })
  return Number.isFinite(minLongitude)
    ? [[minLongitude, minLatitude], [maxLongitude, maxLatitude]]
    : null
}

export function getRuntimeGridCenter(
  collection: MapGisRuntimeGridCollection,
  gridId: string,
): [number, number] | null {
  const feature = collection.features.find((item) => item.id === gridId)
  if (!feature) return null
  const bounds = getRuntimeCollectionBounds({ type: 'FeatureCollection', features: [feature] })
  return bounds
    ? [(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2]
    : null
}
