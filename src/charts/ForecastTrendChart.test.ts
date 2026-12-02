import { describe, expect, it } from 'vitest'
import chartSource from './ForecastTrendChart.vue?raw'

describe('ForecastTrendChart 产品化展示契约', () => {
  it('保留季度风险趋势图与季度标签，但不渲染重复说明副标题', () => {
    expect(chartSource).toContain('<h2 class="card-title">季度风险趋势</h2>')
    expect(chartSource).toContain('height="205px"')
    expect(chartSource).not.toContain('class="card-subtitle"')
    expect(chartSource).not.toContain('有效监测网格平均 Rmax')
    expect(chartSource).toContain("axisLabel: { color: '#78908c', fontSize: 12, interval: 0 }")
    expect(chartSource).toContain("axisLabel: { color: '#78908c', fontSize: 12 }")
  })
})
