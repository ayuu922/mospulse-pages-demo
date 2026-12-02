import type { RiskLevelVM } from '@/types/viewModels/map'

export const RISK_CLASSIFICATION_VERSION = 'gzcdc_rmax_v1' as const

/**
 * 风险等级边界集中维护，避免地图、统计和 mock 各自复制阈值后发生错位。
 * 1、2、3 都属于前一级，因此判断必须使用 `<=`。
 */
export function classifyRiskScore(rmax: number): RiskLevelVM {
  if (!Number.isFinite(rmax) || rmax < 0) {
    throw new RangeError('Rmax 必须是非负有限数值')
  }
  if (rmax <= 1) return 1
  if (rmax <= 2) return 2
  if (rmax <= 3) return 3
  return 4
}

export const riskClassificationText: Record<
  RiskLevelVM,
  { label: string; rangeLabel: string }
> = {
  1: { label: 'Ⅰ 达标', rangeLabel: '0 ≤ Rmax ≤ 1' },
  2: { label: 'Ⅱ 低度风险', rangeLabel: '1 < Rmax ≤ 2' },
  3: { label: 'Ⅲ 中度风险', rangeLabel: '2 < Rmax ≤ 3' },
  4: { label: 'Ⅳ 高度风险', rangeLabel: 'Rmax > 3' },
}
