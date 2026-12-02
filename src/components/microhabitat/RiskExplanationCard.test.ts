// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { MicrohabitatGridVM } from '@/types/viewModels/microhabitat'

import RiskExplanationCard from './RiskExplanationCard.vue'

const grid: MicrohabitatGridVM = {
  id: 'R001_C001',
  district: '越秀区',
  localAttribution: [{
    featureName: 'temperature_squared',
    label: '温度²',
    group: 'climate',
    groupLabel: '气象与植被',
    shapValue: -0.42,
    strength: 0.42,
    direction: 'negative',
  }],
  profile: [],
  districtComparison: [],
  isOutOfTrainingDomain: true,
  environmentModelPrediction: 0.3,
  explanationText: '环境模型关联摘要。',
}

const detailedGrid: MicrohabitatGridVM = {
  ...grid,
  localAttribution: [
    { featureName: 'a', label: '因素A', group: 'climate', groupLabel: '气象与植被', shapValue: 0.42, strength: 0.42, direction: 'positive' },
    { featureName: 'b', label: '因素B', group: 'climate', groupLabel: '气象与植被', shapValue: 0.31, strength: 0.31, direction: 'positive' },
    { featureName: 'c', label: '因素C', group: 'population', groupLabel: '人口', shapValue: 0.25, strength: 0.25, direction: 'positive' },
    { featureName: 'd', label: '因素D', group: 'microhabitat', groupLabel: '街景微生境', shapValue: -0.18, strength: 0.18, direction: 'negative' },
    { featureName: 'e', label: '因素E', group: 'microhabitat', groupLabel: '街景微生境', shapValue: -0.12, strength: 0.12, direction: 'negative' },
  ],
  environmentModelPrediction: 0.37,
}

describe('RiskExplanationCard', () => {
  it('保留域外字段但不向用户展示训练范围提示', () => {
    const wrapper = mount(RiskExplanationCard, {
      props: { grid, quarter: 1 },
      global: {
        stubs: {
          'el-icon': { template: '<span><slot /></span>' },
          'el-empty': true,
        },
      },
    })

    expect(wrapper.text()).not.toContain('超出训练范围')
    expect(wrapper.text()).not.toContain('解释范围提示')
    expect(wrapper.text()).not.toContain('基于季度环境模型生成的确定性摘要')
    expect(wrapper.text()).toContain('业务归因结论')
  })

  it('以业务标签展示 Top 3 因素、模型输出、结论和可折叠适用范围', () => {
    const wrapper = mount(RiskExplanationCard, {
      props: { grid: detailedGrid, quarter: 2 },
      global: {
        stubs: {
          'el-icon': { template: '<span><slot /></span>' },
          'el-empty': true,
        },
      },
    })

    expect(wrapper.findAll('[data-factor-direction="positive"] [data-factor-row]')).toHaveLength(3)
    expect(wrapper.findAll('[data-factor-direction="negative"] [data-factor-row]')).toHaveLength(2)
    expect(wrapper.text()).toContain('模型输出')
    expect(wrapper.text()).toContain('因素贡献（SHAP）')
    expect(wrapper.text()).toContain('模型贡献尺度（log-link）')
    expect(wrapper.find('[data-business-conclusion]').exists()).toBe(true)
    expect(wrapper.find('details[data-model-applicability]').exists()).toBe(true)
    expect(wrapper.find('summary').text()).toBe('模型适用范围')
    expect(wrapper.text()).toContain('适用范围检查（OOD）')
  })
})
