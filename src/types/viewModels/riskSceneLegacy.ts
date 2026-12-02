import type { SpatialQueryVM } from './common'
import type { GridDetailVM, MapViewModel, RiskLevelVM } from './map'

/** M7.3替换SVG渲染器前保留的旧场景展示契约，不得作为正式Scene数据契约扩展。 */
export type LegacySceneThemeVM = 'risk-level' | 'rmax'
export type LegacySceneRiskFilterVM = 'all' | RiskLevelVM
export type LegacySceneViewModeVM = '2d' | '3d'
export type LegacyScenePoiTypeVM = 'school' | 'hospital' | 'park' | 'market'

export interface LegacyRiskSceneQueryVM extends SpatialQueryVM {
  theme: LegacySceneThemeVM
  riskFilter: LegacySceneRiskFilterVM
}

export interface LegacyScenePoiCountVM {
  school: number
  hospital: number
  park: number
  market: number
}

export interface LegacySceneGridVM {
  id: string
  row: number
  column: number
  district: string
  street: string
  rmax: number
  riskLevel: RiskLevelVM
  hotspotStatus: string
  exposedPopulation: number
  poiCount: LegacyScenePoiCountVM
  drivers: string[]
}

export interface LegacyScenePoiVM {
  id: string
  type: LegacyScenePoiTypeVM
  label: string
  row: number
  column: number
}

export interface LegacyScenePlaceLabelVM {
  id: string
  name: string
  row: number
  column: number
}

export interface LegacySceneLayerStateVM {
  showPillars: boolean
  showPois: boolean
  showLabels: boolean
  heightMultiplier: number
  autoRotate: boolean
}

export interface LegacySceneSummaryVM {
  highRiskGridCount: number
  maximumRmax: number
  exposedPopulation: number
  priorityPoiCount: number
  selectedGridId: string | null
}

export interface LegacyRiskScenePageVM {
  map: MapViewModel
  detailById: Record<string, GridDetailVM>
  grids: LegacySceneGridVM[]
  pois: LegacyScenePoiVM[]
  labels: LegacyScenePlaceLabelVM[]
  summary: LegacySceneSummaryVM
  generatedAt: string
  disclaimer: string
}
