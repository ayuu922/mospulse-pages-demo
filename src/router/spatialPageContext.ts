import type { QuarterNumber } from '@/types/viewModels/common'
import type { DecisionScopeVM } from '@/types/viewModels/aiDecision'

export function resolveMicrohabitatPeriod(year: number, quarter: QuarterNumber) {
  return {
    attributionQuarter: quarter,
    hotspotYear: Math.min(year, 2025),
    hotspotQuarter: quarter,
    futureOutlook: year === 2026,
  }
}

/** 有网格才提升到 grid scope；无网格时不凭空改变 AI 页面原有分析范围。 */
export function resolveAiScopeFromSpatialContext(
  gridId: string | null,
  currentScope: DecisionScopeVM,
): DecisionScopeVM {
  return gridId ? 'grid' : currentScope
}
