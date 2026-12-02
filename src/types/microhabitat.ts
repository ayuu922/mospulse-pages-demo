export type MicrohabitatRegion =
  | '广州市'
  | '越秀区'
  | '海珠区'
  | '天河区'
  | '荔湾区'
  | '白云区'
  | '番禺区'
  | '黄埔区'

export type MicrohabitatQuarter = `${2022 | 2023 | 2024 | 2025} Q${1 | 2 | 3 | 4}`
export type MicrohabitatRiskFilter = 'all' | 'level-1' | 'level-2' | 'level-3' | 'level-4'
export type MicrohabitatRiskLevel = 1 | 2 | 3 | 4
export type StreetViewMode = 'original' | 'segmentation'
export type StreetSceneVariant = 1 | 2 | 3
export type MicrohabitatKey =
  | 'vegetation'
  | 'building'
  | 'road'
  | 'sky'
  | 'permeable'
  | 'light-infrastructure'

export interface MicrohabitatFilters {
  region: MicrohabitatRegion
  quarter: MicrohabitatQuarter
  riskLevel: MicrohabitatRiskFilter
}

export interface MicrohabitatCompositionItem {
  key: MicrohabitatKey
  label: string
  value: number
  color: string
}

export interface ShapContribution {
  variable: string
  value: number
  direction: 'increase' | 'decrease'
}

export interface StreetViewPoint {
  id: string
  capturedAt: string
  direction: string
  bearing: number
  sceneVariant: StreetSceneVariant
}

export interface MicrohabitatGrid {
  id: string
  mapIndex: number
  district: string
  streetName: string
  riskLevel: MicrohabitatRiskLevel
  rmax: number
  hotspotStatus: string
  populationDensity: number
  composition: MicrohabitatCompositionItem[]
  shap: ShapContribution[]
  streetViews: StreetViewPoint[]
  increasingFactors: string[]
  reducingFactors: string[]
  explanationText: string
  preventionTip: string
}

export interface MicrohabitatMapLabel {
  name: string
  x: number
  y: number
}

export interface ComparisonMetric {
  label: string
  highValue: number
  lowValue: number
  unit: string
}

export interface MicrohabitatComparison {
  highGridId: string
  lowGridId: string
  metrics: ComparisonMetric[]
}

export interface MicrohabitatSnapshot {
  grids: MicrohabitatGrid[]
  allGrids: MicrohabitatGrid[]
  comparison: MicrohabitatComparison
  generatedAt: string
}
