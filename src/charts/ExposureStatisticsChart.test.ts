// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { ExposureStatisticVM } from '@/types/viewModels/hotspot'
import ExposureStatisticsChart from './ExposureStatisticsChart.vue'

const items: ExposureStatisticVM[] = [
  { key: 'schools', label: '学校', value: 12, unit: '处', color: '#e8645d' },
  { key: 'population', label: '暴露人口', value: 12345, unit: '人', color: '#087f72' },
]

describe('ExposureStatisticsChart readable compact contract', () => {
  it('保留暴露统计标题和人口摘要，删除重复范围说明副标题', () => {
    const wrapper = mount(ExposureStatisticsChart, {
      props: { items },
      global: {
        stubs: {
          BaseChart: { template: '<div data-chart-stub />' },
        },
      },
    })

    expect(wrapper.get('h2').text()).toBe('正式热点暴露统计')
    expect(wrapper.get('[data-chart-stub]').attributes('data-chart-stub')).toBeDefined()
    expect(wrapper.find('.card-subtitle').exists()).toBe(false)
    expect(wrapper.text()).toContain('暴露人口')
    expect(wrapper.text()).toContain('1.2 万')
  })
})
