import type { ProcessedGridContext } from './processedRisk'
import type { QuarterNumber } from './viewModels/common'
import type { HotspotAnalysisModeVM } from './viewModels/hotspot'

export type HotspotRiskSource = 'historical_reconstruction' | 'future_outlook'
export type GiStarClass =
  | 'hotspot_99'
  | 'hotspot_95'
  | 'hotspot_90'
  | 'not_significant'
  | 'coldspot_90'
  | 'coldspot_95'
  | 'coldspot_99'
export type LisaCluster = 'HH' | 'LL' | 'HL' | 'LH' | 'NS'
export type HotspotTransitionType =
  | 'historical'
  | 'historical_to_future'
  | 'future_outlook'

export interface ProcessedHotspotManifest {
  schemaVersion: 'mosquitoai_processed_hotspot_v1'
  gridCount: number
  gistarCount: number
  lisaCount: number
  migrationCount: number
  exposureCount: number
  availableYears: number[]
  availableQuarters: readonly QuarterNumber[]
  gistarFiles: Record<string, string>
  lisaFiles: Record<string, string>
  migrationFile: string
  exposureFile: string
  generatedFrom: Record<string, string>
}

/** 原始字段只存在于 Repository DTO，页面组件不直接读取这些名称。 */
export interface ProcessedGistarRecord {
  year: number
  quarter: QuarterNumber
  grid_id: string
  risk_source: HotspotRiskSource
  risk_value: number
  gi_zscore: number
  gi_pvalue: number
  hotspot_class: GiStarClass
  gistar_method: string
  weights_method: string
}

export interface ProcessedLisaRecord {
  year: number
  quarter: QuarterNumber
  grid_id: string
  risk_source: HotspotRiskSource
  risk_value: number
  local_moran_i: number
  lisa_pvalue: number
  lisa_zscore: number
  lisa_quadrant: 1 | 2 | 3 | 4
  lisa_cluster: LisaCluster
  lisa_permutations: number
  random_seed: number
  lisa_method: string
  weights_method: string
}

export interface ProcessedHotspotMigration {
  year: number
  quarter: QuarterNumber
  risk_source: HotspotRiskSource
  previous_risk_source: HotspotRiskSource | null
  current_risk_source: HotspotRiskSource
  transition_type: HotspotTransitionType
  previous_year: number | null
  previous_quarter: QuarterNumber | null
  persistent_hotspot_count: number
  new_hotspot_count: number
  disappeared_hotspot_count: number
  hotspot_grid_count: number
  hotspot_area_km2: number
  hotspot_population: number
  centroid_lon: number | null
  centroid_lat: number | null
  weighted_centroid_lon: number | null
  weighted_centroid_lat: number | null
  centroid_migration_distance_km: number | null
  centroid_semantics: string
  hotspot_definition: string
}

export interface ProcessedHotspotExposure {
  year: number
  quarter: QuarterNumber
  risk_source: HotspotRiskSource
  district: string
  district_code: string
  district_grid_count: number
  hotspot_grid_count: number
  hotspot_area_km2: number
  hotspot_population: number
  hotspot_definition: string
  hotspot_school_count: number
  hotspot_hospital_count: number
  hotspot_park_count: number
  hotspot_market_count: number
  hotspot_square_count: number
  hotspot_poi_total: number
}

interface ProcessedHotspotDatasetBase {
  manifest: ProcessedHotspotManifest
  gridContext: ProcessedGridContext
  migration: ProcessedHotspotMigration[]
  exposure: ProcessedHotspotExposure[]
  mode: HotspotAnalysisModeVM
}

export interface ProcessedGistarDataset extends ProcessedHotspotDatasetBase {
  mode: 'gi-star' | 'migration'
  records: ProcessedGistarRecord[]
}

export interface ProcessedLisaDataset extends ProcessedHotspotDatasetBase {
  mode: 'lisa'
  records: ProcessedLisaRecord[]
}

export type ProcessedHotspotDataset = ProcessedGistarDataset | ProcessedLisaDataset
