import type { DecisionPriorityKey } from '@/types/processedDecision'
import type { GiStarClass, LisaCluster } from '@/types/processedHotspot'
import type { QuarterNumber, RegionId, RegionOptionVM } from './common'
import type { GridGeometryCollectionVM, GridGeometryVM, RiskLevelVM } from './map'

export type ScenePeriodTypeVM = 'historical_reconstruction' | 'future_outlook'
export type ScenePoiTypeVM = 'school' | 'hospital' | 'market'
export type ScenePresentationModeVM = 'risk-level' | 'rmax' | 'hotspot'
export interface SceneLayerVisibilityVM {
  grids: boolean
  hotspots: boolean
  districts: boolean
  pois: boolean
  poiTypes: Record<ScenePoiTypeVM, boolean>
}

/** Scene查询沿用M6稳定空间ID，但年份与季度保持独立字段，避免混合字符串渗入数据层。 */
export interface SceneQueryVM {
  year: number
  quarter: QuarterNumber
  regionId: RegionId
  gridId?: string
}

export type RiskSceneQueryVM = SceneQueryVM

export interface SceneSemanticsVM {
  periodType: ScenePeriodTypeVM
  periodLabel: string
  sourceNote: string
}

export interface SceneGridVM {
  gridId: string
  row: number
  column: number
  longitude: number
  latitude: number
  districtId: RegionId
  districtName: string
  riskValue: number
  riskLevel: RiskLevelVM
  gistarClass: GiStarClass
  formalHotspot: boolean
  lisaCluster: LisaCluster
  /** 轻量Scene分片已包含候选核查优先级，地图点击后可即时展示而无需加载完整M5建议。 */
  candidatePriority: SceneCandidatePriorityVM
}

export interface SceneHotspotSummaryVM {
  formalHotspotCount: number
  h99Count: number
  h95Count: number
  formalHotspotExposedPopulation: number
}

export interface SceneCandidatePriorityVM {
  key: DecisionPriorityKey
  label: string
  /** 比赛候选核查优先级不是官方处置等级。 */
  officialDisposition: false
}

export interface SceneSelectedGridVM extends SceneGridVM {
  recommendedActionTitles?: string[]
}

export interface ScenePoiVM {
  poiId: string
  poiType: ScenePoiTypeVM
  name: string | null
  longitude: number
  latitude: number
  districtId: RegionId
  gridId: string
}

export interface SceneDistrictBoundaryVM {
  type: 'Feature'
  properties: {
    districtId: RegionId
    districtName: string
  }
  geometry: GridGeometryVM
}

export interface SceneDistrictBoundaryCollectionVM {
  type: 'FeatureCollection'
  features: SceneDistrictBoundaryVM[]
}

/** M7.3 MapGIS Runtime只消费本VM，不接触M2/M3/M5原始字段。 */
export interface RiskScenePageVM {
  semantics: SceneSemanticsVM
  regionOptions: RegionOptionVM[]
  gridGeometry: GridGeometryCollectionVM
  grids: SceneGridVM[]
  hotspotSummary: SceneHotspotSummaryVM
  selectedGrid: SceneSelectedGridVM | null
  pois: ScenePoiVM[]
  districtBoundaries: SceneDistrictBoundaryCollectionVM
}
