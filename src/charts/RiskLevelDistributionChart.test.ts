import { describe, expect, it } from 'vitest'
import chartSource from './RiskLevelDistributionChart.vue?raw'

describe('RiskLevelDistributionChart 产品化展示契约', () => {
  it('保留风险等级构成图与可读图例，但不渲染重复说明副标题', () => {
    expect(chartSource).toContain('<h2 class="card-title">风险等级占比</h2>')
    expect(chartSource).toContain('height="205px"')
    expect(chartSource).not.toContain('class="card-subtitle"')
    expect(chartSource).not.toContain('仅统计当前筛选范围内')
    expect(chartSource).toContain("textStyle: { color: '#78908c', fontSize: 12 }")
  })
})
