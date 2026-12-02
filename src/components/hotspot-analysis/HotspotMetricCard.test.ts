// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { HotspotMetricVM } from '@/types/viewModels/hotspot'
import HotspotMetricCard from './HotspotMetricCard.vue'

const metric: HotspotMetricVM = {
  id: 'current-hotspots',
  label: '当前显著热点',
  value: '12',
  unit: '格',
  description: '正式口径：H95 + H99',
  tone: 'danger',
  icon: 'hotspot',
}

describe('HotspotMetricCard readable compact contract', () => {
  it('以同一行保留指标名称、数值和单位，但不渲染图标与重复描述小字', () => {
    const wrapper = mount(HotspotMetricCard, { props: { metric } })

    const row = wrapper.get('.hotspot-metric')
    expect(row.get('.hotspot-metric__label').text()).toBe('当前显著热点')
    expect(row.get('.hotspot-metric__value strong').text()).toBe('12')
    expect(row.get('.hotspot-metric__value em').text()).toBe('格')
    expect(Array.from(row.element.children).map(child => child.className)).toEqual([
      'hotspot-metric__label',
      'hotspot-metric__value',
    ])
    expect(wrapper.find('small').exists()).toBe(false)
    expect(wrapper.find('.hotspot-metric__icon').exists()).toBe(false)
    expect(wrapper.find('svg').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('正式口径')
  })
})
