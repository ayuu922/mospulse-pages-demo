import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ForecastMetricCard from './ForecastMetricCard.vue'
import type { RiskMetricVM } from '../../types/viewModels/riskForecast'

const metric: RiskMetricVM = {
  id: 'grid-count',
  label: '网格总数',
  value: '7866',
  unit: '个',
  tone: 'primary',
  icon: 'monitoring',
}

describe('ForecastMetricCard 产品化展示契约', () => {
  it('只展示指标标签、关键数字和单位，不渲染趋势装饰', () => {
    const wrapper = mount(ForecastMetricCard, { props: { metric } })
    expect(wrapper.get('[data-metric-label]').text()).toBe('网格总数')
    expect(wrapper.get('[data-metric-value]').text()).toContain('7866')
    expect(wrapper.get('[data-metric-unit]').text()).toBe('个')
    expect(wrapper.find('[data-metric-change]').exists()).toBe(false)
    expect(wrapper.find('[data-metric-arrow]').exists()).toBe(false)
  })
})
