// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HotspotDistributionChart from './HotspotDistributionChart.vue'

describe('HotspotDistributionChart readable compact contract', () => {
  it('保留分布图标题与图表容器，删除重复构成副标题', () => {
    const wrapper = mount(HotspotDistributionChart, {
      props: {
        mode: 'gi-star',
        items: [{ key: 'hotspot_95', label: 'H95', value: 4, color: '#e8645d' }],
      },
      global: {
        stubs: {
          BaseChart: { template: '<div data-chart-stub />' },
        },
      },
    })

    expect(wrapper.get('h2').text()).toBe('空间统计类别分布')
    expect(wrapper.get('[data-chart-stub]').attributes('data-chart-stub')).toBeDefined()
    expect(wrapper.find('.card-subtitle').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('构成')
  })
})
