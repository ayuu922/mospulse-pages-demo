// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMapScaleReadout, type MapScaleReadout } from '@/map/mapGisWebClientScale'
import type { MapViewModel } from '@/types/viewModels/map'
import type { RiskScenePageVM } from '@/types/viewModels/riskScene'
import ForecastMapPanel from './ForecastMapPanel.vue'

const resetView = vi.fn<() => void>()
let emitScale: ((readout: MapScaleReadout | null) => void) | undefined
const forecastMapPanelSource = readFileSync(
  join(process.cwd(), 'src/components/risk-forecast/ForecastMapPanel.vue'),
  'utf8',
)

const RuntimeStub = defineComponent({
  name: 'MapGisWebClientRiskRuntime',
  props: ['resetExtent', 'ariaLabel', 'districtBoundaries', 'districtVisible', 'gridCollection', 'gridVisible', 'hotspotCollection', 'hotspotVisible', 'poiCollection', 'poiVisible', 'selectedGridId'],
  setup(_, { emit, expose }) {
    emitScale = (readout) => emit('scale-change', readout)
    expose({ resetView })
    return () => null
  },
})

const map: MapViewModel = {
  grids: [{
    id: 'R001_C001', row: 1, column: 1, fillColor: '#63b8a5', riskLevel: 1,
    title: '测试网格', value: { label: 'Rmax', value: '1.250' }, tooltip: [],
  }],
  geometry: {
    type: 'FeatureCollection',
    features: [{
      id: 'R001_C001',
      geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] },
    }],
  },
  labels: [],
  layerGroups: [],
  legend: { mode: 'discrete', items: [] },
  status: { status: 'ready' },
  defaultSelectedGridId: 'R001_C001',
}

const districtBoundaries: RiskScenePageVM['districtBoundaries'] = {
  type: 'FeatureCollection',
  features: [],
}

const gisContext: RiskScenePageVM = {
  semantics: { periodType: 'historical_reconstruction', periodLabel: '历史风险重建', sourceNote: '测试' },
  regionOptions: [],
  gridGeometry: { type: 'FeatureCollection', features: [] },
  grids: [{
    gridId: 'R001_C001', row: 1, column: 1, longitude: 113, latitude: 23,
    districtId: 'district-440100', districtName: '测试区县', riskValue: 1.25, riskLevel: 1,
    gistarClass: 'hotspot_95', formalHotspot: true, lisaCluster: 'NS',
    candidatePriority: { key: 'high_priority_inspection', label: '高优先级核查', officialDisposition: false },
  }],
  hotspotSummary: { formalHotspotCount: 0, h99Count: 0, h95Count: 0, formalHotspotExposedPopulation: 0 },
  selectedGrid: null,
  pois: [
    { poiId: 'school:1', poiType: 'school', name: '学校', longitude: 113.005, latitude: 23.005, districtId: 'district-440100', gridId: 'R001_C001' },
    { poiId: 'hospital:1', poiType: 'hospital', name: '医院', longitude: 113.006, latitude: 23.006, districtId: 'district-440100', gridId: 'R001_C001' },
    { poiId: 'market:1', poiType: 'market', name: '市场', longitude: 113.007, latitude: 23.007, districtId: 'district-440100', gridId: 'R001_C001' },
  ],
  districtBoundaries,
}

function mountPanel() {
  return mount(ForecastMapPanel, {
    props: {
      map,
      dataMode: 'monitoring',
      selectedGridId: 'R001_C001',
      layerVisibility: {
        'risk:grid': true,
        'risk:hotspots': false,
        'risk:districts': true,
        'risk:pois': false,
      },
      gisContext,
    },
    global: {
      stubs: {
        BaseMap: {
          props: {
            title: String,
            minHeight: String,
            status: Object,
            showReadyStatus: { type: Boolean, default: true },
          },
          template: '<section data-base-map :data-title="title" :data-min-height="minHeight" :data-show-ready-status="showReadyStatus ? \'true\' : \'false\'"><header v-if="title || $slots[\'header-actions\']" data-base-map-header><slot name="header-actions" /></header><slot /><slot name="legend" /><slot name="toolbar" /><slot name="layers" /><slot name="overlay" /></section>',
        },
        MapGisWebClientRiskRuntime: RuntimeStub,
        MapStatus: true,
        MapLegend: true,
        LayerPanel: true,
        GeoJsonGridRenderer: true,
        MockGridRenderer: true,
        'el-tooltip': { template: '<span><slot /></span>' },
        'el-icon': { template: '<span><slot /></span>' },
      },
    },
  })
}

describe('ForecastMapPanel M8.3', () => {
  it('地图固定风险等级且不渲染重复标题或模式切换', () => {
    const wrapper = mountPanel()
    const baseMap = wrapper.get('[data-base-map]')

    expect(baseMap.attributes('data-title')).toBeUndefined()
    expect(wrapper.find('[data-base-map-header]').exists()).toBe(false)
    expect(baseMap.attributes('data-min-height')).toBe('560px')
    expect(baseMap.attributes('data-show-ready-status')).toBe('false')
    expect(baseMap.attributes('data-subtitle')).toBeUndefined()
    expect(baseMap.attributes('subtitle')).toBeUndefined()
    expect(wrapper.find('.display-mode-switch').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Rmax 数值')
    expect(forecastMapPanelSource).not.toContain('contextLabel')
    expect(forecastMapPanelSource).not.toContain('mapSubtitle')
    expect(forecastMapPanelSource).not.toContain('statusTitles')
    expect(forecastMapPanelSource).not.toContain("'update:displayMode'")
    expect(forecastMapPanelSource).not.toContain('displayMode: RiskDisplayModeVM')
  })

  it('只把业务几何范围和区县边界交给同一个WebClient Runtime', async () => {
    const wrapper = mountPanel()
    expect(wrapper.get('[data-base-map]').attributes('data-title')).toBeUndefined()
    expect(wrapper.get('[data-base-map]').attributes('data-min-height')).toBe('560px')
    expect(wrapper.find('[data-map-central-mode-notice]').exists()).toBe(false)
    const runtimeBefore = wrapper.findComponent(RuntimeStub)
    expect(runtimeBefore.props('resetExtent')).toEqual({
      xmin: 113,
      ymin: 23,
      xmax: 113.01,
      ymax: 23.01,
    })
    expect(runtimeBefore.props('selectedGridId')).toBe('R001_C001')
    expect(runtimeBefore.props()).not.toHaveProperty('layerVisibility')
    expect(runtimeBefore.props('districtBoundaries')).toEqual(districtBoundaries)
    expect(runtimeBefore.props('districtVisible')).toBe(true)
    expect(runtimeBefore.props('gridVisible')).toBe(true)
    expect(runtimeBefore.props('hotspotVisible')).toBe(false)
    expect(runtimeBefore.props('poiVisible')).toBe(false)
    expect(runtimeBefore.props('gridCollection')).toMatchObject({
      type: 'FeatureCollection',
      features: [{ id: 'R001_C001', properties: { riskLevel: 1, gistarClass: 'hotspot_95', formalHotspot: true } }],
    })
    expect(runtimeBefore.props('hotspotCollection')).toMatchObject({
      type: 'FeatureCollection',
      features: [{ id: 'R001_C001', properties: { gistarClass: 'hotspot_95' } }],
    })
    expect(runtimeBefore.props('poiCollection')).toMatchObject({
      type: 'FeatureCollection',
      features: [
        { id: 'school:1', geometry: { type: 'Point', coordinates: [113.005, 23.005] }, properties: { poiType: 'school', districtId: 'district-440100', gridId: 'R001_C001' } },
        { id: 'hospital:1', properties: { poiType: 'hospital' } },
        { id: 'market:1', properties: { poiType: 'market' } },
      ],
    })

    await wrapper.setProps({
      map: {
        ...map,
        geometry: {
          type: 'FeatureCollection',
          features: [{
            id: 'R002_C002',
            geometry: { type: 'Polygon', coordinates: [[[113.2, 23.2], [113.3, 23.2], [113.3, 23.3], [113.2, 23.3], [113.2, 23.2]]] },
          }],
        },
      },
      layerVisibility: {
        'risk:grid': true,
        'risk:hotspots': false,
        'risk:districts': false,
        'risk:pois': false,
      },
    })
    await nextTick()

    const runtimeAfter = wrapper.findComponent(RuntimeStub)
    expect(runtimeAfter.element).toBe(runtimeBefore.element)
    expect(runtimeAfter.props('resetExtent')).toEqual({
      xmin: 113.2,
      ymin: 23.2,
      xmax: 113.3,
      ymax: 23.3,
    })
    expect(runtimeAfter.props('districtVisible')).toBe(false)
    expect(wrapper.emitted('select-grid')).toBeUndefined()
  })

  it('只渲染 runtime 传入的真实比例尺，无有效读数时隐藏', async () => {
    const wrapper = mountPanel()
    const readout = createMapScaleReadout([113, 23], [113.1, 23], 100)
    expect(readout).not.toBeNull()

    emitScale?.(readout)
    await nextTick()

    expect(wrapper.find('.map-scale').exists()).toBe(true)
    expect(wrapper.find('.map-scale small').text()).toBe(readout?.label)
    expect(wrapper.find('.map-scale').attributes('style')).toContain(
      `--map-scale-width: ${readout?.widthPx}px`,
    )
    expect(wrapper.text()).not.toContain('0　5　10 km')

    emitScale?.(null)
    await nextTick()
    expect(wrapper.find('.map-scale').exists()).toBe(false)
  })

  it('骨架阶段工具栏只把复位动作交给同一Runtime相机', async () => {
    resetView.mockClear()
    const wrapper = mountPanel()

    await wrapper.get('button[aria-label="复位"]').trigger('click')

    expect(resetView).toHaveBeenCalledOnce()
    expect(wrapper.find('button[aria-label="放大"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="缩小"]').exists()).toBe(false)
    expect(wrapper.find('.card-subtitle').exists()).toBe(false)
    expect(wrapper.find('.map-hint').exists()).toBe(false)
    expect(wrapper.emitted('select-grid')).toBeUndefined()
  })
})
