import type { QuarterNumber } from './viewModels/common'
import type { DecisionScopeVM } from './viewModels/aiDecision'

export type DecisionAssistantDetailLevel = 'normal' | 'expanded'
export type DecisionAssistantResponseSource = 'intelligent' | 'fallback'
export type DecisionAssistantIntent =
  | 'PRIORITY_REASON' | 'REGIONAL_RISK' | 'RISK_STATUS' | 'HOTSPOT' | 'INSPECTION'
  | 'EXPOSURE' | 'ENVIRONMENT' | 'LIMITATIONS' | 'GENERAL'

export type DecisionConversationRole = 'user' | 'assistant'

export interface DecisionConversationMessage {
  role: DecisionConversationRole
  content: string
}

export interface DecisionAnswerBasisItem {
  id: string
  label: string
  value: string
  sourceLevel?: 'A' | 'B' | 'C'
}

export interface DecisionAnswerBasis {
  currentData: DecisionAnswerBasisItem[]
  projectKnowledge: Array<{
    id: string
    sourceId?: string
    title: string
    summary?: string
    sourceLevel: 'A' | 'B' | 'C'
    scope: string
  }>
  generalKnowledge: {
    allowed: true
    label: '通用知识'
    boundary: '仅用于解释和非定量核查思路'
  }
}

export interface DecisionAssistantRequest {
  schemaVersion: 'mosquitoai_decision_assistant_request_v1'
  question: string
  contextId: string
  scope: DecisionScopeVM
  year: number
  quarter: QuarterNumber
  gridId?: string
  district?: string
  focusDistrict?: string
  detailLevel: DecisionAssistantDetailLevel
  conversationHistory?: DecisionConversationMessage[]
}

export interface DecisionResolvedContext {
  scope: DecisionScopeVM
  year: number
  quarter: QuarterNumber
  district?: string
  gridId?: string
  contextId: string
  label: string
}

export interface DecisionAssistantApiResponse {
  schemaVersion: 'mosquitoai_decision_assistant_api_response_v2'
  contextId: string
  resolvedContext?: DecisionResolvedContext
  intent: DecisionAssistantIntent
  answerType: 'priority_reason' | 'regional_risk' | 'risk' | 'hotspot' | 'inspection' | 'exposure' | 'environment' | 'limitations' | 'general'
  responseSource: DecisionAssistantResponseSource
  fallbackReason: string | null
  answer: string
  usedEvidenceIds: string[]
  usedActionIds: string[]
  usedLimitationIds: string[]
  detailLevel: DecisionAssistantDetailLevel
  answerBasis: DecisionAnswerBasis
}

export interface DecisionContextIdentity {
  scope: DecisionScopeVM
  year: number
  quarter: QuarterNumber
  gridId?: string | null
  district?: string | null
}
