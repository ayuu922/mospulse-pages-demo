export type DecisionRegion =
  | '广州市'
  | '越秀区'
  | '海珠区'
  | '天河区'
  | '荔湾区'
  | '白云区'
  | '番禺区'
  | '黄埔区'
export type DecisionQuarter = `${2022 | 2023 | 2024 | 2025} Q${1 | 2 | 3 | 4}`
export type DecisionScope = 'citywide' | 'high-risk' | 'hotspot' | 'exposure'
export type DecisionIntent =
  | 'risk-reason'
  | 'priority-control'
  | 'hotspot-change'
  | 'control-plan'
  | 'general'
export type DecisionMessageRole = 'user' | 'assistant'
export type EvidenceType = 'risk' | 'hotspot' | 'shap' | 'exposure' | 'context'
export type ToolCallName =
  | 'get_risk_by_region'
  | 'get_grid_detail'
  | 'get_shap_explanation'
  | 'get_hotspot_change'
  | 'get_exposure_stats'

export interface DecisionContext {
  region: DecisionRegion
  quarter: DecisionQuarter
  scope: DecisionScope
}

export interface StructuredDecisionAnswer {
  id: string
  intent: DecisionIntent
  riskConclusion: string
  keyAreas: string[]
  drivers: string[]
  exposures: string[]
  measures: string[]
  uncertainty: string
}

export interface DecisionMessage {
  id: string
  role: DecisionMessageRole
  createdAt: string
  content: string
  answer?: StructuredDecisionAnswer
}

export interface EvidenceItem {
  id: string
  type: EvidenceType
  title: string
  value: string
  source: string
  updatedAt: string
}

export interface ToolCallRecord {
  id: string
  name: ToolCallName
  status: 'success'
  durationMs: number
  parameters: string
  resultSummary: string
}

export interface DecisionPriorityRegion {
  id: string
  rank: number
  name: string
  district: string
  riskValue: number
  hotspotStatus: string
  exposedPopulation: number
  keyPoiCount: number
  priorityScore: number
}

export interface ControlRecommendation {
  id: string
  priority: 'high' | 'medium' | 'routine'
  title: string
  target: string
  action: string
}

export interface DecisionResponseBundle {
  answer: StructuredDecisionAnswer
  evidence: EvidenceItem[]
  toolRecords: ToolCallRecord[]
  priorityRegions: DecisionPriorityRegion[]
  recommendations: ControlRecommendation[]
}
