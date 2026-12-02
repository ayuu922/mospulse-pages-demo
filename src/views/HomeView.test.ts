// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { createEmptyResult, createReadyResult } from '@/adapters/dataAdapter'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { DashboardPageVM, DashboardPoiCatalogVM, DashboardPoiVM } from '@/types/viewModels/dashboard'

const { loadDashboard, loadDashboardPoiCatalog, locateGrid } = vi.hoisted(() => ({
  loadDashboard: vi.fn<(query: unknown) => Promise<unknown>>(),
  loadDashboardPoiCatalog: vi.fn<() => Promise<unknown>>(),
  locateGrid: vi.fn<(gridId: string) => Promise<boolean>>(),
}))
vi.mock('@/adapters', () => ({ dataAdapter: { loadDashboard, loadDashboardPoiCatalog } }))

import HomeView from './HomeView.vue'

function page(): DashboardPageVM {
  return {
    query: { year: 2025, quarter: 3, regionId: 'guangzhou' },
    regionLabel: '广州市',
    periodType: 'historical_reconstruction',
    periodLabel: '2025 Q3 历史风险重建',
    sourceNote: '正式processed数据',
    kpis: {
      highRiskGridCount: 2,
      persistentHotspotCount: 1,
      formalHotspotExposedPopulation: 2000,
      meanRiskScore: 1.25,
    },
    map: {
      grids: [
        { gridId: 'R001_C001', districtId: 'district-440104', districtName: '越秀区', riskValue: 2, riskLevel: 2, formalHotspot: true, gistarClass: 'hotspot_95', candidatePriority: 'priority_inspection' },
      ],
      geometry: { type: 'FeatureCollection', features: [] },
      selectedGridId: null,
      defaultSelectedGridId: 'R001_C001',
    },
    ranking: [
      { rank: 1, districtId: 'district-440115', districtName: '南沙区', formalHotspotCount: 8, hotspotExposedPopulation: 19277.893 },
      { rank: 2, districtId: 'district-440104', districtName: '越秀区', formalHotspotCount: 6, hotspotExposedPopulation: 14200 },
      { rank: 3, districtId: 'district-440106', districtName: '天河区', formalHotspotCount: 5, hotspotExposedPopulation: 11800 },
      { rank: 4, districtId: 'district-440105', districtName: '海珠区', formalHotspotCount: 4, hotspotExposedPopulation: 9600 },
      { rank: 5, districtId: 'district-440111', districtName: '白云区', formalHotspotCount: 3, hotspotExposedPopulation: 7400 },
    ],
    trend: [1, 2, 3, 4].map((quarter) => ({ quarter: quarter as 1 | 2 | 3 | 4, meanRiskScore: quarter, highRiskGridCount: quarter })),
    insight: {
      priorityGridCount: 1,
      highPriorityGridCount: 0,
      topCandidateGridId: 'R001_C001',
      topCandidatePriority: 'priority_inspection',
      topCandidatePriorityLabel: '优先核查',
      recommendedActionTitles: ['核实现场风险'],
      title: '候选核查网格',
      summary: '来自正式确定性决策事实。',
      evidence: '不调用DeepSeek。',
    },
  }
}

function mountHome() {
  const DashboardMapStub = defineComponent({
    props: { periodLabel: { type: String, default: '' } },
    emits: ['select-grid', 'select-poi', 'clear-poi', 'retry-poi'],
    setup(props, { emit, expose }) {
      expose({ locateGrid, capturePng: vi.fn(async () => new Blob(['png'], { type: 'image/png' })) })
      const poi: DashboardPoiVM = { poiId: 'poi-1', name: '医院', poiType: 'hospital', longitude: 113, latitude: 23, districtId: 'district-440104', districtName: '越秀区', gridId: 'R001_C001' }
      return () => h('div', [
        h('span', { class: 'map-period-stub' }, props.periodLabel),
        h('button', { class: 'map-stub', onClick: () => emit('select-grid', 'R001_C001') }),
        h('button', { class: 'poi-stub', onClick: () => emit('select-poi', poi) }),
        h('button', { class: 'clear-poi-stub', onClick: () => emit('clear-poi') }),
      ])
    },
  })
  return mount(HomeView, {
    global: {
      plugins: [createPinia()],
      stubs: {
        'el-icon': true,
        'el-button': { template: '<button><slot /></button>' },
        'el-select': { template: '<div><slot /></div>' },
        'el-option': true,
        'el-tooltip': { template: '<div><slot /></div>' },
        RouterLink: { props: ['to'], template: '<a class="router-link-stub" :data-to="JSON.stringify(to)"><slot /></a>' },
        MetricCard: {
          props: ['metric'],
          template: '<div class="metric-stub" :data-metric-id="metric.id">{{ metric.label }} {{ metric.value }} {{ metric.change }}</div>',
        },
        DashboardMapPanel: DashboardMapStub,
        DashboardPoiSummary: {
          props: ['poi', 'catalog'],
          template: '<div><div v-if="poi" class="poi-summary-stub">{{ poi.name }} {{ poi.poiType }} {{ poi.districtName }} {{ poi.gridId }} {{ poi.poiId }}</div><div v-if="catalog" class="poi-counts-stub" data-poi-counts>学校 {{ catalog.typeCounts.school.toLocaleString("zh-CN") }} 医院 {{ catalog.typeCounts.hospital.toLocaleString("zh-CN") }} 市场 {{ catalog.typeCounts.market.toLocaleString("zh-CN") }}</div></div>',
        },
        DashboardGridSummary: { props: ['grid', 'to'], template: '<div class="summary-stub">{{ grid?.gridId ?? \'none\' }}</div>' },
        RiskRankingCard: {
          props: ['regions'],
          template: '<div class="ranking-stub"><h2>热点暴露区县排行</h2><ol><li v-for="region in regions" :key="region.districtId">{{ region.districtName }}</li></ol></div>',
        },
        DashboardQuarterSummary: { props: ['points', 'currentQuarter'], template: '<div class="quarter-summary-stub">{{ points.length }} Q{{ currentQuarter }}</div>' },
        AiInsightCard: { props: ['insight'], template: '<div class="insight-stub">{{ insight.title }}</div>' },
      },
    },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  loadDashboard.mockReset()
  loadDashboardPoiCatalog.mockReset()
  locateGrid.mockReset()
  loadDashboard.mockResolvedValue(createReadyResult(page(), 'processed'))
  loadDashboardPoiCatalog.mockResolvedValue(createReadyResult(poiCatalog(), 'processed'))
  locateGrid.mockResolvedValue(true)
})

function poiCatalog(): DashboardPoiCatalogVM {
  const poi: DashboardPoiVM = { poiId: 'poi-1', name: '医院', poiType: 'hospital', longitude: 113, latitude: 23, districtId: 'district-440104', districtName: '越秀区', gridId: 'R001_C001' }
  return {
    totalCount: 11820,
    districtTypeCounts: {
      guangzhou: { school: 7983, hospital: 1807, market: 2030 },
      'district-440104': { school: 7983, hospital: 1807, market: 2030 },
    },
    typeCounts: { school: 7983, hospital: 1807, market: 2030 },
    pois: [poi],
  }
}

describe('HomeView M6.1', () => {
  it('separates the homepage overview from the full risk-analysis responsibility', async () => {
    const wrapper = mountHome()
    await flushPromises()

    const metricIds = wrapper.findAll('.metric-stub').map((node) => node.attributes('data-metric-id'))
    expect(metricIds).toEqual([
      'high-risk-grid-count',
      'persistent-hotspot-count',
      'hotspot-exposed-population',
      'high-priority-inspection-count',
    ])
    expect(wrapper.text()).toContain('高优先候选核查')
    expect(wrapper.text()).not.toContain('区域平均 Rmax')
    expect(wrapper.find('.quarter-summary-stub').exists()).toBe(false)
    expect(wrapper.find('.trend-stub').exists()).toBe(false)
    expect(wrapper.find('[data-home-overview-rail]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('查看热点分析')
    expect(wrapper.text()).not.toContain('查看风险分析')
  })

  it('keeps the homepage as one overview workspace without a second bottom row', async () => {
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.find('.dashboard-grid--bottom').exists()).toBe(false)
    expect(wrapper.find('.quarter-summary-stub').exists()).toBe(false)
    expect(wrapper.find('.insight-stub').exists()).toBe(false)
  })

  it('removes misleading POI directory counts while keeping the selected POI context', async () => {
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.find('[data-poi-counts]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('学校 7,983')
    expect(wrapper.text()).not.toContain('医院 1,807')
    expect(wrapper.text()).not.toContain('市场 2,030')

    await wrapper.get('.poi-stub').trigger('click')
    await flushPromises()
    const summary = wrapper.get('.poi-summary-stub')
    expect(summary.text()).toContain('医院')
    expect(summary.text()).toContain('hospital')
    expect(summary.text()).toContain('越秀区')
    expect(summary.text()).toContain('R001_C001')
  })

  it('omits the empty POI context section until a valid POI is selected', async () => {
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.find('[aria-label="场所与网格上下文"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="当前选中网格风险摘要"]').exists()).toBe(true)

    await wrapper.get('.poi-stub').trigger('click')
    await flushPromises()
    const poiSection = wrapper.get('[aria-label="场所与网格上下文"]')
    expect(poiSection.attributes('data-home-poi-context')).toBe('true')
    expect(poiSection.text()).toContain('医院')
    expect(poiSection.text()).toContain('hospital')
    expect(poiSection.text()).toContain('越秀区')
    expect(poiSection.text()).toContain('R001_C001')
  })

  it('limits the homepage hotspot-exposure ranking to the first three rows', async () => {
    const wrapper = mountHome()
    await flushPromises()

    expect(wrapper.get('.ranking-stub h2').text()).toBe('热点暴露区县排行')
    expect(wrapper.findAll('.ranking-stub li')).toHaveLength(3)
  })

  it('loads DashboardPageVM and keeps the map unselected until a real click or location result', async () => {
    const wrapper = mountHome()
    await flushPromises()
    const store = useSpatialContextStore()

    expect(loadDashboard).toHaveBeenCalledWith({
      year: 2025, quarter: 3, regionId: 'guangzhou', gridId: undefined,
    })
    expect(loadDashboardPoiCatalog).toHaveBeenCalledWith(undefined)
    expect(store.selectedGridId).toBeNull()
    expect(wrapper.findAll('.metric-stub')).toHaveLength(4)
    await wrapper.get('.map-stub').trigger('click')
    expect(store.selectedGridId).toBe('R001_C001')
    expect(wrapper.find('.summary-stub').text()).toContain('R001_C001')
  })

  it('reloads when year/quarter or district changes without using useAppStore state', async () => {
    mountHome()
    await flushPromises()
    const store = useSpatialContextStore()

    store.setQuarterId('2026-Q2')
    await flushPromises()
    expect(loadDashboard).toHaveBeenLastCalledWith({
      year: 2026, quarter: 2, regionId: 'guangzhou', gridId: undefined,
    })

    store.setRegionId('district-440104')
    await flushPromises()
    expect(loadDashboard).toHaveBeenLastCalledWith({
      year: 2026, quarter: 2, regionId: 'district-440104', gridId: undefined,
    })
  })

  it('shows loading, empty and error states instead of formal-looking mock values', async () => {
    loadDashboard.mockImplementationOnce(() => new Promise(() => undefined))
    const loadingWrapper = mountHome()
    await nextTick()
    expect(loadingWrapper.text()).toContain('正在汇总当前时间片')
    loadingWrapper.unmount()

    loadDashboard.mockResolvedValueOnce(createEmptyResult('processed', '当前无数据'))
    const emptyWrapper = mountHome()
    await flushPromises()
    expect(emptyWrapper.text()).toContain('当前无数据')
    emptyWrapper.unmount()

    loadDashboard.mockRejectedValueOnce(new Error('加载失败'))
    const errorWrapper = mountHome()
    await flushPromises()
    expect(errorWrapper.text()).toContain('加载失败')
  })

  it('keeps Dashboard ready when the independent POI catalog fails and exposes a retry', async () => {
    loadDashboardPoiCatalog.mockRejectedValueOnce(new Error('POI offline'))
    const wrapper = mountHome()
    await flushPromises()
    expect(wrapper.find('.metric-stub').exists()).toBe(true)
    expect(wrapper.text()).toContain('POI offline')
    expect(wrapper.text()).toContain('重试场所目录')
  })

  it('selects a valid POI atomically, keeps grid-only URL state, and locates through the Panel ref once', async () => {
    const wrapper = mountHome()
    await flushPromises()
    const store = useSpatialContextStore()
    await wrapper.get('.poi-stub').trigger('click')
    await flushPromises()
    expect(store.selectedGridId).toBe('R001_C001')
    expect(locateGrid).toHaveBeenCalledTimes(1)
    expect(locateGrid).toHaveBeenCalledWith('R001_C001')
    expect(wrapper.find('.poi-summary-stub').text()).toContain('poi-1')
  })

  it('keeps a rejected locate visible instead of fabricating success', async () => {
    locateGrid.mockRejectedValueOnce(new Error('定位失败'))
    const wrapper = mountHome()
    await flushPromises()
    await wrapper.get('.poi-stub').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('定位失败')
  })

})
