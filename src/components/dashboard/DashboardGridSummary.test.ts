// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DashboardGridSummary from './DashboardGridSummary.vue'

describe('DashboardGridSummary', () => {
  it('shows only Dashboard VM facts and the contextual full-analysis link', () => {
    const wrapper = mount(DashboardGridSummary, {
      props: {
        year: 2026,
        quarter: 2,
        periodLabel: '2026风险展望 · Q2',
        to: { path: '/risk', query: { grid_id: 'R087_C036' } },
        grid: {
          gridId: 'R087_C036', districtId: 'district-440115', districtName: '南沙区',
          riskValue: 3.5, riskLevel: 4, formalHotspot: true,
          gistarClass: 'hotspot_99', candidatePriority: 'high_priority_inspection',
        },
      },
      global: {
        stubs: {
          RouterLink: { props: ['to'], template: '<a :href="to.path"><slot /></a>' },
        },
      },
    })
    expect(wrapper.text()).toContain('R087_C036')
    expect(wrapper.text()).toContain('候选核查优先级')
    expect(wrapper.text()).toContain('查看该网格完整分析')
    expect(wrapper.get('a').attributes('href')).toContain('/risk')
    expect(wrapper.text()).not.toContain('候选核查优先级用于辅助现场核查排序，不代表官方疾控处置等级')
    expect(wrapper.text()).not.toContain('2026风险展望')
    expect(wrapper.text()).not.toContain('SELECTED GRID')
    expect(wrapper.text()).not.toContain('competition_mvp_candidate_v1')
    expect(wrapper.text()).not.toContain('SHAP')
    expect(wrapper.text()).not.toContain('环境归因')
  })

  it('does not render a full-analysis link when no grid is selected', () => {
    const wrapper = mount(DashboardGridSummary, {
      props: {
        year: 2025,
        quarter: 3,
        periodLabel: '2025 Q3',
        to: { path: '/risk', query: { grid_id: 'R087_C036' } },
        grid: null,
      },
      global: {
        stubs: {
          RouterLink: { props: ['to'], template: '<a :href="to.path"><slot /></a>' },
        },
      },
    })

    expect(wrapper.find('a').exists()).toBe(false)
  })
})
