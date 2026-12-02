export type SceneRegion = '广州市' | '越秀区' | '海珠区' | '天河区' | '白云区' | '番禺区'

export type SceneQuarter = `${2022 | 2023 | 2024 | 2025} Q${1 | 2 | 3 | 4}`

export type SceneTheme = 'risk-level' | 'rmax'
export type SceneViewMode = '2d' | '3d'
export type SceneRiskLevel = 1 | 2 | 3 | 4
export type SceneRiskFilter = 'all' | SceneRiskLevel
export type ScenePoiType = 'school' | 'hospital' | 'park' | 'market'

export interface SceneFilters {
  region: SceneRegion
  quarter: SceneQuarter
  theme: SceneTheme
  riskLevel: SceneRiskFilter
}

export interface ScenePoiCount {
  school: number
  hospital: number
  park: number
  market: number
}

export interface SceneGrid {
  id: string
  row: number
  column: number
  district: string
  street: string
  rmax: number
  riskLevel: SceneRiskLevel
  hotspotStatus: string
  exposedPopulation: number
  poiCount: ScenePoiCount
  drivers: string[]
}

export interface ScenePoi {
  id: string
  type: ScenePoiType
  label: string
  row: number
  column: number
}

export interface ScenePlaceLabel {
  id: string
  name: string
  row: number
  column: number
}

export interface RiskSceneSnapshot {
  grids: SceneGrid[]
  pois: ScenePoi[]
  labels: ScenePlaceLabel[]
  generatedAt: string
}

export interface SceneLayerState {
  showPillars: boolean
  showPois: boolean
  showLabels: boolean
  heightMultiplier: number
  autoRotate: boolean
}

export interface SceneSummary {
  highRiskGridCount: number
  maximumRmax: number
  exposedPopulation: number
  priorityPoiCount: number
  selectedGridId: string | null
}

export interface SceneOption<TValue extends string | number> {
  label: string
  value: TValue
}
