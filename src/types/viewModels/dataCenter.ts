import type {
  ProcessedDataCapabilityStatus,
  ProcessedDataCatalogCategory,
  ProcessedDataQualityStatus,
  ProcessedDataRole,
  ProcessedDataTimeRole,
} from '@/types/processedDataCatalog'

export interface DataCenterSummaryVM {
  resourceCount: number
  totalRecords: number
  gridCount: number
  districtCount: number
  qualityPassCount: number
  qualityFailCount: number
}

export interface DataCenterFieldVM {
  dataset: string
  field: string
  displayName: string
  dataType: string
  nullable: boolean
  unit: string | null
  temporalRole: string
  source: string
  description: string
  example: string
}

export interface DataCenterResourceVM {
  id: string
  name: string
  category: ProcessedDataCatalogCategory
  categoryLabel: string
  description: string
  dataRole: ProcessedDataRole
  dataRoleLabel: string
  timeRole: ProcessedDataTimeRole
  timeRoleLabel: string
  timeRange: string
  spatialScope: string
  recordCount: number
  primaryKey: string[]
  primaryKeyLabel: string
  format: string
  source: string
  qualityStatus: ProcessedDataQualityStatus
  usedBy: string[]
  fields: DataCenterFieldVM[]
  limitations: string[]
  fileSizeLabel: string | null
}

export interface DataCenterResourceGroupVM {
  id: ProcessedDataCatalogCategory
  label: string
  resources: DataCenterResourceVM[]
}

export interface DataCenterQualityCheckVM {
  id: string
  label: string
  status: ProcessedDataQualityStatus
  detail: string
  source: string
}

export interface DataCenterCapabilityVM {
  id: string
  label: string
  status: ProcessedDataCapabilityStatus
  statusLabel: string
  detail: string
}

export interface DataCenterPageVM {
  title: string
  description: string
  summary: DataCenterSummaryVM
  categoryOptions: DataCenterResourceGroupVM[]
  resourceGroups: DataCenterResourceGroupVM[]
  resources: DataCenterResourceVM[]
  qualitySummary: DataCenterQualityCheckVM[]
  dataDictionary: DataCenterFieldVM[]
  systemCapabilities: DataCenterCapabilityVM[]
  disclaimer: string
}
