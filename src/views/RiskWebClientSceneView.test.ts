// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createReadyResult } from '@/adapters/dataAdapter'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { RiskScenePageVM } from '@/types/viewModels/riskScene'

const { loadRiskScene, runtimeStub, layerPanelStub } = vi.hoisted(() => ({
  loadRiskScene: vi.fn<(query: unknown) => Promise<unknown>>(),
  runtimeStub: {
    props: [
      'gridCollection',
      'districtBoundaries',
      'selectedGridId',
      'riskMode',
      'districtVisible',
      'retryToken',
    ],
    emits: ['select-grid', 'runtime-error', 'runtime-ready', 'switching-change', 'preparation-change'],
    template: '<div><button data-scene-grid-runtime @click="$emit(\'select-grid\', \'R001_C001\')">{{ gridCollection.features.length }}|{{ districtBoundaries.features.length }}|{{ riskMode }}|{{ districtVisible }}|{{ retryToken }}</button><button data-scene-preparation @click="$emit(\'preparation-change\', \'preparing\')">prepare</button><button data-scene-preparation-slow @click="$emit(\'preparation-change\', \'ready\', 20001)">slow</button><button data-scene-runtime-error @click="$emit(\'runtime-error\', { kind: \'initialization\', message: \'GPU unavailable\' })">error</button></div>',
  },
  layerPanelStub: {
    props: ['groups'],
    emits: ['toggle-layer'],
    template: '<button data-scene-layer-toggle @click="$emit(\'toggle-layer\', { layerId: \'risk:districts\', visible: false })">{{ groups[0]?.layers.length }}|{{ groups[0]?.layers.map((layer) => layer.id + \':\' + layer.visible + \':\' + layer.disabled).join(\',\') }}</button>',
  },
}))

vi.mock('@/adapters', () => ({ dataAdapter: { loadRiskScene } }))
vi.mock('@/components/risk-scene/MapGisWebClientSceneRuntime.vue', () => ({ default: runtimeStub }))

import RiskWebClientSceneView from './RiskWebClientSceneView.vue'

function page(): RiskScenePageVM {
  return {
    semantics: {
      periodType: 'historical_reconstruction',
      periodLabel: '历史风险重建',
      sourceNote: '现有正式风险场景数据',
    },
    regionOptions: [],
    gridGeometry: {
      type: 'FeatureCollection',
      features: [{
        id: 'R001_C001',
        geometry: {
          type: 'Polygon',
          coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]],
        },
      }],
    },
    grids: [{
      gridId: 'R001_C001',
      row: 1,
      column: 1,
      longitude: 113.005,
      latitude: 23.005,
      districtId: 'district-440115',
      districtName: '南沙区',
      riskValue: 3.2,
      riskLevel: 4,
      gistarClass: 'not_significant',
      formalHotspot: false,
      lisaCluster: 'NS',
      candidatePriority: {
        key: 'high_priority_inspection',
        label: '高优先级核查',
        officialDisposition: false,
      },
    }],
    hotspotSummary: { formalHotspotCount: 0, h99Count: 0, h95Count: 0, formalHotspotExposedPopulation: 0 },
    selectedGrid: null,
    pois: [],
    districtBoundaries: { type: 'FeatureCollection', features: [] },
  }
}

function mountView() {
  return mount(RiskWebClientSceneView, {
    global: {
      plugins: [createPinia()],
      stubs: {
        LayerPanel: layerPanelStub,
        RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
      },
    },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  loadRiskScene.mockReset()
  loadRiskScene.mockResolvedValue(createReadyResult(page(), 'processed'))
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 0
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('RiskWebClientSceneView formal MapGIS page', () => {
  it('presents a concise risk-value workspace without redundant supporting copy', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.get('.scene-header h1').text()).toBe('三维风险可视化')
    expect(wrapper.find('.scene-header__description').exists()).toBe(false)
    expect(wrapper.find('.scene-notice').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('现有正式风险场景数据')
    expect(wrapper.get('.scene-header').text()).not.toContain('候选')
    expect(wrapper.get('.scene-header').text()).not.toContain('SceneView')
    expect(wrapper.find('.eyebrow').exists()).toBe(false)
  })

  it('centers inline region and quarter controls above the map column', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.scene-header .scene-filters').exists()).toBe(false)
    const toolbar = wrapper.get('.scene-toolbar-row .scene-toolbar')
    const filters = toolbar.get('.scene-filters')
    const labels = filters.findAll('label')

    expect(toolbar.find('.scene-navigation').exists()).toBe(false)
    expect(toolbar.classes()).toContain('scene-toolbar--map-column')
    expect(labels).toHaveLength(2)
    expect(labels[0]?.element.children[0]?.textContent).toBe('行政区域')
    expect(labels[0]?.element.children[1]?.tagName).toBe('SELECT')
    expect(labels[1]?.element.children[0]?.textContent).toBe('季度')
    expect(labels[1]?.element.children[1]?.tagName).toBe('SELECT')
  })

  it('keeps the filter toolbar inside the map column instead of centering it against the page', async () => {
    const wrapper = mountView()
    await flushPromises()

    const mapColumn = wrapper.get('[data-scene-map-column]')
    const toolbarRow = mapColumn.get('.scene-toolbar-row')

    expect(toolbarRow.element.parentElement).toBe(mapColumn.element)
    expect(toolbarRow.classes()).toContain('scene-toolbar-row--map-column')
    expect(mapColumn.find('.scene-map-shell').exists()).toBe(true)
    expect(mapColumn.element.nextElementSibling?.classList.contains('scene-detail')).toBe(true)
  })

  it('uses the formal collection, defaults to columns, and disables districts in columns mode', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(loadRiskScene).toHaveBeenCalledWith({ year: 2025, quarter: 3, regionId: 'guangzhou', gridId: undefined })
    expect(wrapper.get('[data-scene-grid-runtime]').text()).toBe('1|0|columns|true|0')
    expect(wrapper.get('[data-scene-risk-mode-toggle]').text()).toBe('切换到二维风险网格')
    expect(wrapper.get('[data-scene-layer-toggle]').text()).toBe('1|risk:districts:false:true')
    expect(wrapper.get('[data-scene-layer-toggle]').text()).not.toContain('risk:grid')
    expect(wrapper.get('[data-scene-layer-toggle]').text()).not.toContain('risk:columns')
    expect(wrapper.findAll('[data-scene-grid-runtime]')).toHaveLength(1)
  })

  it('uses one mode button, writes one authoritative visibility key, and ignores rapid clicks', async () => {
    const wrapper = mountView()
    await flushPromises()
    const store = useSpatialContextStore()
    const setLayerVisibility = vi.spyOn(store, 'setLayerVisibility')
    const button = wrapper.get('[data-scene-risk-mode-toggle]')

    const firstClick = button.trigger('click')
    await firstClick
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.text()).toBe('正在切换…')
    const secondClick = button.trigger('click')
    await secondClick
    await flushPromises()

    expect(setLayerVisibility).toHaveBeenCalledTimes(1)
    expect(setLayerVisibility).toHaveBeenCalledWith('risk:columns', false)
    expect(store.layerVisibility['risk:columns']).toBe(false)
    expect(wrapper.get('[data-scene-grid-runtime]').text()).toContain('|grid|true|0')
    expect(wrapper.get('[data-scene-risk-mode-toggle]').text()).toBe('切换到三维风险柱体')
    expect(wrapper.get('[data-scene-layer-toggle]').text()).toBe('1|risk:districts:true:false')

    await wrapper.get('[data-scene-grid-runtime]').trigger('click')
    expect(store.selectedGridId).toBe('R001_C001')
    expect(wrapper.text()).toContain('R001_C001')
    expect(wrapper.text()).toContain('南沙区')
  })

  it('disables the mode button while Runtime preparation is active', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-scene-preparation]').trigger('click')

    const button = wrapper.get('[data-scene-risk-mode-toggle]')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.text()).toBe('正在准备三维风险可视化…')
  })

  it('shows a performance warning when preparation exceeds twenty seconds', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-scene-preparation-slow]').trigger('click')

    expect(wrapper.get('[data-scene-preparation-warning]').text()).toContain('超过 20 秒')
  })

  it('shows a friendly Runtime failure, allows one user retry, and provides the二维 Risk route', async () => {
    const wrapper = mountView()
    await flushPromises()

    await wrapper.get('[data-scene-runtime-error]').trigger('click')
    expect(wrapper.get('[data-scene-runtime-error-state]').text()).toContain('GPU unavailable')
    expect(wrapper.get('[data-scene-runtime-error-state]').text()).not.toContain('Cesium')
    expect(wrapper.find('[data-scene-runtime-error-state] [data-scene-retry]').exists()).toBe(true)
    expect(wrapper.get('[data-scene-error-return]').attributes('data-to')).toContain('/risk')

    await wrapper.get('[data-scene-retry]').trigger('click')
    expect(wrapper.get('[data-scene-grid-runtime]').text()).toContain('|0')
  })

  it('keeps one Runtime host when the period changes', async () => {
    const wrapper = mountView()
    await flushPromises()
    const runtimeNode = wrapper.get('[data-scene-grid-runtime]').element
    useSpatialContextStore().setQuarterId('2026-Q2')
    await flushPromises()

    expect(loadRiskScene).toHaveBeenLastCalledWith({ year: 2026, quarter: 2, regionId: 'guangzhou', gridId: undefined })
    expect(wrapper.get('[data-scene-grid-runtime]').element).toBe(runtimeNode)
    expect(wrapper.findAll('[data-scene-grid-runtime]')).toHaveLength(1)
  })
})
