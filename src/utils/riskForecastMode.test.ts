import { describe, expect, it } from 'vitest'
import {
  getRiskModeYearOptions,
  normalizeRiskModeQuarterId,
  resolveRiskDataModeForYear,
} from './riskForecastMode'

describe('riskForecastMode', () => {
  it('监测与历史重建只提供 2022—2025，风险展望只提供 2026', () => {
    expect(getRiskModeYearOptions('monitoring')).toEqual([2022, 2023, 2024, 2025])
    expect(getRiskModeYearOptions('historical-reconstruction')).toEqual([2022, 2023, 2024, 2025])
    expect(getRiskModeYearOptions('future-outlook')).toEqual([2026])
  })

  it('切换风险展望时保留季度并把无效年份原子归一到 2026', () => {
    expect(normalizeRiskModeQuarterId('future-outlook', '2025-Q3')).toBe('2026-Q3')
    expect(normalizeRiskModeQuarterId('monitoring', '2026-Q2')).toBe('2025-Q2')
    expect(normalizeRiskModeQuarterId('historical-reconstruction', '2024-Q4')).toBe('2024-Q4')
  })

  it('deep link进入风险页时按年份选择正式展示模式', () => {
    expect(resolveRiskDataModeForYear(2025)).toBe('historical-reconstruction')
    expect(resolveRiskDataModeForYear(2026)).toBe('future-outlook')
  })
})
