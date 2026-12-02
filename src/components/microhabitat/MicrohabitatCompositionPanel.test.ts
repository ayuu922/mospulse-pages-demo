// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type {
  HotspotMicrohabitatComparisonItemVM,
  MicrohabitatDistrictComparisonItemVM,
  MicrohabitatProfileItemVM,
} from '@/types/viewModels/microhabitat'

import MicrohabitatCompositionPanel from './MicrohabitatCompositionPanel.vue'

const profileItems: MicrohabitatProfileItemVM[] = [{
  key: 'ground_impervious', label: '不透水地面', value: 42, color: '#4b7772', unit: '%',
}]
const districtItems: MicrohabitatDistrictComparisonItemVM[] = [{
  key: 'ground_impervious', label: '不透水地面', gridValue: 42, districtMean: 35, difference: 7, unit: '%',
}]
const hotspotItems: HotspotMicrohabitatComparisonItemVM[] = Array.from({ length: 6 }, (_, index) => ({
  key: `feature-${index}`,
  label: `特征${index + 1}`,
  hotspotMean: 10,
  nonHotspotMean: 10 - index,
  difference: index === 0 ? 0.4 : index === 1 ? -0.3 : index === 2 ? 0.2 : index === 3 ? -0.1 : index === 4 ? 0.05 : 0.01,
  unit: '百分点',
}))

function mountPanel() {
  return mount(MicrohabitatCompositionPanel, {
    props: {
      profileItems,
      districtItems,
      district: '越秀区',
      hotspotItems,
      hotspotYear: 2025,
      hotspotQuarter: 2,
      hotspotYears: [2024, 2025],
    },
    global: {
      stubs: {
        MicrohabitatCompositionChart: { template: '<div class="profile-chart-stub" />' },
        MicrohabitatComparison: { template: '<div class="district-chart-stub" />' },
        HotspotMicrohabitatComparison: {
          props: ['items'],
          template: '<div class="hotspot-chart-stub" :data-count="items.length" />',
        },
      },
    },
  })
}

describe('MicrohabitatCompositionPanel', () => {
  it('默认只显示 12 类微生境构成', () => {
    const wrapper = mountPanel()

    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toBe('12 类构成')
    expect(wrapper.find('.profile-chart-stub').exists()).toBe(true)
    expect(wrapper.find('.district-chart-stub').exists()).toBe(false)
    expect(wrapper.find('.hotspot-chart-stub').exists()).toBe(false)
  })

  it('区县页签只显示区县比较', async () => {
    const wrapper = mountPanel()

    await wrapper.find('[data-tab="district"]').trigger('click')

    expect(wrapper.find('.profile-chart-stub').exists()).toBe(false)
    expect(wrapper.find('.district-chart-stub').exists()).toBe(true)
    expect(wrapper.find('.hotspot-chart-stub').exists()).toBe(false)
  })

  it('热点页签只显示差异绝对值最大的五项', async () => {
    const wrapper = mountPanel()

    await wrapper.find('[data-tab="hotspot"]').trigger('click')

    expect(wrapper.find('.hotspot-chart-stub').attributes('data-count')).toBe('5')
    expect(wrapper.find('.profile-chart-stub').exists()).toBe(false)
    expect(wrapper.find('.district-chart-stub').exists()).toBe(false)
  })
})
