import type { QuarterNumber, RegionId } from './viewModels/common'
import type { GridGeometryCollectionVM, RiskLevelVM } from './viewModels/map'
import type { RiskDataModeVM } from './viewModels/riskForecast'

/** 构建期生成的紧凑表；列名只保存一次，repository 负责恢复为具名 DTO。 */
export interface CompactProcessedTable {
  columns: string[]
  rows: unknown[][]
}

export interface ProcessedRiskRegion {
  id: RegionId
  label: string
  districtCode: string | null
}

export interface ProcessedFieldMetadata {
  dataset: string
  field: string
  unit: string | null
  temporalRole: string
  description: string
  baselineStartYear: number | null
  baselineEndYear: number | null
  referenceYear: number | null
  methodOrVersion: string | null
  notes: string | null
}

export interface ProcessedRiskManifest {
  schemaVersion: 'mosquitoai_processed_risk_v4'
  classificationVersion: 'gzcdc_rmax_v1'
  reconstructionVersion: 'monitoring_constrained_reconstruction_v1'
  outlookModelVersion: 'future_historical_median_v1'
  gridCount: number
  observationCount: number
  historicalReconstructionCount: number
  reconstructionObservedCount: number
  reconstructionSpatialEstimationCount: number
  futureOutlookCount: number
  availableYears: number[]
  futureOutlookYears: [2026]
  availableQuarters: QuarterNumber[]
  regions: ProcessedRiskRegion[]
  geometryFile: string
  featureFiles: Record<string, string>
  observationFiles: Record<string, string>
  historicalReconstructionFiles: Record<string, string>
  futureOutlookFiles: Record<string, string>
  fieldMetadata: ProcessedFieldMetadata[]
  generatedFrom: Record<string, string>
}

/** grid_features 当前季度记录；静态字段虽在四个季度复用，语义仍由数据字典决定。 */
export interface ProcessedGridFeature {
  grid_id: string
  quarter: QuarterNumber
  grid_row: number
  grid_col: number
  wgs84_lon: number
  wgs84_lat: number
  district: string
  district_code: string
  area_km2: number
  temperature: number
  relative_humidity: number
  precipitation: number
  fvc: number
  population_count: number
  population_density_km2: number
  ground_impervious: number
  ground_permeable: number
  infrastructure_light: number
  shelters: number
  structure_general: number
  structure_high_risk: number
  vegetation_high: number
  vegetation_low: number
  waste_containers: number
  water_accumulated: number
  water_artificial: number
  water_natural: number
  road_length_km: number
  road_density_km2: number
  access_distance_m: number
  access_cost: number
  poi_school_count: number
  poi_hospital_count: number
  poi_park_count: number
  poi_market_count: number
  poi_square_count: number
  poi_total_count: number
}

/** 热点等专题模块复用的基础网格上下文，不携带任何风险记录。 */
export interface ProcessedGridContext {
  manifest: Pick<ProcessedRiskManifest, 'regions'>
  geometry: GridGeometryCollectionVM
  features: ProcessedGridFeature[]
}

/** 正式网格季度监测观测；不包含预测值、置信度或模型验证指标。 */
export interface ProcessedRiskObservation {
  year: number
  quarter: QuarterNumber
  grid_row: number
  grid_col: number
  grid_id: string
  district: string
  district_code: string
  bi: number
  moi: number
  ssi: number
  adi: number
  risk_score_max: number
  risk_level_code: RiskLevelVM
  risk_level: string
  risk_level_name: string
  classification_version: 'gzcdc_rmax_v1'
  point_count: number
}

export type ProcessedReconstructionValueSource = 'observed' | 'spatial_estimation'

/** 历史重建保留逐格来源，环境与暴露信息继续由 grid_features 关联。 */
export interface ProcessedRiskReconstruction {
  year: number
  quarter: QuarterNumber
  grid_row: number
  grid_col: number
  grid_id: string
  wgs84_lon: number
  wgs84_lat: number
  risk_score_reconstructed: number
  risk_level_code: RiskLevelVM
  risk_level: string
  risk_level_name: string
  risk_source: 'historical_reconstruction'
  value_source: ProcessedReconstructionValueSource
  classification_version: 'gzcdc_rmax_v1'
  reconstruction_version: 'monitoring_constrained_reconstruction_v1'
}

/** 2026 季节性风险展望；原始 risk_score_outlook 只停留在 DTO。 */
export interface ProcessedRiskOutlook {
  year: 2026
  quarter: QuarterNumber
  grid_row: number
  grid_col: number
  grid_id: string
  wgs84_lon: number
  wgs84_lat: number
  risk_score_outlook: number
  risk_level_code: RiskLevelVM
  risk_level: string
  risk_level_name: string
  risk_source: 'future_outlook'
  classification_version: 'gzcdc_rmax_v1'
  model_version: 'future_historical_median_v1'
}

interface ProcessedRiskDatasetBase {
  manifest: ProcessedRiskManifest
  geometry: GridGeometryCollectionVM
  features: ProcessedGridFeature[]
  mode: RiskDataModeVM
}

export interface ProcessedMonitoringRiskDataset extends ProcessedRiskDatasetBase {
  mode: 'monitoring'
  observations: ProcessedRiskObservation[]
  yearObservations: Record<QuarterNumber, ProcessedRiskObservation[]>
}

export interface ProcessedHistoricalRiskDataset extends ProcessedRiskDatasetBase {
  mode: 'historical-reconstruction'
  reconstructions: ProcessedRiskReconstruction[]
  yearReconstructions: Record<QuarterNumber, ProcessedRiskReconstruction[]>
}

export interface ProcessedFutureRiskDataset extends ProcessedRiskDatasetBase {
  mode: 'future-outlook'
  outlooks: ProcessedRiskOutlook[]
  yearOutlooks: Record<QuarterNumber, ProcessedRiskOutlook[]>
}

export type ProcessedRiskDataset =
  | ProcessedMonitoringRiskDataset
  | ProcessedHistoricalRiskDataset
  | ProcessedFutureRiskDataset
