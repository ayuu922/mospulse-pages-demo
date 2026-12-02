export type ForecastRegion = '广州市' | '越秀区' | '海珠区' | '天河区' | '白云区' | '番禺区'
export type ForecastQuarter = `${2022 | 2023 | 2024 | 2025} Q${1 | 2 | 3 | 4}`
export type ForecastModelVersion =
  | 'Tweedie-OptGES-SC v3.2'
  | 'Tweedie GLM v2.4'
  | 'XGBoost v1.8'
export type ForecastDisplayMode = 'risk-level' | 'rmax'
export type ForecastRiskLevel = 1 | 2 | 3 | 4
export type ForecastMetricTone = 'primary' | 'danger' | 'warning'
export type ForecastMetricIcon = 'average' | 'high-risk' | 'maximum' | 'change' | 'monitoring'

export interface ForecastFilters {
  region: ForecastRegion
  quarter: ForecastQuarter
  modelVersion: ForecastModelVersion
}

export interface ForecastMetric {
  id: string
  label: string
  value: string
  unit: string
  description: string
  tone: ForecastMetricTone
  icon: ForecastMetricIcon
}

export interface ForecastGrid {
  id: string
  district: string
  rmax: number
  riskLevel: ForecastRiskLevel
  riskProbability: number
  modelVersion: ForecastModelVersion
  drivers: string[]
  updatedAt: string
}

export interface ForecastMapLabel {
  name: string
  x: number
  y: number
}

export interface RiskDistributionItem {
  level: ForecastRiskLevel
  label: string
  value: number
  color: string
}

export interface ForecastTrendPoint {
  quarter: string
  value: number
  forecast: boolean
}

export interface ModelEvaluationMetrics {
  rmse: number
  mae: number
  rSquared: number
  meanOrdinalAuc: number
}

export interface ForecastTopRegion {
  rank: number
  name: string
  averageRmax: number
  highRiskGrids: number
}

export interface ForecastTopGrid {
  rank: number
  gridId: string
  riskScoreMax: number
  riskLevel: ForecastRiskLevel
  pointCount: number
}

export interface ForecastDataOverview {
  averageNemerow: number
  averageTemperature: number
  averagePrecipitation: number
  averagePopulationDensity: number
}

export interface CsvRiskForecastSnapshot {
  metrics: ForecastMetric[]
  distribution: RiskDistributionItem[]
  trend: ForecastTrendPoint[]
  overview: ForecastDataOverview
  topGrids: ForecastTopGrid[]
}

export interface ForecastSnapshot {
  metrics: ForecastMetric[]
  grids: ForecastGrid[]
  distribution: RiskDistributionItem[]
  trend: ForecastTrendPoint[]
  evaluation: ModelEvaluationMetrics
  topRegions: ForecastTopRegion[]
  generatedAt: string
}
