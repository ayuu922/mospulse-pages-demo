// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ForecastTopRegions from './ForecastTopRegions.vue'

describe('ForecastTopRegions 产品化展示契约', () => {
  it('只展示标题、排名、网格编号和核心 Rmax，不显示重复副标题或行级次要说明', () => {
    const wrapper = mount(ForecastTopRegions, {
      props: {
        title: '高风险监测网格 Top 5',
        subtitle: '按当前筛选范围网格观测 Rmax 排序',
        regions: [
          { rank: 1, name: 'R001_C001', averageRmax: 5.91, highRiskGrids: 3, metaLabel: '3 点' },
        ],
      },
    })

    expect(wrapper.text()).toContain('高风险监测网格 Top 5')
    expect(wrapper.text()).toContain('R001_C001')
    expect(wrapper.text()).toContain('5.91')
    expect(wrapper.text()).not.toContain('按当前筛选范围')
    expect(wrapper.find('small').exists()).toBe(false)
  })
})
