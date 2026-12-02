/**
 * /data 只读数据目录的构建产物契约。
 * 这些类型描述的是构建阶段从 Root processed 元数据派生的 DTO，页面不直接读取原始 CSV。
 */
export type ProcessedDataCatalogCategory =
  | 'spatial_base'
  | 'monitoring'
  | 'environment'
  | 'risk'
  | 'hotspot'
  | 'attribution'
  | 'decision'
  | 'scene'

export type ProcessedDataRole = 'source' | 'derived' | 'analysis_result' | 'presentation_asset'

export type ProcessedDataTimeRole =
  | 'static'
  | 'historical'
  | 'quarterly_historical'
  | 'future_outlook'
  | 'multi_period'

export type ProcessedDataQualityStatus = 'PASS' | 'FAIL'
export type ProcessedDataCapabilityStatus = 'enabled' | 'not_configured' | 'not_enabled'

export interface ProcessedDataDictionaryEntryDto {
  dataset: string
  field: string
  displayName?: string
  dataType: string
  nullable: boolean
  unit: string | null
  temporalRole: string
  source: string
  description: string
  example?: string | null
}

export interface ProcessedDataCatalogResourceDto {
  resourceId: string
  name: string
  category: ProcessedDataCatalogCategory
  description: string
  dataRole: ProcessedDataRole
  timeRole: ProcessedDataTimeRole
  timeRange: string
  spatialScope: string
  recordCount: number
  primaryKey: string[]
  format: string
  source: string
  qualityStatus: ProcessedDataQualityStatus
  usedBy: string[]
  fields: ProcessedDataDictionaryEntryDto[]
  limitations: string[]
  fileSizeBytes?: number
}

export interface ProcessedDataQualityCheckDto {
  id: string
  label: string
  status: ProcessedDataQualityStatus
  detail: string
  source: string
}

export interface ProcessedDataCapabilityDto {
  id: string
  label: string
  status: ProcessedDataCapabilityStatus
  detail: string
}

export interface ProcessedDataCatalogSummaryDto {
  resourceCount: number
  totalRecords: number
  gridCount: number
  districtCount: number
  qualityPassCount: number
  qualityFailCount: number
}

export interface ProcessedDataCatalogDto {
  schemaVersion: 'mosquitoai_processed_data_catalog_v1'
  generatedAt: string
  summary: ProcessedDataCatalogSummaryDto
  resources: ProcessedDataCatalogResourceDto[]
  qualityChecks: ProcessedDataQualityCheckDto[]
  dictionary: ProcessedDataDictionaryEntryDto[]
  capabilities: ProcessedDataCapabilityDto[]
}

export interface ProcessedDataCatalogManifestDto {
  schemaVersion: 'mosquitoai_processed_data_catalog_v1'
  catalogFile: string
  dictionaryFile: string
  qualityFile: string
}
