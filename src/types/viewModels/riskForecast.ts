import type { MetricVM, RegionOptionVM, SpatialQueryVM } from './common'
import type { MapViewModel, RiskLevelVM } from './map'

export type RiskDisplayModeVM = 'risk-level' | 'rmax'
export type RiskDataModeVM = 'monitoring' | 'historical-reconstruction' | 'future-outlook'
export type RiskMetricIconVM =
  | 'average'
  | 'high-risk'
  | 'maximum'
  | 'change'
  | 'monitoring'

export interface RiskForecastQueryVM extends SpatialQueryVM {
  displayMode?: RiskDisplayModeVM
  dataMode?: RiskDataModeVM
  modelVersionId?: string
}

export interface RiskGridDetailQueryVM extends SpatialQueryVM {
  gridId: string
  dataMode?: RiskDataModeVM
}

export interface RiskMetricVM extends MetricVM {
  tone: 'primary' | 'danger' | 'warning'
  icon: RiskMetricIconVM
}

export interface RiskDistributionItemVM {
  level: RiskLevelVM
  label: string
  value: number
  color: string
}

export interface RiskTrendPointVM {
  quarterId: string
  quarter: string
  label: string
  value: number | null
  forecast: boolean
}

export interface ModelEvaluationVM {
  rmse: number
  mae: number
  rSquared: number
  meanOrdinalAuc: number
}

export interface RiskTopRegionVM {
  rank: number
  name: string
  averageRmax: number
  highRiskGrids: number
  metaLabel?: string
}

export interface RiskForecastPageVM {
  map: MapViewModel
  regionOptions: RegionOptionVM[]
  metrics: RiskMetricVM[]
  distribution: RiskDistributionItemVM[]
  trend: RiskTrendPointVM[]
  topRegions: RiskTopRegionVM[]
  topListTitle: string
  topListSubtitle: string
  dataContextLabel: string
  generatedAt: string
  disclaimer: string
}
