import type { QuarterNumber } from './viewModels/common'

export type DecisionRiskSource = 'historical_reconstruction' | 'future_outlook'
export type DecisionValueSource = 'observed' | 'spatial_estimation' | null
export type DecisionPriorityKey =
  | 'routine_attention'
  | 'focused_attention'
  | 'priority_inspection'
  | 'high_priority_inspection'
export type PersistenceStatus = 'new' | 'persistent' | 'disappeared' | 'other' | 'not_available'
export type RecommendationConfidence = 'official' | 'candidate' | 'informational'

export interface ProcessedDecisionManifest {
  schemaVersion: 'mosquitoai_processed_decision_v1'
  rulesetVersion: 'competition_mvp_candidate_v1'
  gridCount: number
  districtCount: number
  periodCount: number
  availableYears: number[]
  availableQuarters: QuarterNumber[]
  gridFiles: Record<string, string>
  districtFiles: Record<string, string>
  attributionFiles: Record<string, string>
  microhabitatFile: string
  rulesFile: string
  knowledgeFile: string
  priorityCounts: Record<DecisionPriorityKey, number>
  generatedFrom: Record<string, string>
}

export interface ProcessedDecisionPriority {
  key: DecisionPriorityKey
  label: string
  meaning: string
  source_level: 'A' | 'B' | 'C'
  source_rule_ids: string[]
}

export interface ProcessedDecisionAction {
  action_id: string
  title: string
  description: string
  action_mode: 'inspect' | 'monitor' | 'prepare' | 'verify'
  confidence_type: RecommendationConfidence
  requires_field_verification: boolean
  source_rule_ids: string[]
  source_ids: string[]
  evidence_fields: string[]
  operational_parameters: Record<string, unknown>
}

export interface ProcessedRuleTrace {
  rule_id: string
  source_level: 'A' | 'B' | 'C'
  source_ids: string[]
  matched_facts: Record<string, unknown>
  explanation: string
}

export interface ProcessedStructuredRecommendation {
  recommendation_id: string
  decision_priority: ProcessedDecisionPriority
  risk_summary: { level: string; source: DecisionRiskSource; value: number; value_source: DecisionValueSource }
  hotspot_summary: { gistar_class: string; is_formal_hotspot: boolean; lisa_cluster: string; lisa_evidence: string; persistence_status: PersistenceStatus }
  exposure_summary: { population_count: number; school_count: number; hospital_count: number; market_count: number; poi_total: number }
  inspection_targets: Array<Record<string, unknown>>
  recommended_actions: ProcessedDecisionAction[]
  evidence: Array<{ evidence_type: string; fields: string[]; model_version?: string }>
  rule_traces: ProcessedRuleTrace[]
  limitations: string[]
  limitation_messages: Record<string, string>
  provenance: string[]
  period_semantics: 'historical_review' | 'future_outlook'
  scope: { type: 'grid'; grid_id: string; district: string }
}

/** 构建阶段已完成事实与 Root 建议的主键联结；前端不得据此重新推导规则。 */
export interface ProcessedDecisionGridRecord {
  year: number
  quarter: QuarterNumber
  grid_row: number
  grid_col: number
  grid_id: string
  wgs84_lon: number
  wgs84_lat: number
  district: string
  district_code: string
  period_semantics: 'historical_review' | 'future_outlook'
  risk_value: number
  risk_level: string
  risk_level_code: number
  risk_source: DecisionRiskSource
  value_source: DecisionValueSource
  hotspot_class: string
  gi_zscore: number
  gi_pvalue: number
  is_formal_hotspot: boolean
  previous_risk_source: DecisionRiskSource | null
  persistence_status: PersistenceStatus
  transition_type: string
  local_moran_i: number
  lisa_pvalue: number
  lisa_cluster: 'HH' | 'LL' | 'HL' | 'LH' | 'NS'
  population_count: number
  poi_school_count: number
  poi_hospital_count: number
  poi_park_count: number
  poi_market_count: number
  poi_square_count: number
  poi_total_count: number
  key_poi_count: number
  city_population_rank: number
  district_population_rank: number
  city_key_poi_rank: number
  district_key_poi_rank: number
  competition_rank: number
  attribution_availability: 'available' | 'not_available_for_2026'
  is_out_of_training_domain: boolean | null
  limitations: string[]
  provenance: string[]
  validation_issues: string[]
  recommendation: ProcessedStructuredRecommendation
}

export interface ProcessedDecisionTopGrid {
  grid_id: string
  risk_value: number
  risk_level: string
  is_formal_hotspot: boolean
  lisa_cluster: string
  decision_priority: DecisionPriorityKey
  competition_rank: number
}

export interface ProcessedDecisionDistrictSummary {
  year: number
  quarter: QuarterNumber
  district: string
  district_code: string
  risk_source: DecisionRiskSource
  grid_count: number
  risk_mean: number
  risk_max: number
  risk_level_1_count: number
  risk_level_2_count: number
  risk_level_3_count: number
  risk_level_4_count: number
  formal_hotspot_count: number
  top_priority_grids: ProcessedDecisionTopGrid[]
  hotspot_area_km2: number
  hotspot_population: number
  hotspot_school_count: number
  hotspot_hospital_count: number
  hotspot_market_count: number
  hotspot_park_count: number
  hotspot_square_count: number
  hotspot_poi_total: number
}

export interface ProcessedMicrohabitatContext {
  grid_id: string
  district: string
  temporal_role: 'static_microhabitat_profile'
  profile: Record<string, number>
  district_comparison: Record<string, { grid_value: number; district_mean: number }>
}

export interface ProcessedAttributionContribution {
  feature_name: string
  feature_group: string
  feature_value: number
  shap_value: number
  contribution_strength: number
  direction: 'higher' | 'lower'
}

export interface ProcessedAttributionContext {
  grid_id: string
  quarter: QuarterNumber
  scope: 'pooled_observed_2022_2025_quarter'
  model_version: string
  is_out_of_training_domain: boolean
  top_contributions: ProcessedAttributionContribution[]
}

export interface ProcessedDecisionDataset {
  manifest: ProcessedDecisionManifest
  records: ProcessedDecisionGridRecord[]
  gridById: Map<string, ProcessedDecisionGridRecord>
  districtSummaries: ProcessedDecisionDistrictSummary[]
  microhabitatByGrid: Map<string, ProcessedMicrohabitatContext>
  attributionByGrid: Map<string, ProcessedAttributionContext>
  rules: Record<string, unknown>
  knowledge: Record<string, unknown>
}
