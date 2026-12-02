// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { EnvironmentContributionVM } from '@/types/viewModels/microhabitat'

import MicrohabitatContributionPanel from './MicrohabitatContributionPanel.vue'

const localItems: EnvironmentContributionVM[] = [{
  featureName: 'temperature_squared',
  label: '温度²',
  group: 'climate',
  groupLabel: '气象与植被',
  shapValue: 0.42,
  strength: 0.42,
  direction: 'positive',
}]

const globalItems: EnvironmentContributionVM[] = [{
  featureName: 'population_density_km2',
  label: '人口密度',
  group: 'population',
  groupLabel: '人口',
  shapValue: 0.31,
  strength: 0.31,
  direction: 'positive',
  rank: 1,
}]

function mountPanel() {
  return mount(MicrohabitatContributionPanel, {
    props: { localItems, globalItems },
    global: {
      stubs: {
        ShapLocalChart: { props: ['items'], template: '<div class="local-chart-stub">local {{ items.length }}</div>' },
        GlobalAttributionChart: { props: ['items'], template: '<div class="global-chart-stub">global {{ items.length }}</div>' },
      },
    },
  })
}

describe('MicrohabitatContributionPanel', () => {
  it('默认只展示当前网格局部贡献图', () => {
    const wrapper = mountPanel()

    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('当前网格')
    expect(wrapper.find('.local-chart-stub').exists()).toBe(true)
    expect(wrapper.find('.global-chart-stub').exists()).toBe(false)
  })

  it('切换到全市概览时只展示全局贡献图', async () => {
    const wrapper = mountPanel()

    await wrapper.find('[data-tab="global"]').trigger('click')

    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('全市概览')
    expect(wrapper.find('.local-chart-stub').exists()).toBe(false)
    expect(wrapper.find('.global-chart-stub').exists()).toBe(true)
  })
})
