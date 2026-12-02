import type { ProcessedGridContext } from './processedRisk'
import type { QuarterNumber } from './viewModels/common'

export type EnvironmentFeatureGroup = 'climate' | 'population' | 'microhabitat'
export type AnnualDominantDriverKey =
  | 'temperature_precipitation'
  | 'population_density'
  | 'infrastructure_light'
  | 'structure_general'
  | 'vegetation_cover'
  | 'permeable_ground'
export type MicrohabitatFeatureName =
  | 'ground_impervious'
  | 'ground_permeable'
  | 'infrastructure_light'
  | 'shelters'
  | 'structure_general'
  | 'structure_high_risk'
  | 'vegetation_high'
  | 'vegetation_low'
  | 'waste_containers'
  | 'water_accumulated'
  | 'water_artificial'
  | 'water_natural'

export interface ProcessedMicrohabitatManifest {
  schemaVersion: 'mosquitoai_processed_microhabitat_v1'
  gridCount: number
  globalAttributionCount: number
  gridAttributionCount: number
  profileCount: number
  districtSummaryCount: number
  hotspotComparisonCount: number
  availableQuarters: QuarterNumber[]
  hotspotYears: number[]
  globalAttributionFiles: Record<string, string>
  gridAttributionFiles: Record<string, string>
  hotspotComparisonFiles: Record<string, string>
  profileFile: string
  districtSummaryFile: string
  metadataFile: string
  annualDominantDriverCount?: number
  annualDominantDriverFile?: string
  generatedFrom: Record<string, string>
}

export interface ProcessedAnnualDominantDriver {
  grid_id: string
  driver: AnnualDominantDriverKey
  shap_value: number
  strength: number
  wgs84_lon: number
  wgs84_lat: number
}

export interface ProcessedGlobalAttribution {
  quarter: QuarterNumber
  feature_name: string
  feature_group: EnvironmentFeatureGroup
  mean_abs_shap: number
  mean_shap: number
  rank: number
  normalized_importance: number
  model_version: string
  output_scale: 'log_link'
}

/** 原始 SHAP 字段仅停留在 DTO；组件只消费 Mapper 统一后的贡献强度与方向。 */
export interface ProcessedGridAttribution {
  quarter: QuarterNumber
  grid_id: string
  feature_name: string
  feature_group: EnvironmentFeatureGroup
  feature_value: number
  shap_value: number
  base_value: number
  linear_predictor: number
  environment_model_prediction: number
  is_out_of_training_domain: boolean
  model_version: string
  target_definition: 'pooled_observed_rmax_quarter_mean'
  output_scale: 'log_link'
}

export type ProcessedMicrohabitatProfile = {
  grid_id: string
  district: string
} & Record<MicrohabitatFeatureName, number>

export interface ProcessedMicrohabitatDistrictSummary {
  district: string
  feature_name: MicrohabitatFeatureName
  mean: number
  median: number
  p25: number
  p75: number
}

export interface ProcessedHotspotMicrohabitatComparison {
  year: number
  quarter: QuarterNumber
  risk_source: 'historical_reconstruction'
  feature_name: MicrohabitatFeatureName
  hotspot_count: number
  non_hotspot_count: number
  hotspot_mean: number
  non_hotspot_mean: number
  difference: number
  relative_difference: number
  comparison_definition: string
  interpretation_scope: 'historical_spatial_association_2022_2025_not_causality'
}

/** 前端仅保留解释契约，不携带 RMSE、MAE 等内部模型评价字段。 */
export interface ProcessedAttributionMetadata {
  quarter: QuarterNumber
  model_version: string
  target_definition: 'pooled_observed_rmax_quarter_mean'
  output_scale: 'log_link'
  analysis_scope: 'historical_environment_attribution_2022_2025'
  time_scope: string
  importance_definition: string
  contribution_strength_definition: string
  direction_definition: string
  derived_feature_interpretation: string
}

export interface ProcessedMicrohabitatDataset {
  manifest: ProcessedMicrohabitatManifest
  gridContext: ProcessedGridContext
  globalAttribution: ProcessedGlobalAttribution[]
  localAttribution: ProcessedGridAttribution[]
  profiles: ProcessedMicrohabitatProfile[]
  districtSummary: ProcessedMicrohabitatDistrictSummary[]
  hotspotComparison: ProcessedHotspotMicrohabitatComparison[]
  metadata: ProcessedAttributionMetadata[]
  /** 全年 Rmax 静态主导因素；缺失时仅兼容旧测试/旧资产，不代表正式地图口径。 */
  annualDominantDrivers?: ProcessedAnnualDominantDriver[]
}
