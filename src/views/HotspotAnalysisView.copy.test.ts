// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReadyResult } from '@/adapters/dataAdapter'
import type { HotspotPageVM } from '@/types/viewModels/hotspot'
import type { MapViewModel } from '@/types/viewModels/map'
import type { RiskScenePageVM } from '@/types/viewModels/riskScene'

const loaders = vi.hoisted(() => ({
  loadHotspotAnalysis: vi.fn(),
  loadRiskScene: vi.fn(),
}))

vi.mock('@/adapters', () => ({ dataAdapter: loaders }))

import HotspotAnalysisView from './HotspotAnalysisView.vue'

const map: MapViewModel = {
  grids: [],
  geometry: { type: 'FeatureCollection', features: [] },
  labels: [],
  layerGroups: [],
  legend: { mode: 'discrete', items: [] },
  status: { status: 'ready', title: '就绪' },
  defaultSelectedGridId: null,
}

const page: HotspotPageVM = {
  map,
  detailById: {},
  grids: [],
  metrics: [
    { id: 'significant-hotspots', label: '显著热点网格数', value: '12', unit: '格', description: '正式口径：H95 + H99', tone: 'danger', icon: 'hotspot' },
    { id: 'significant-coldspots', label: '显著冷点网格数', value: '8', unit: '格', description: '正式口径：C95 + C99', tone: 'primary', icon: 'persistent' },
    { id: 'hotspot-area', label: '热点面积', value: '42.5', unit: 'km²', description: '显著热点网格实际面积汇总', tone: 'warning', icon: 'population' },
    { id: 'hotspot-population', label: '热点暴露人口', value: '18.3', unit: '万人', description: '显著热点范围人口快照', tone: 'info', icon: 'poi' },
  ],
  legend: [],
  distribution: [],
  trend: [],
  exposure: [],
  topTen: [],
  topRegions: [1, 2, 3, 4, 5].map((rank) => ({
    regionId: `district-${rank}`,
    district: `第${rank}区`,
    hotspotGridCount: rank * 2,
    hotspotPopulation: rank * 10000,
    poiTotal: rank * 3,
    hotspotAreaKm2: rank * 1.5,
  })),
  generatedAt: '2026-09-09T00:00:00.000Z',
  disclaimer: '正式热点统计',
}

const scenePage = { districtBoundaries: { type: 'FeatureCollection', features: [] } } as unknown as RiskScenePageVM

function mountView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mount(HotspotAnalysisView, {
    global: {
      plugins: [pinia],
      stubs: {
        'el-select': { template: '<div><slot /></div>' },
        'el-option': true,
        'el-button': { template: '<button><slot /></button>' },
        'el-icon': true,
        HotspotMapPanel: { template: '<div class="hotspot-map-panel" data-hotspot-map-stub />' },
        HotspotGridDetail: { template: '<aside class="hotspot-grid-detail" />' },
        HotspotDistributionChart: true,
        HotspotTrendChart: true,
        ExposureStatisticsChart: true,
      },
    },
  })
}

beforeEach(() => {
  loaders.loadHotspotAnalysis.mockReset()
  loaders.loadRiskScene.mockReset()
  loaders.loadHotspotAnalysis.mockResolvedValue(createReadyResult(page, 'processed'))
  loaders.loadRiskScene.mockResolvedValue(createReadyResult(scenePage, 'processed'))
})

describe('HotspotAnalysisView copy contract', () => {
  it('保留页面主标题与筛选工作区，删除英文眉题、说明句和整条分析提示', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('风险热点分析中心')
    expect(wrapper.find('.page-header__title p').exists()).toBe(false)
    expect(wrapper.find('.page-header__title span').exists()).toBe(false)
    expect(wrapper.find('.analysis-notice').exists()).toBe(false)
    expect(wrapper.find('.scene-entry-button').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('进入三维风险场景')
    expect(wrapper.find('[data-hotspot-map-stub]').exists()).toBe(true)
  })

  it('主工作区按地图、摘要栏、网格详情顺序渲染，排行紧接指标且只显示三条', async () => {
    const wrapper = mountView()
    await flushPromises()

    const workspace = wrapper.get('.hotspot-workspace')
    expect(Array.from(workspace.element.children).map(child => child.className)).toEqual([
      'hotspot-map-panel',
      'hotspot-summary',
      'hotspot-grid-detail',
    ])
    const summary = workspace.get('.hotspot-summary')
    const summaryModules = summary.findAll('[data-hotspot-summary-module]')
    expect(summaryModules).toHaveLength(2)
    const overview = summary.get('[data-hotspot-summary-module="overview"]')
    const topRegions = summary.get('[data-hotspot-summary-module="top-regions"]')
    expect(overview.classes()).toContain('surface-card')
    expect(overview.get('h2').text()).toBe('热点概览')
    expect(overview.get('.hotspot-metrics').findAll('.hotspot-metric')).toHaveLength(4)
    expect(overview.get('.hotspot-metrics').text()).toContain('显著热点网格数')
    expect(overview.get('.hotspot-metrics').text()).toContain('热点暴露人口')
    expect(topRegions.classes()).toContain('surface-card')
    expect(topRegions.get('h2').text()).toBe('区县热点暴露 Top 3')
    expect(topRegions.findAll('.ranking-item')).toHaveLength(3)
    expect(summary.find('.hotspot-summary > .hotspot-metrics').exists()).toBe(false)
    expect(wrapper.find('.hotspot-analysis-page > .top-ten-section').exists()).toBe(false)
  })

  it('页面尚未就绪时保留三栏容器，避免详情自动落入指标列', async () => {
    loaders.loadHotspotAnalysis.mockReturnValue(new Promise(() => {}))
    const wrapper = mountView()
    await nextTick()

    const workspace = wrapper.get('.hotspot-workspace')
    expect(Array.from(workspace.element.children).map(child => child.className)).toEqual([
      'hotspot-map-panel',
      'hotspot-summary',
      'hotspot-grid-detail',
    ])
    expect(workspace.get('.hotspot-summary').get('.hotspot-metrics').findAll('.hotspot-metric')).toHaveLength(0)
    expect(workspace.get('.hotspot-summary').find('.top-regions').exists()).toBe(true)
  })
})
