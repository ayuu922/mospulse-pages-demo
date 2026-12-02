import type { QuarterNumber, RegionId } from './common'
import type { MapViewModel } from './map'

export type AttributionDirectionVM = 'positive' | 'negative'
export type MicrohabitatMapMode = 'quarter' | 'annual'

export interface MicrohabitatQueryVM {
  regionId: RegionId
  /** 当前页面年份只用于区分历史归因与 2026 静态背景，不会改变 Q1—Q4 归因模型。 */
  year?: number
  attributionQuarter: QuarterNumber
  hotspotYear: number
  hotspotQuarter: QuarterNumber
  revision?: number
}

export interface EnvironmentContributionVM {
  featureName: string
  label: string
  group: string
  groupLabel: string
  featureValue?: number
  shapValue: number
  strength: number
  direction: AttributionDirectionVM
  rank?: number
  normalizedImportance?: number
}

export interface MicrohabitatProfileItemVM {
  key: string
  label: string
  value: number
  color: string
  unit: '%'
}

export interface MicrohabitatDistrictComparisonItemVM {
  key: string
  label: string
  gridValue: number
  districtMean: number
  difference: number
  unit: '%'
}

export interface HotspotMicrohabitatComparisonItemVM {
  key: string
  label: string
  hotspotMean: number
  nonHotspotMean: number
  difference: number
  unit: '百分点'
}

export interface MicrohabitatGridVM {
  id: string
  district: string
  localAttribution: EnvironmentContributionVM[]
  profile: MicrohabitatProfileItemVM[]
  districtComparison: MicrohabitatDistrictComparisonItemVM[]
  isOutOfTrainingDomain: boolean
  environmentModelPrediction: number | null
  explanationText: string
}

export interface MicrohabitatPageVM {
  map: MapViewModel
  /** 全年 Rmax 主导驱动因素地图；旧数据源缺失时由页面回退到 map。 */
  annualMap?: MapViewModel
  grids: MicrohabitatGridVM[]
  globalAttribution: EnvironmentContributionVM[]
  hotspotComparison: HotspotMicrohabitatComparisonItemVM[]
  hotspotComparisonPeriod: string
  hotspotYears: number[]
  attributionQuarter: QuarterNumber
  attributionContext: string
  methodBoundary: string
  generatedAt: string
  disclaimer: string
}
