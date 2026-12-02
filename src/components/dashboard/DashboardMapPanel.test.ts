// @vitest-environment jsdom
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { DashboardMapVM, DashboardPoiCatalogVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import DashboardMapPanel from './DashboardMapPanel.vue'

const runtime = {
  applyMapTool: vi.fn(async () => undefined),
  capturePng: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
  locateGrid: vi.fn(async () => true),
}

const poi: DashboardPoiVM = {
  poiId: 'poi-1', name: '天河医院', poiType: 'hospital', longitude: 113, latitude: 23,
  districtId: 'district-440106', districtName: '天河区', gridId: 'R001_C001',
}

const catalog: DashboardPoiCatalogVM = {
  totalCount: 1,
  typeCounts: { school: 0, hospital: 1, market: 0 },
  districtTypeCounts: { guangzhou: { school: 0, hospital: 0, market: 0 }, 'district-440106': { school: 0, hospital: 1, market: 0 } },
  pois: [poi],
}

const map: DashboardMapVM = {
  grids: [
    { gridId: 'R001_C001', districtId: 'district-440106', districtName: '天河区', riskValue: 3.2, riskLevel: 4, formalHotspot: false, gistarClass: 'not_significant', candidatePriority: 'high_priority_inspection' },
    { gridId: 'R001_C002', districtId: 'district-440106', districtName: '天河区', riskValue: 2.2, riskLevel: 3, formalHotspot: true, gistarClass: 'hotspot_95', candidatePriority: 'priority_inspection' },
  ],
  geometry: {
    type: 'FeatureCollection',
    features: [
      { id: 'R001_C001', geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] } },
      { id: 'R001_C002', geometry: { type: 'Polygon', coordinates: [[[113.02, 23], [113.03, 23], [113.03, 23.01], [113.02, 23.01], [113.02, 23]]] } },
    ],
  },
  selectedGridId: 'R001_C001',
  defaultSelectedGridId: 'R001_C001',
}

const RuntimeStub = defineComponent({
  props: ['mode'],
  emits: ['select-grid'],
  setup(_props, { emit, expose }) {
    expose(runtime)
    return () => h('div', { 'data-dashboard-runtime': true, 'data-mode': _props.mode, style: 'min-height:455px;height:100%;width:100%' }, [
      h('button', { 'data-runtime-grid': true, onClick: () => emit('select-grid', 'R001_C002') }, 'grid'),
    ])
  },
})

const SearchStub = defineComponent({
  emits: ['select', 'clear', 'retry'],
  setup(_props, { emit }) {
    return () => h('div', { 'data-poi-search-stub': true }, [
      h('button', { 'data-poi-select': true, onClick: () => emit('select', poi) }, 'poi'),
      h('button', { 'data-poi-clear': true, onClick: () => emit('clear') }, 'clear'),
      h('button', { 'data-poi-retry': true, onClick: () => emit('retry') }, 'retry'),
    ])
  },
})

describe('DashboardMapPanel', () => {
  it('exposes a fixed risk-level title bar with title and POI search in order', () => {
    const wrapper = mount(DashboardMapPanel, {
      props: { map, selectedGridId: 'R001_C001', selectedPoi: poi, periodLabel: '2025 Q3', poiCatalog: catalog, poiStatus: 'ready', poiMessage: null, regionId: 'district-440106' },
      global: {
        stubs: {
          BaseMap: { props: ['minHeight'], template: '<div :data-min-height="minHeight"><header data-dashboard-map-header-actions><slot name="header-actions"/></header><main data-dashboard-map-body><slot/></main><slot name="legend"/><slot name="toolbar"/></div>' },
          MapGisDashboardRuntime: RuntimeStub,
          DashboardPoiSearch: SearchStub,
          MapLegend: { props: ['legend'], template: '<div data-legend>{{ legend.title }}<slot/></div>' },
          MapToolbar: { emits: ['action'], template: '<button data-toolbar @click="$emit(\'action\', \'zoom-in\')">tool</button>' },
        },
      },
    })

    const headerActions = wrapper.get('.dashboard-map-panel__header-actions')
    expect(wrapper.get('[data-min-height]').attributes('data-min-height')).toBe('560px')
    expect(headerActions.attributes('data-dashboard-map-header-layout')).toBe('two-columns')
    expect(headerActions.classes()).toContain('dashboard-map-panel__header-actions--two-columns')
    const titleColumn = headerActions.get('[data-dashboard-map-title-column]')
    const searchColumn = headerActions.get('[data-dashboard-map-search-column]')
    expect(titleColumn.text()).toContain('城市蚊媒风险网格')
    expect(titleColumn.text()).not.toContain('正式风险与 Gi* 正式热点')
    expect(titleColumn.find('.card-subtitle').exists()).toBe(false)
    expect(searchColumn.find('[data-poi-search-stub]').exists()).toBe(true)
    expect(headerActions.findAll('[data-mode]')).toHaveLength(0)
    expect(wrapper.find('[aria-label="地图展示模式"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('风险等级')
    expect(titleColumn.element.compareDocumentPosition(searchColumn.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('uses one dashboard runtime fixed to risk-level, forwards toolbar/grid/POI actions, and delegates screenshot', async () => {
    const wrapper = mount(DashboardMapPanel, {
      props: { map, selectedGridId: 'R001_C001', selectedPoi: poi, periodLabel: '2025 Q3', poiCatalog: catalog, poiStatus: 'ready', poiMessage: null, regionId: 'district-440106' },
      global: {
        stubs: {
          BaseMap: { props: ['minHeight'], template: '<div :data-min-height="minHeight"><header data-dashboard-map-header-actions><slot name="header-actions"/></header><main data-dashboard-map-body><slot/></main><slot name="legend"/><slot name="toolbar"/></div>' },
          MapGisDashboardRuntime: RuntimeStub,
          DashboardPoiSearch: SearchStub,
          MapLegend: { props: ['legend'], template: '<div data-legend>{{ legend.title }}<slot/></div>' },
          MapToolbar: { emits: ['action'], template: '<button data-toolbar @click="$emit(\'action\', \'zoom-in\')">tool</button>' },
        },
      },
    })

    const headerActions = wrapper.get('.dashboard-map-panel__header-actions')
    const headerHtml = headerActions.html()
    expect(headerActions.find('[data-poi-search-stub]').exists()).toBe(true)
    expect(wrapper.get('[data-dashboard-map-body]').find('[data-poi-search-stub]').exists()).toBe(false)
    expect(wrapper.text()).toContain('风险等级')
    expect(headerHtml).not.toContain('data-mode')
    expect(wrapper.find('.dashboard-map-panel__search-column').exists()).toBe(true)

    expect(wrapper.find('[data-dashboard-runtime]').attributes('data-mode')).toBe('risk-level')

    await wrapper.get('[data-toolbar]').trigger('click')
    expect(runtime.applyMapTool).toHaveBeenCalledWith('zoom-in')
    await wrapper.get('[data-runtime-grid]').trigger('click')
    expect(wrapper.emitted('select-grid')?.[0]).toEqual(['R001_C002'])
    expect(wrapper.emitted('clear-poi')?.[0]).toEqual([])
    await wrapper.get('[data-poi-select]').trigger('click')
    expect(wrapper.emitted('select-poi')?.[0]).toEqual([poi])
    await wrapper.get('[data-poi-clear]').trigger('click')
    expect(wrapper.emitted('clear-poi')?.[1]).toEqual([])
    await wrapper.get('[data-poi-retry]').trigger('click')
    expect(wrapper.emitted('retry-poi')?.[0]).toEqual([])
    await (wrapper.vm as unknown as { capturePng: () => Promise<Blob> }).capturePng()
    expect(runtime.capturePng).toHaveBeenCalledOnce()
    expect(wrapper.find('[class*="GeoJsonGridRenderer"]').exists()).toBe(false)
  })
})
