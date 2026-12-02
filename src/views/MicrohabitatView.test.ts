// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReadyResult } from '@/adapters/dataAdapter'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { MicrohabitatPageVM } from '@/types/viewModels/microhabitat'

const { loadMicrohabitat } = vi.hoisted(() => ({
  loadMicrohabitat: vi.fn<(query: unknown) => Promise<unknown>>(),
}))

const { loadRiskScene } = vi.hoisted(() => ({
  loadRiskScene: vi.fn<(query: unknown) => Promise<unknown>>(),
}))

vi.mock('@/adapters', () => ({ dataAdapter: { loadMicrohabitat, loadRiskScene } }))

import MicrohabitatView from './MicrohabitatView.vue'

function page(): MicrohabitatPageVM {
  return {
    map: {
      grids: [{
        id: 'R087_C036', row: 87, column: 36, fillColor: '#2d8c7c', title: 'R087_C036',
        tooltip: [], riskLevel: 2,
      }],
      geometry: undefined,
      labels: [],
      layerGroups: [],
      legend: { mode: 'continuous', items: [] },
      status: { status: 'ready' },
      defaultSelectedGridId: 'R087_C036',
    },
    grids: [{
      id: 'R087_C036',
      district: '越秀区',
      localAttribution: [{
        featureName: 'water_accumulated', label: '积水', group: 'water', groupLabel: '水体',
        shapValue: 0.2, strength: 0.2, direction: 'positive',
      }],
      profile: [{ key: 'water_accumulated', label: '积水', value: 0.1, color: '#2d8c7c', unit: '%' }],
      districtComparison: [],
      isOutOfTrainingDomain: false,
      environmentModelPrediction: null,
      explanationText: '仅用于测试历史季度环境关联结果。',
    }],
    globalAttribution: [],
    hotspotComparison: [],
    hotspotComparisonPeriod: '2025 Q2',
    hotspotYears: [2022, 2023, 2024, 2025],
    attributionQuarter: 2,
    attributionContext: 'Q2 2022—2025跨年份汇总',
    methodBoundary: 'SHAP仅表示环境模型关联贡献。',
    generatedAt: '2026-08-14T00:00:00.000Z',
    disclaimer: '环境模型结果不代表因果关系。',
  }
}

function mountView() {
  return mount(MicrohabitatView, {
    global: {
      stubs: {
        'el-icon': true,
        'el-button': { template: '<button><slot /></button>' },
        'el-select': {
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template: '<div><button type="button" data-select-annual @click="$emit(\'update:modelValue\', \'annual\')">annual</button><slot /></div>',
        },
        'el-option': {
          props: ['label', 'value'],
          template: '<span class="option-stub" :data-option-value="value">{{ label }}</span>',
        },
        'el-empty': true,
        GlobalAttributionChart: { template: '<div class="global-attribution-stub">SHAP global</div>' },
        ShapLocalChart: { template: '<div class="local-attribution-stub">SHAP local</div>' },
        RiskExplanationCard: { template: '<div class="risk-explanation-stub">环境归因解释</div>' },
        MicrohabitatMapPanel: {
          props: ['districtBoundaries', 'mapMode'],
          template: '<div class="microhabitat-map-stub" :data-map-mode="mapMode">map {{ districtBoundaries?.features.length ?? 0 }}</div>',
        },
        MicrohabitatContributionPanel: {
          props: ['localItems', 'globalItems'],
          template: '<div class="microhabitat-contribution-stub" :data-local-count="localItems?.length ?? 0" :data-global-count="globalItems?.length ?? 0">环境贡献页签</div>',
        },
        MicrohabitatCompositionPanel: {
          props: ['profileItems', 'districtItems', 'hotspotItems'],
          template: '<div class="microhabitat-composition-stub" :data-profile-count="profileItems?.length ?? 0" :data-district-count="districtItems?.length ?? 0" :data-hotspot-count="hotspotItems?.length ?? 0"><div class="static-profile-stub">静态微生境</div></div>',
        },
        MicrohabitatCompositionChart: { template: '<div class="static-profile-stub">静态微生境</div>' },
        MicrohabitatComparison: { template: '<div class="static-comparison-stub">区县画像</div>' },
        StreetViewPanel: { template: '<div class="street-view-stub">街景背景</div>' },
        HotspotMicrohabitatComparison: { template: '<div class="hotspot-comparison-stub">历史热点比较</div>' },
      },
    },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  loadMicrohabitat.mockReset()
  loadRiskScene.mockReset()
  loadMicrohabitat.mockResolvedValue(createReadyResult(page(), 'processed'))
  loadRiskScene.mockResolvedValue(createReadyResult({
    semantics: { periodType: 'historical_reconstruction', periodLabel: '历史', sourceNote: '测试' },
    regionOptions: [],
    gridGeometry: { type: 'FeatureCollection', features: [] },
    grids: [],
    hotspotSummary: { formalHotspotCount: 0, h99Count: 0, h95Count: 0, formalHotspotExposedPopulation: 0 },
    selectedGrid: null,
    pois: [],
    districtBoundaries: {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.1, 23], [113.1, 23.1], [113, 23]]] },
        properties: { districtId: 'tianhe', districtName: '天河区' },
      }],
    },
  }, 'processed'))
})

describe('MicrohabitatView future outlook boundary', () => {
  it('2026风险展望只展示静态微生境背景，不渲染历史环境归因模块', async () => {
    useSpatialContextStore().setQuarterId('2026-Q2')
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).not.toContain('SHAP')
    expect(wrapper.text()).not.toContain('环境归因')
    expect(wrapper.find('.global-attribution-stub').exists()).toBe(false)
    expect(wrapper.find('.local-attribution-stub').exists()).toBe(false)
    expect(wrapper.find('.risk-explanation-stub').exists()).toBe(false)
    expect(wrapper.find('.hotspot-comparison-stub').exists()).toBe(false)
    expect(wrapper.find('.static-profile-stub').exists()).toBe(true)
  })

  it('历史环境归因地图使用正式区县边界数据', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(loadRiskScene).toHaveBeenCalled()
    expect(wrapper.find('.microhabitat-map-stub').text()).toContain('1')
  })

  it('季度选择框提供全年选项，并将全年选择绑定到全年地图口径', async () => {
    const wrapper = mountView()
    await flushPromises()

    const periodSelect = wrapper.find('[aria-label="选择环境归因季度或全年"]')
    expect(periodSelect.text()).toContain('全年')

    await periodSelect.find('[data-select-annual]').trigger('click')
    await flushPromises()

    expect(wrapper.find('.microhabitat-map-stub').attributes('data-map-mode')).toBe('annual')
  })

  it('保留域外字段但不在当前网格摘要中展示解释范围提示', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.selected-grid-strip').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('超出训练范围')
  })

  it('页面不渲染重复的说明性小字和实现备注', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).not.toContain('MICROHABITAT ATTRIBUTION')
    expect(wrapper.text()).not.toContain('解释 2022—2025 真实监测数据汇总形成的季度环境—风险关联')
    expect(wrapper.text()).not.toContain('不提供逐年 SHAP，也不提供 2026 SHAP')
    expect(wrapper.text()).not.toContain('解释边界')
    expect(wrapper.find('.micro-notice').exists()).toBe(false)
    expect(wrapper.find('.method-boundary').exists()).toBe(false)
  })

  it('以微生境解释为标题，首屏按 55/45 组织地图与网格解释并移除街景占位', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('h1').text()).toBe('微生境解释')
    expect(wrapper.find('.selected-grid-strip').exists()).toBe(false)

    const primary = wrapper.find('.primary-layout')
    expect(primary.attributes('data-layout')).toBe('55-45')
    expect(primary.element.children[0]?.classList.contains('microhabitat-map-stub')).toBe(true)
    expect(primary.element.children[1]?.classList.contains('risk-explanation-stub')).toBe(true)
    expect(wrapper.find('.microhabitat-contribution-stub').attributes('data-local-count')).toBe('1')
    expect(wrapper.find('.microhabitat-contribution-stub').attributes('data-global-count')).toBe('0')
    expect(wrapper.find('.microhabitat-composition-stub').attributes('data-profile-count')).toBe('1')
    expect(wrapper.find('.street-view-stub').exists()).toBe(false)
  })
})
