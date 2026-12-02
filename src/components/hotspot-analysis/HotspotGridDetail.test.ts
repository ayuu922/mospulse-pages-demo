// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { HotspotGridVM } from '@/types/viewModels/hotspot'
import HotspotGridDetail from './HotspotGridDetail.vue'

const grid: HotspotGridVM = {
  id: 'R001_C001',
  year: 2025,
  quarter: 3,
  district: '天河区',
  streetName: '石牌街道',
  riskValue: 4.2,
  zScore: 2.6,
  pValue: 0.01,
  giCategory: 'hotspot',
  lisaCategory: 'high-high',
  migrationCategory: 'persistent',
  exposedPopulation: 12345,
  poi: { schools: 2, hospitals: 1, parks: 3, markets: 4, squares: 1, total: 11 },
  priorityScore: 8,
  analysisMode: 'gi-star',
  riskSourceLabel: '历史风险重建',
  giClass: 'hotspot_95',
  giZScore: 2.6,
  giPValue: 0.01,
}

describe('HotspotGridDetail readable compact contract', () => {
  it('保留详情标题、字段和重点对象标签，删除标题说明与底部数据来源废话', () => {
    const wrapper = mount(HotspotGridDetail, { props: { grid } })

    expect(wrapper.get('h2').text()).toBe('热点网格详情')
    expect(wrapper.find('.card-subtitle').exists()).toBe(false)
    expect(wrapper.find('.detail-notice').exists()).toBe(false)
    expect(wrapper.text()).toContain('网格编号')
    expect(wrapper.text()).toContain('当前风险值')
    expect(wrapper.text()).toContain('学校')
    expect(wrapper.text()).toContain('医院')
    expect(wrapper.text()).toContain('公园')
    expect(wrapper.text()).toContain('市场')
    expect(wrapper.text()).toContain('广场')
    expect(wrapper.text()).toContain('POI 总数')
  })
})
