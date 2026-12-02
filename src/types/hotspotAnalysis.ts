export type HotspotRegion =
  | '广州市'
  | '越秀区'
  | '海珠区'
  | '天河区'
  | '荔湾区'
  | '白云区'
  | '番禺区'
  | '黄埔区'

export type HotspotQuarter = `${2022 | 2023 | 2024 | 2025} Q${1 | 2 | 3 | 4}`

export type HotspotAnalysisMode = 'gi-star' | 'lisa' | 'migration'
export type GiCategory =
  | 'hotspot'
  | 'secondary-hotspot'
  | 'not-significant'
  | 'secondary-coldspot'
  | 'coldspot'
export type LisaCategory =
  | 'high-high'
  | 'low-low'
  | 'high-low'
  | 'low-high'
  | 'not-significant'
export type MigrationCategory =
  | 'new'
  | 'persistent'
  | 'intensified'
  | 'weakened'
  | 'disappeared'
  | 'stable-non-hotspot'
export type HotspotMetricTone = 'primary' | 'danger' | 'warning' | 'info'
export type HotspotMetricIcon = 'hotspot' | 'persistent' | 'population' | 'poi'

export interface HotspotFilters {
  region: HotspotRegion
  currentQuarter: HotspotQuarter
  comparisonQuarter: HotspotQuarter
  mode: HotspotAnalysisMode
}

export interface PoiExposure {
  schools: number
  hospitals: number
  parks: number
  markets: number
}

export interface HotspotGrid {
  id: string
  district: string
  streetName: string
  riskValue: number
  zScore: number
  pValue: number
  giCategory: GiCategory
  lisaCategory: LisaCategory
  migrationCategory: MigrationCategory
  exposedPopulation: number
  poi: PoiExposure
  priorityScore: number
}

export interface HotspotMetric {
  id: string
  label: string
  value: string
  unit: string
  description: string
  tone: HotspotMetricTone
  icon: HotspotMetricIcon
}

export interface HotspotLegendItem {
  key: GiCategory | LisaCategory | MigrationCategory
  label: string
  color: string
}

export interface HotspotDistributionItem extends HotspotLegendItem {
  value: number
}

export interface HotspotTrendPoint {
  quarter: string
  significant: number
  persistent: number
  newHotspots: number
}

export interface ExposureStatistic {
  key: keyof PoiExposure | 'population'
  label: string
  value: number
  unit: string
  color: string
}

export interface HotspotMapLabel {
  name: string
  x: number
  y: number
}

export interface HotspotSnapshot {
  metrics: HotspotMetric[]
  grids: HotspotGrid[]
  legend: HotspotLegendItem[]
  distribution: HotspotDistributionItem[]
  trend: HotspotTrendPoint[]
  exposure: ExposureStatistic[]
  topTen: HotspotGrid[]
  generatedAt: string
}
