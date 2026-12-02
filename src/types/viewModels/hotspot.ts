import type { MetricVM, SpatialQueryVM } from './common'
import type { GridDetailVM, MapViewModel } from './map'

export type HotspotAnalysisModeVM = 'gi-star' | 'lisa' | 'migration'
export type HotspotRiskSourceVM = 'historical-reconstruction' | 'future-outlook'
export type GiStarClassVM =
  | 'hotspot_99'
  | 'hotspot_95'
  | 'hotspot_90'
  | 'not_significant'
  | 'coldspot_90'
  | 'coldspot_95'
  | 'coldspot_99'
export type LisaClusterCodeVM = 'HH' | 'LL' | 'HL' | 'LH' | 'NS'
export type GiCategoryVM =
  | 'hotspot'
  | 'secondary-hotspot'
  | 'not-significant'
  | 'secondary-coldspot'
  | 'coldspot'
export type LisaCategoryVM =
  | 'high-high'
  | 'low-low'
  | 'high-low'
  | 'low-high'
  | 'not-significant'
export type MigrationCategoryVM =
  | 'new'
  | 'persistent'
  | 'intensified'
  | 'weakened'
  | 'disappeared'
  | 'stable-non-hotspot'
export type HotspotMetricIconVM = 'hotspot' | 'persistent' | 'population' | 'poi'

export interface HotspotQueryVM extends SpatialQueryVM {
  comparisonQuarterId?: SpatialQueryVM['quarterId']
  analysisMode: HotspotAnalysisModeVM
}

export interface PoiExposureVM {
  schools: number
  hospitals: number
  parks: number
  markets: number
  squares?: number
  total?: number
}

export interface HotspotGridVM {
  id: string
  year?: number
  quarter?: number
  district: string
  streetName: string
  riskValue: number
  zScore: number
  pValue: number
  giCategory: GiCategoryVM
  lisaCategory: LisaCategoryVM
  migrationCategory: MigrationCategoryVM
  exposedPopulation: number
  poi: PoiExposureVM
  priorityScore: number
  /** processed 模式使用精确类别；旧 mock 字段保留到 mockAdapter 后续统一清理。 */
  analysisMode?: HotspotAnalysisModeVM
  riskSource?: HotspotRiskSourceVM
  riskSourceLabel?: string
  areaKm2?: number
  giClass?: GiStarClassVM
  giZScore?: number
  giPValue?: number
  lisaCluster?: LisaClusterCodeVM
  localMoranI?: number
  lisaPValue?: number
  lisaZScore?: number
}

export interface HotspotMetricVM extends MetricVM {
  icon: HotspotMetricIconVM
  tone: 'primary' | 'danger' | 'warning' | 'info'
}

export interface HotspotLegendItemVM {
  key:
    | GiCategoryVM
    | LisaCategoryVM
    | MigrationCategoryVM
    | GiStarClassVM
    | LisaClusterCodeVM
    | 'formal-hotspot'
    | 'other-grid'
  label: string
  color: string
}

export interface HotspotDistributionItemVM extends HotspotLegendItemVM {
  value: number
}

export interface HotspotTrendPointVM {
  quarterId: string
  quarter: string
  significant: number
  persistent: number
  newHotspots: number
}

export interface ExposureStatisticVM {
  key: keyof PoiExposureVM | 'population'
  label: string
  value: number
  unit: string
  color: string
}

export interface HotspotRegionRankVM {
  regionId: string
  district: string
  hotspotGridCount: number
  hotspotPopulation: number
  poiTotal: number
  hotspotAreaKm2: number
}

export interface HotspotCentroidChangeVM {
  fromLabel: string
  toLabel: string
  fromXPercent: number
  fromYPercent: number
  toXPercent: number
  toYPercent: number
  distanceKm: number
  semantics: '风险热点空间重心变化'
}

export interface HotspotMigrationSummaryVM {
  persistentCount: number
  newCount: number
  disappearedCount: number
  hotspotGridCount: number
  hotspotAreaKm2: number
  hotspotPopulation: number
  transitionLabel: string
}

export interface HotspotPageVM {
  map: MapViewModel
  detailById: Record<string, GridDetailVM>
  grids: HotspotGridVM[]
  metrics: HotspotMetricVM[]
  legend: HotspotLegendItemVM[]
  distribution: HotspotDistributionItemVM[]
  trend: HotspotTrendPointVM[]
  exposure: ExposureStatisticVM[]
  topTen: HotspotGridVM[]
  topRegions?: HotspotRegionRankVM[]
  dataContextLabel?: string
  methodDescription?: string
  transitionLabel?: string
  centroidChange?: HotspotCentroidChangeVM | null
  migrationSummary?: HotspotMigrationSummaryVM | null
  generatedAt: string
  disclaimer: string
}
