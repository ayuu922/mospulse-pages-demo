// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HotspotTrendChart from './HotspotTrendChart.vue'

describe('HotspotTrendChart readable compact contract', () => {
  it('保留趋势图标题与图表容器，删除重复季度说明副标题', () => {
    const wrapper = mount(HotspotTrendChart, {
      props: {
        mode: 'migration',
        points: [{ quarterId: '2025-Q1', quarter: '2025 Q1', significant: 4, persistent: 2, newHotspots: 1 }],
      },
      global: {
        stubs: {
          BaseChart: { template: '<div data-chart-stub />' },
        },
      },
    })

    expect(wrapper.get('h2').text()).toBe('热点季度变化趋势')
    expect(wrapper.get('[data-chart-stub]').attributes('data-chart-stub')).toBeDefined()
    expect(wrapper.find('.card-subtitle').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('持续与新增变化')
  })
})
