// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { DecisionGridVM } from '@/types/viewModels/aiDecision'
import DecisionSupportPanel from './DecisionSupportPanel.vue'

const selectedGrid = {
  id: 'R082_C071',
  district: '天河区',
  year: 2025,
  quarter: 3,
  riskValue: 3.12,
  riskLevel: 'Ⅳ',
  riskSourceLabel: '历史风险重建',
  valueSourceLabel: '实际监测',
  hotspotLabel: '持续正式热点',
  lisaLabel: '高值聚集',
  persistenceStatus: 'persistent',
  persistenceLabel: '持续热点',
  transitionLabel: '较上一季度上升',
  populationCount: 1200,
  poi: { school: 1, hospital: 1, park: 1, market: 1, square: 1, total: 5 },
  priority: {
    key: 'high_priority_inspection',
    label: '高优先级核查',
    meaning: '比赛版候选现场核查排序参考，不是官方处置分级',
    sourceLevel: 'C',
    tone: 'danger',
  },
  actions: [{
    id: 'ACTION-1', title: '现场风险核实', description: '结合网格位置核实风险事实。',
    actionMode: 'verify', actionModeLabel: '现场核查', confidenceType: 'official',
    confidenceLabel: '正式依据', requiresFieldVerification: true,
  }],
  evidence: [{ id: 'risk', title: '风险等级', value: 'Ⅳ', source: 'risk', tone: 'danger' }],
  ruleTraces: [{
    id: 'RULE-1-0', ruleId: 'RULE-1', ruleVersion: 'v1', sourceLevel: 'C',
    sourceIds: ['SOURCE-1'], matchedFacts: '{"risk_level":"Ⅳ"}', explanation: '测试规则',
  }],
  limitations: [],
  attribution: null,
  microhabitat: [],
  provenance: ['risk:test'],
} as DecisionGridVM

describe('DecisionSupportPanel', () => {
  it('使用三页签并保留正式支持区入口', () => {
    const wrapper = mount(DecisionSupportPanel, {
      props: {
        summary: { gridCount: 10, riskMean: 1.2, riskMax: 3.2, riskLevelCounts: [1, 2, 3, 4], formalHotspotCount: 2, hotspotArea: 1, hotspotPopulation: 2, poi: { school: 1, hospital: 1, park: 1, market: 1, square: 1, total: 5 } },
        selectedGrid: null,
        topGrids: [],
      },
      global: {
        stubs: {
          'el-icon': true,
          'el-tabs': { template: '<div><slot /></div>' },
          'el-tab-pane': { props: ['label'], template: '<section><strong>{{ label }}</strong><slot /></section>' },
          'el-empty': { template: '<div><slot /></div>' },
        },
      },
    })

    expect(wrapper.findAll('section > strong').map((node) => node.text())).toEqual(['核查建议', '重点网格', '依据与边界'])
    expect(wrapper.text()).not.toContain('规则降级回答')
  })

  it('让规则追踪保持为默认收起的技术详情并移除内部等级与重复现场提示', () => {
    const wrapper = mount(DecisionSupportPanel, {
      props: {
        summary: { gridCount: 10, riskMean: 1.2, riskMax: 3.2, riskLevelCounts: [1, 2, 3, 4], formalHotspotCount: 2, hotspotArea: 1, hotspotPopulation: 2, poi: { school: 1, hospital: 1, park: 1, market: 1, square: 1, total: 5 } },
        selectedGrid,
        topGrids: [],
      },
      global: {
        stubs: {
          'el-icon': true,
          'el-tabs': { template: '<div><slot /></div>' },
          'el-tab-pane': { props: ['label'], template: '<section><strong>{{ label }}</strong><slot /></section>' },
          'el-empty': { template: '<div><slot /></div>' },
        },
      },
    })

    expect(wrapper.find('.support-context').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('比赛版候选现场核查排序参考')
    expect(wrapper.text()).not.toContain('来源级别 C')
    expect(wrapper.text()).not.toContain('与风险等级分开表达')
    expect(wrapper.text()).not.toContain('需要现场核实')
    expect(wrapper.text()).toContain('当前事实')
    expect(wrapper.text()).toContain('使用边界与环境核查线索')
    expect(wrapper.find('details.technical-details').exists()).toBe(true)
    expect(wrapper.find('details.technical-details').attributes('open')).toBeUndefined()
  })

  it('不在建议卡重复显示辅助信息，但保留动作内容', () => {
    const selectedGridWithAuxiliaryLabel = {
      ...selectedGrid,
      actions: selectedGrid.actions.map((action) => ({ ...action, confidenceLabel: '辅助信息' })),
    } as DecisionGridVM
    const wrapper = mount(DecisionSupportPanel, {
      props: {
        summary: { gridCount: 10, riskMean: 1.2, riskMax: 3.2, riskLevelCounts: [1, 2, 3, 4], formalHotspotCount: 2, hotspotArea: 1, hotspotPopulation: 2, poi: { school: 1, hospital: 1, park: 1, market: 1, square: 1, total: 5 } },
        selectedGrid: selectedGridWithAuxiliaryLabel,
        topGrids: [],
      },
      global: {
        stubs: {
          'el-icon': true,
          'el-tabs': { template: '<div><slot /></div>' },
          'el-tab-pane': { props: ['label'], template: '<section><strong>{{ label }}</strong><slot /></section>' },
          'el-empty': { template: '<div><slot /></div>' },
        },
      },
    })

    const actionCard = wrapper.find('.action-card')
    expect(actionCard.text()).toContain('现场风险核实')
    expect(actionCard.text()).toContain('现场核查')
    expect(actionCard.text()).toContain('结合网格位置核实风险事实。')
    expect(actionCard.find('small').exists()).toBe(false)
  })
})
