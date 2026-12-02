import type { QuarterId } from '@/types/viewModels/common'
import type { RiskDataModeVM } from '@/types/viewModels/riskForecast'

const historicalYears = [2022, 2023, 2024, 2025] as const

/** 深链首次进入风险页时直接选择正式平台口径，避免先加载旧监测模式再闪到正确年份。 */
export function resolveRiskDataModeForYear(year: number): RiskDataModeVM {
  return year === 2026 ? 'future-outlook' : 'historical-reconstruction'
}

/** 模式切换在一个入口归一年份，避免 2025 与 2026 的数据上下文交叉加载。 */
export function getRiskModeYearOptions(mode: RiskDataModeVM): number[] {
  return mode === 'future-outlook' ? [2026] : [...historicalYears]
}

export function normalizeRiskModeQuarterId(
  mode: RiskDataModeVM,
  currentQuarterId: QuarterId,
): QuarterId {
  const quarter = currentQuarterId.slice(-2)
  const currentYear = Number(currentQuarterId.slice(0, 4))
  const year = mode === 'future-outlook'
    ? 2026
    : historicalYears.some((year) => year === currentYear)
      ? currentYear
      : 2025
  return `${year}-${quarter}` as QuarterId
}
