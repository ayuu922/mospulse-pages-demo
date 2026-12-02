// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DashboardPoiVM } from '@/types/viewModels/dashboard'
import DashboardPoiSummary from './DashboardPoiSummary.vue'

const basePoi: DashboardPoiVM = {
  poiId: 'poi-1',
  name: null,
  poiType: 'hospital',
  longitude: 113,
  latitude: 23,
  districtId: 'district-440115',
  districtName: '南沙区',
  gridId: 'R001_C001',
}

describe('DashboardPoiSummary', () => {
  it('null POI不渲染摘要', () => {
    expect(mount(DashboardPoiSummary, { props: { poi: null } }).find('[data-poi-summary]').exists()).toBe(false)
  })

  it('uses districtTypeCounts for the selected region', () => {
    const wrapper = mount(DashboardPoiSummary, {
      props: {
        poi: null,
        regionId: 'district-440115',
        catalog: {
          totalCount: 3,
          typeCounts: { school: 1, hospital: 1, market: 1 },
          districtTypeCounts: {
            guangzhou: { school: 0, hospital: 0, market: 0 },
            'district-440115': { school: 2, hospital: 0, market: 1 },
          },
          pois: [],
        },
      },
    })
    expect(wrapper.get('[data-poi-counts]').text()).toContain('学校 2')
    expect(wrapper.get('[data-poi-counts]').text()).toContain('市场 1')
  })

  it.each([
    ['school', '学校'],
    ['hospital', '医院'],
    ['market', '市场'],
  ] as const)('显示%s的null名称fallback、类型、区县和网格', (poiType, label) => {
    const wrapper = mount(DashboardPoiSummary, { props: { poi: { ...basePoi, poiType } } })

    expect(wrapper.get('[data-poi-summary]').text()).toContain(`未命名${label}`)
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).toContain('南沙区')
    expect(wrapper.text()).toContain('R001_C001')
  })
})
