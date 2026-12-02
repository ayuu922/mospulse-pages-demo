import type { DecisionPriorityKey, DecisionRiskSource, DecisionValueSource, PersistenceStatus } from './processedDecision'

export interface ProcessedReportManifest {
  schemaVersion: 'mosquitoai_processed_report_v1'
  periodCount: number
  regionFiles: Record<string, string>
  gridFiles: Record<string, Record<string, string>>
  gridIndexFile: string
}

export interface ProcessedReportRegionRecord {
  district_code: string
  district: string
  grid_count?: number
  risk_mean?: number
  risk_max?: number
  risk_level_4_count?: number
  formal_hotspot_count?: number
  hotspot_population?: number
  hotspot_school_count?: number
  hotspot_hospital_count?: number
  hotspot_market_count?: number
  hotspot_poi_total?: number
  top_priority_grids?: Array<Record<string, unknown>>
}

export interface ProcessedReportGridRecord {
  year: number
  quarter: number
  grid_id: string
  district_code: string
  district: string
  risk_value: number
  risk_level: string
  risk_source: DecisionRiskSource
  value_source: DecisionValueSource
  hotspot_class?: string
  is_formal_hotspot?: boolean
  lisa_cluster?: string
  persistence_status?: PersistenceStatus
  population_count?: number
  poi_school_count?: number
  poi_hospital_count?: number
  poi_market_count?: number
  poi_total_count?: number
  decision_priority?: { key: DecisionPriorityKey; label: string; meaning: string }
  actions?: Array<{ action_id: string; title: string; description: string }>
  limitations?: string[]
  provenance?: string[]
  microhabitat?: Record<string, number> | null
  attribution?: Array<{ label: string; strength: number; direction: string }> | null
}

export interface ProcessedReportDataset {
  regions: ProcessedReportRegionRecord[]
  selectedGrid: ProcessedReportGridRecord | null
}
