// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DashboardTrendPointVM } from '@/types/viewModels/dashboard'
import DashboardQuarterSummary from './DashboardQuarterSummary.vue'

const points: DashboardTrendPointVM[] = [
  { quarter: 1, meanRiskScore: 1.4, highRiskGridCount: 1 },
  { quarter: 2, meanRiskScore: 1.2, highRiskGridCount: 2 },
  { quarter: 3, meanRiskScore: 1.1, highRiskGridCount: 3 },
  { quarter: 4, meanRiskScore: 1.3, highRiskGridCount: 4 },
]

describe('DashboardQuarterSummary', () => {
  it('summarizes the selected quarter against its actual previous quarter', () => {
    const wrapper = mount(DashboardQuarterSummary, { props: { points, currentQuarter: 3 } })

    expect(wrapper.get('h2').text()).toBe('季度态势变化')
    expect(wrapper.text()).toContain('当前 Q3')
    expect(wrapper.text()).toContain('1.10 Rmax')
    expect(wrapper.text()).toContain('较上季度下降 0.10')
    expect(wrapper.findAll('[data-quarter-point]')).toHaveLength(4)
    expect(wrapper.find('canvas').exists()).toBe(false)
  })

  it('labels an increase with two decimal places', () => {
    const wrapper = mount(DashboardQuarterSummary, {
      props: {
        points: points.map((point) => point.quarter === 3 ? { ...point, meanRiskScore: 1.31 } : point),
        currentQuarter: 3,
      },
    })

    expect(wrapper.text()).toContain('较上季度上升 0.11')
  })

  it('uses a tolerance for an unchanged quarter', () => {
    const wrapper = mount(DashboardQuarterSummary, {
      props: {
        points: points.map((point) => point.quarter === 3 ? { ...point, meanRiskScore: 1.204 } : point),
        currentQuarter: 3,
      },
    })

    expect(wrapper.text()).toContain('较上季度持平')
  })

  it('labels Q1 as the first quarter when no previous quarter exists', () => {
    const wrapper = mount(DashboardQuarterSummary, { props: { points, currentQuarter: 1 } })

    expect(wrapper.text()).toContain('本年度首个季度')
  })
})
