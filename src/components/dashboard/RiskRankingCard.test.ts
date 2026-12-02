// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DashboardDistrictRankVM } from '@/types/viewModels/dashboard'
import RiskRankingCard from './RiskRankingCard.vue'

const regions: DashboardDistrictRankVM[] = [
  { rank: 1, districtId: 'district-440115', districtName: '南沙区', formalHotspotCount: 8, hotspotExposedPopulation: 19277.893 },
  { rank: 2, districtId: 'district-440104', districtName: '越秀区', formalHotspotCount: 6, hotspotExposedPopulation: 14200 },
  { rank: 3, districtId: 'district-440106', districtName: '天河区', formalHotspotCount: 5, hotspotExposedPopulation: 11800 },
  { rank: 4, districtId: 'district-440105', districtName: '海珠区', formalHotspotCount: 4, hotspotExposedPopulation: 9600 },
  { rank: 5, districtId: 'district-440111', districtName: '白云区', formalHotspotCount: 3, hotspotExposedPopulation: 7400 },
]

describe('RiskRankingCard', () => {
  it('presents five hotspot-exposure districts in compact ten-thousand population units', () => {
    const wrapper = mount(RiskRankingCard, {
      props: { regions, to: { path: '/hotspot' } },
      global: {
        stubs: {
          RouterLink: { props: ['to'], template: '<a :href="to.path"><slot /></a>' },
          'el-icon': true,
        },
      },
    })

    expect(wrapper.get('h2').text()).toBe('热点暴露区县排行')
    expect(wrapper.findAll('li')).toHaveLength(5)
    expect(wrapper.text()).toContain('1.93 万人')
    expect(wrapper.text()).not.toContain('19,277.893')
    expect(wrapper.text()).not.toContain('查看热点分析')
    expect(wrapper.text()).not.toContain('热点暴露人口')
  })
})
