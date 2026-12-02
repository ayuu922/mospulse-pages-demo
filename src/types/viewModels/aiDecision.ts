import type { SpatialQueryVM, StatusToneVM } from './common'
import type { DecisionPriorityKey, PersistenceStatus, RecommendationConfidence } from '@/types/processedDecision'
import type { DecisionAnswerBasis, DecisionConversationMessage, DecisionResolvedContext } from '@/types/decisionAssistant'

export type DecisionScopeVM = 'district' | 'grid'
export type DecisionIntentVM = 'priority' | 'risk' | 'inspection' | 'exposure' | 'environment' | 'limitations' | 'general'

export interface AiDecisionQueryVM extends SpatialQueryVM {
  scope: DecisionScopeVM
  question: string
  selectedGridId?: string | null
}

export interface DecisionContextVM {
  regionLabel: string
  quarterLabel: string
  scope: DecisionScopeVM
  scopeLabel: string
  riskSourceLabel: string
  statement: string
}

export interface DecisionPriorityVM {
  key: DecisionPriorityKey
  label: string
  meaning: string
  sourceLevel: 'A' | 'B' | 'C'
  tone: StatusToneVM
}

export interface DecisionActionVM {
  id: string
  title: string
  description: string
  actionMode: string
  actionModeLabel: string
  confidenceType: RecommendationConfidence
  confidenceLabel: string
  requiresFieldVerification: boolean
}

export interface DecisionRuleTraceVM {
  id: string
  ruleId: string
  ruleVersion: string
  sourceLevel: 'A' | 'B' | 'C'
  sourceIds: string[]
  matchedFacts: string
  explanation: string
}

export interface DecisionEvidenceVM {
  id: string
  title: string
  value: string
  source: string
  tone: StatusToneVM
}

export interface DecisionAttributionVM {
  modelVersion: string
  scopeLabel: string
  isOutOfTrainingDomain: boolean
  contributions: Array<{
    featureName: string
    label: string
    groupLabel: string
    strength: number
    direction: 'higher' | 'lower'
    directionLabel: string
  }>
}

export interface DecisionGridVM {
  id: string
  district: string
  year: number
  quarter: number
  riskValue: number
  riskLevel: string
  riskSourceLabel: string
  valueSourceLabel: string
  hotspotLabel: string
  lisaLabel: string
  persistenceStatus: PersistenceStatus
  persistenceLabel: string
  transitionLabel: string
  populationCount: number
  poi: { school: number; hospital: number; park: number; market: number; square: number; total: number }
  priority: DecisionPriorityVM
  actions: DecisionActionVM[]
  evidence: DecisionEvidenceVM[]
  ruleTraces: DecisionRuleTraceVM[]
  limitations: string[]
  attribution: DecisionAttributionVM | null
  microhabitat: Array<{ key: string; label: string; value: number }>
  provenance: string[]
}

export interface DecisionTopGridVM {
  id: string
  rank: number
  district: string
  riskValue: number
  riskLevel: string
  hotspotLabel: string
  priority: DecisionPriorityVM
}

export interface DecisionDistrictSummaryVM {
  gridCount: number
  riskMean: number
  riskMax: number
  riskLevelCounts: [number, number, number, number]
  formalHotspotCount: number
  hotspotArea: number
  hotspotPopulation: number
  poi: { school: number; hospital: number; park: number; market: number; square: number; total: number }
}

export interface DecisionAnswerSectionVM { id: string; title: string; items: string[] }
export interface StructuredDecisionAnswerVM {
  id: string
  intent: DecisionIntentVM
  title: string
  summary: string
  sections: DecisionAnswerSectionVM[]
  limitations: string[]
}

export interface DecisionMessageVM {
  id: string
  role: 'user' | 'assistant'
  createdAt: string
  content: string
  answer?: StructuredDecisionAnswerVM
  responseSource?: 'intelligent' | 'fallback'
  historyEligible?: boolean
  sourceQuestion?: string
  answerBasis?: DecisionAnswerBasis
  resolvedContext?: DecisionResolvedContext
}

export function buildConversationHistory(messages: DecisionMessageVM[]): DecisionConversationMessage[] {
  return messages
    .filter((message) => message.historyEligible !== false)
    .slice(-12)
    .map(({ role, content }) => ({ role, content }))
}

export interface AiDecisionPageVM {
  context: DecisionContextVM
  summary: DecisionDistrictSummaryVM
  selectedGrid: DecisionGridVM | null
  topGrids: DecisionTopGridVM[]
  quickQuestions: string[]
  welcomeMessage: DecisionMessageVM
  disclaimer: string
}
