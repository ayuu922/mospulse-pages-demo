// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { GridDetailVM } from '@/types/viewModels/map'
import GridDetailPanel from './GridDetailPanel.vue'
import gridDetailSource from './GridDetailPanel.vue?raw'

const detail: GridDetailVM = {
  id: 'R001_C001',
  title: 'R001_C001',
  subtitle: '天河区 · 2025 Q3',
  badges: [],
  groups: [
    {
      id: 'identity',
      title: '网格与时间',
      items: [
        { id: 'grid-id', label: '网格编号', value: 'R001_C001' },
        { id: 'district', label: '所属区县', value: '天河区' },
        { id: 'year', label: '年份', value: '2025' },
        { id: 'quarter', label: '季度', value: 'Q3' },
      ],
    },
    {
      id: 'risk',
      title: '风险概况',
      items: [
        { id: 'rmax', label: 'Rmax', value: '3.42', emphasis: true },
        { id: 'risk-level', label: '风险等级', value: 'Ⅲ级' },
        { id: 'probability', label: '风险概率', value: '78.0', unit: '%' },
      ],
    },
    {
      id: 'climate',
      title: '季度气候特征',
      items: [
        { id: 'temperature', label: 'temperature', value: '28.4', unit: '°C' },
        { id: 'relative-humidity', label: 'relative_humidity', value: '76', unit: '%' },
        { id: 'fvc', label: 'fvc', value: '55', unit: '%' },
      ],
    },
    {
      id: 'static',
      title: '静态/快照特征',
      items: [
        { id: 'population-count', label: 'population_count', value: '1234', unit: 'person/grid' },
        { id: 'population-density', label: 'population_density_km2', value: '456' },
      ],
    },
    {
      id: 'streetview',
      title: '街景微生境',
      items: [{ id: 'water-natural', label: 'water_natural', value: '0.12', unit: '%' }],
    },
    {
      id: 'poi',
      title: '重点 POI',
      items: [{ id: 'poi-total', label: 'POI 合计', value: '8', unit: '个' }],
    },
  ],
}

describe('GridDetailPanel 产品化展示契约', () => {
  it('先展示六项网格主事实，再保留其余详情分组', () => {
    const wrapper = mount(GridDetailPanel, {
      props: { detail },
      global: {
        stubs: {
          'el-icon': { template: '<span><slot /></span>' },
          'el-empty': {
            props: ['description'],
            template: '<div data-el-empty>{{ description }}</div>',
          },
        },
      },
    })

    expect(wrapper.findAll('[data-primary-detail-fact]').map((node) => node.text())).toEqual([
      expect.stringContaining('网格编号'),
      expect.stringContaining('所属区县'),
      expect.stringContaining('年份'),
      expect.stringContaining('季度'),
      expect.stringContaining('风险等级'),
      expect.stringContaining('Rmax'),
    ])
    expect(wrapper.find('[data-secondary-detail-group="climate"]').exists()).toBe(true)
    expect(wrapper.find('[data-primary-detail-fact="rmax"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('平均气温')
    expect(wrapper.text()).toContain('平均相对湿度')
    expect(wrapper.text()).toContain('植被覆盖度')
    expect(wrapper.text()).toContain('网格人口（2023）')
    expect(wrapper.text()).toContain('人/网格')
    expect(wrapper.text()).not.toContain('temperature')
    expect(wrapper.text()).not.toContain('relative_humidity')
    expect(wrapper.text()).not.toContain('population_count')
    expect(wrapper.text()).not.toContain('天河区 · 2025 Q3')
    expect(wrapper.findAll('[data-secondary-detail-group]').map((node) => node.attributes('data-secondary-detail-group'))).toEqual([
      'risk',
      'climate',
      'static',
      'streetview',
      'poi',
    ])
  })

  it('没有选中网格时保留现有空状态', () => {
    expect(mount(GridDetailPanel, {
      props: { detail: null },
      global: {
        stubs: {
          'el-icon': { template: '<span><slot /></span>' },
          'el-empty': {
            props: ['description'],
            template: '<div data-el-empty>{{ description }}</div>',
          },
        },
      },
    }).text()).toContain('当前时间片没有可选网格')
  })

  it('六项主事实统一标签和值样式，Rmax 不再使用强强调字号', () => {
    const wrapper = mount(GridDetailPanel, {
      props: { detail },
      global: {
        stubs: {
          'el-icon': { template: '<span><slot /></span>' },
          'el-empty': { template: '<div />' },
        },
      },
    })
    const primaryFacts = wrapper.findAll('[data-primary-detail-fact]')
    expect(primaryFacts).toHaveLength(6)
    expect(primaryFacts.map((fact) => fact.find('dt').classes())).toEqual(
      Array.from({ length: 6 }, () => expect.arrayContaining(['grid-detail__primary-label'])),
    )
    expect(primaryFacts.map((fact) => fact.find('dd').classes())).toEqual(
      Array.from({ length: 6 }, () => expect.arrayContaining(['grid-detail__primary-value'])),
    )
    expect(wrapper.find('[data-primary-detail-fact="rmax"] dd').classes()).not.toContain('numeric--strong')

    const primaryTemplate = gridDetailSource.match(/<dl class="grid-detail__primary-facts">([\s\S]*?)<\/dl>/)?.[1] ?? ''
    expect(primaryTemplate).not.toContain('numeric--strong')
    expect(gridDetailSource).toContain('.grid-detail__primary-facts dt,')
    expect(gridDetailSource).toContain('.grid-detail__primary-value {')
    expect(gridDetailSource).toContain('line-height: 1.4;')
    expect(gridDetailSource).toContain('font-weight: 500;')
    expect(gridDetailSource).toContain('font-weight: 600;')
  })
})
