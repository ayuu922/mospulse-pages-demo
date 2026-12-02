import type { ProcessedDecisionDataset } from './processedDecision'
import type { ProcessedGistarDataset } from './processedHotspot'
import type { ProcessedHistoricalRiskDataset, ProcessedFutureRiskDataset } from './processedRisk'

/** M6.1 聚合数据集只组合既有 M2/M3/M5 正式契约，不复制或改写上游结果。 */
export interface ProcessedDashboardDataset {
  risk: ProcessedHistoricalRiskDataset | ProcessedFutureRiskDataset
  hotspot: ProcessedGistarDataset
  decision: ProcessedDecisionDataset
}
