// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, watch } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReadyResult } from '@/adapters/dataAdapter'
import { createRiskForecastGridCollection } from '@/map/mapGisRiskRuntimeModel'
import type { MapViewModel } from '@/types/viewModels/map'
import type {
  RiskForecastPageVM,
  RiskForecastQueryVM,
} from '@/types/viewModels/riskForecast'
import type { RiskScenePageVM } from '@/types/viewModels/riskScene'

const { loadRiskForecast, loadRiskGridDetail, loadRiskScene } = vi.hoisted(() => ({
  loadRiskForecast: vi.fn<(query: RiskForecastQueryVM) => Promise<unknown>>(),
  loadRiskGridDetail: vi.fn(() => Promise.resolve(createReadyResult({}, 'processed'))),
  loadRiskScene: vi.fn<() => Promise<unknown>>(),
}))

interface RuntimeSnapshot {
  initializationReady: boolean
  riskSignature: string
  hotspotSignature: string
  poiSignature: string
  districtSignature: string
}

const runtimeSnapshots: RuntimeSnapshot[] = []
const runtimeCreateSnapshots: RuntimeSnapshot[] = []

vi.mock('@/adapters', () => ({
  dataAdapter: { loadRiskForecast, loadRiskGridDetail, loadRiskScene },
}))

import RiskForecastView from './RiskForecastView.vue'

const SelectStub = defineComponent({
  name: 'ElSelect',
  inheritAttrs: false,
  props: {
    ariaLabel: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit, slots }) {
    const nextValue = props.ariaLabel === '选择季度'
      ? 4
      : props.ariaLabel === '选择年份'
        ? 2025
        : 'district-440104'
    return () => h('div', { ...attrs, 'data-select': props.ariaLabel }, [
      h('button', {
        type: 'button',
        'data-select-change': props.ariaLabel,
        onClick: () => emit('update:modelValue', nextValue),
      }, '切换'),
      slots.default?.(),
    ])
  },
})

const BaseMapStub = defineComponent({
  name: 'BaseMap',
  setup(_, { slots }) {
    return () => h('section', { 'data-base-map': true }, [
      slots.default?.(),
      slots.legend?.(),
      slots.toolbar?.(),
      slots.layers?.(),
    ])
  },
})

const RuntimeStub = defineComponent({
  name: 'MapGisWebClientRiskRuntime',
  props: {
    gridCollection: { type: Object, required: true },
    initializationReady: { type: Boolean, default: false },
    hotspotCollection: { type: Object, required: true },
    poiCollection: { type: Object, required: true },
    districtBoundaries: { type: Object, required: true },
  },
  setup(props) {
    function collectionSignature(collection: unknown) {
      const typedCollection = collection as {
        features?: Array<{ id?: string; properties?: Record<string, unknown> }>
      }
      const features = typedCollection.features ?? []
      const first = features[0]
      return [
        features.length,
        first?.id ?? '',
        first?.properties?.districtCode ?? '',
        first?.properties?.gistarClass ?? '',
        first?.properties?.riskLevel ?? '',
        first?.properties?.riskValue ?? '',
      ].join('|')
    }

    function snapshot(): RuntimeSnapshot {
      return {
        initializationReady: props.initializationReady,
        riskSignature: collectionSignature(props.gridCollection),
        hotspotSignature: collectionSignature(props.hotspotCollection),
        poiSignature: collectionSignature(props.poiCollection),
        districtSignature: collectionSignature(props.districtBoundaries),
      }
    }

    watch(
      () => ({
        initializationReady: props.initializationReady,
        gridCollection: props.gridCollection,
        hotspotCollection: props.hotspotCollection,
        poiCollection: props.poiCollection,
        districtBoundaries: props.districtBoundaries,
      }),
      (current, previous) => {
        const currentSnapshot = snapshot()
        runtimeSnapshots.push(currentSnapshot)
        if (current.initializationReady && previous && !previous.initializationReady) {
          runtimeCreateSnapshots.push(currentSnapshot)
        }
      },
      { immediate: true },
    )

    return () => {
      const collection = props.gridCollection as ReturnType<typeof createRiskForecastGridCollection>
      return h('section', {
        'data-runtime-grid': JSON.stringify(collection.features.map((feature) => ({
          id: feature.id,
          riskValue: feature.properties.riskValue,
          riskLevel: feature.properties.riskLevel,
          riskSource: feature.properties.riskSource,
          fillColor: feature.properties.fillColor,
        }))),
      })
    }
  },
})

const emptyStub = { template: '<div />' }

function riskPage(query: RiskForecastQueryVM): RiskForecastPageVM {
  const dataMode = query.dataMode ?? 'monitoring'
  const quarter = Number(query.quarterId.split('-Q')[1])
  const risk = query.regionId === 'district-440104'
    ? { value: 2.4, level: 3 as const, color: '#e99b47' }
    : dataMode === 'monitoring'
      ? quarter === 4
        ? { value: 1.1, level: 2 as const, color: '#e1c758' }
        : { value: 0.95, level: 1 as const, color: '#63b8a5' }
      : dataMode === 'historical-reconstruction'
        ? quarter === 4
          ? { value: 1.85, level: 2 as const, color: '#e1c758' }
          : { value: 2.95, level: 3 as const, color: '#e99b47' }
        : quarter === 4
          ? { value: 1.9, level: 3 as const, color: '#e99b47' }
          : { value: 1.698, level: 2 as const, color: '#e1c758' }
  const [yearText, quarterText] = query.quarterId.split('-Q')
  const map: MapViewModel = {
    grids: [{
      id: 'R084_C061', row: 84, column: 61, fillColor: risk.color, riskLevel: risk.level,
      title: '测试网格', value: { label: 'Rmax', value: risk.value.toFixed(3) },
      tooltip: [{ id: 'district', label: '所属区县', value: '天河区' }],
    }],
    geometry: {
      type: 'FeatureCollection',
      features: [{
        id: 'R084_C061',
        geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] },
      }],
    },
    labels: [],
    layerGroups: [],
    legend: { mode: 'discrete', items: [] },
    status: { status: 'ready' },
    defaultSelectedGridId: 'R084_C061',
  }
  return {
    map,
    regionOptions: [
      { id: 'guangzhou', label: '广州市' },
      { id: 'district-440104', label: '越秀区' },
    ],
    metrics: [
      { id: 'average-rmax', label: '平均 Rmax', value: risk.value.toFixed(2), tone: 'primary', icon: 'average' },
      { id: 'maximum-rmax', label: '最高 Rmax', value: risk.value.toFixed(2), tone: 'warning', icon: 'maximum' },
    ],
    distribution: [],
    trend: [],
    topRegions: [],
    topListTitle: '高风险网格 Top 5',
    topListSubtitle: '',
    dataContextLabel: `${yearText}-Q${quarterText} ${dataMode}`,
    generatedAt: '2026-09-05T00:00:00.000Z',
    disclaimer: '',
  }
}

function scenePage(): RiskScenePageVM {
  return {
    semantics: { periodType: 'historical_reconstruction', periodLabel: '测试', sourceNote: '测试' },
    regionOptions: [],
    gridGeometry: { type: 'FeatureCollection', features: [] },
    grids: [{
      gridId: 'R084_C061', row: 84, column: 61, longitude: 113, latitude: 23,
      districtId: 'district-440100', districtName: '测试区县', riskValue: 2.4, riskLevel: 3,
      gistarClass: 'hotspot_95', formalHotspot: true, lisaCluster: 'NS',
      candidatePriority: { key: 'high_priority_inspection', label: '高优先级核查', officialDisposition: false },
    }],
    hotspotSummary: { formalHotspotCount: 0, h99Count: 0, h95Count: 0, formalHotspotExposedPopulation: 0 },
    selectedGrid: null,
    pois: [{
      poiId: 'school:1', poiType: 'school', name: '学校', longitude: 113.005, latitude: 23.005,
      districtId: 'district-440100', gridId: 'R084_C061',
    }],
    districtBoundaries: {
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: { districtId: 'district-440100', districtName: '测试区县' },
        geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.1, 23], [113.1, 23.1], [113, 23]]] },
      }],
    },
  }
}

function mountView() {
  return mount(RiskForecastView, {
    global: {
      plugins: [createPinia()],
      stubs: {
        'el-select': SelectStub,
        'el-option': emptyStub,
        'el-button': { template: '<button v-bind="$attrs"><slot /></button>' },
        'el-icon': { template: '<span><slot /></span>' },
        BaseMap: BaseMapStub,
        MapGisWebClientRiskRuntime: RuntimeStub,
        MapLegend: emptyStub,
        MapToolbar: emptyStub,
        LayerPanel: emptyStub,
        ForecastMetricCard: emptyStub,
        GridDetailPanel: emptyStub,
        RiskLevelDistributionChart: emptyStub,
        ForecastTrendChart: emptyStub,
        ForecastTopRegions: emptyStub,
        GridDetailDrawer: emptyStub,
      },
    },
  })
}

function runtimeGrid(wrapper: ReturnType<typeof mount>) {
  return JSON.parse(wrapper.get('[data-runtime-grid]').attributes('data-runtime-grid') ?? '[]') as Array<Record<string, unknown>>
}

beforeEach(() => {
  runtimeSnapshots.length = 0
  runtimeCreateSnapshots.length = 0
  loadRiskForecast.mockReset()
  loadRiskGridDetail.mockReset()
  loadRiskScene.mockReset()
  loadRiskForecast.mockImplementation(async (query) => createReadyResult(riskPage(query), 'processed'))
  loadRiskGridDetail.mockResolvedValue(createReadyResult({}, 'processed'))
  loadRiskScene.mockResolvedValue(createReadyResult(scenePage(), 'processed'))
})

describe('RiskForecastView 自动筛选与地图集合联动', () => {
  it('首屏等待 GIS 上下文后只创建一次一致快照，并记录第二代确为内容补全', async () => {
    const wrapper = mountView()
    await flushPromises()

    const riskOnlySnapshot = runtimeSnapshots.find((item) => !item.initializationReady)
    const readySnapshot = runtimeSnapshots.find((item) => item.initializationReady)

    expect(riskOnlySnapshot).toBeDefined()
    expect(readySnapshot).toBeDefined()
    expect(readySnapshot!.riskSignature).not.toBe(riskOnlySnapshot!.riskSignature)
    expect(riskOnlySnapshot!.hotspotSignature).toBe('0|||||')
    expect(riskOnlySnapshot!.poiSignature).toBe('0|||||')
    expect(riskOnlySnapshot!.districtSignature).toBe('0|||||')
    expect(readySnapshot!.hotspotSignature).toContain('1|R084_C061')
    expect(readySnapshot!.poiSignature).toContain('1|school:1')
    expect(readySnapshot!.districtSignature).toContain('1|')
    expect(runtimeCreateSnapshots).toHaveLength(1)

    wrapper.unmount()
  })

  it('季度和数据模式自动切换即可替换 ForecastMapPanel 的运行时网格，无需点击刷新数据', async () => {
    const wrapper = mountView()
    await flushPromises()

    const initialGrid = runtimeGrid(wrapper)[0]
    expect(initialGrid).toMatchObject({
      id: 'R084_C061', riskLevel: 3, fillColor: '#e99b47', riskSource: 'historical_reconstruction',
    })

    await wrapper.get('[data-select-change="选择季度"]').trigger('click')
    await flushPromises()
    expect(loadRiskForecast).toHaveBeenLastCalledWith(expect.objectContaining({
      quarterId: '2025-Q4',
      dataMode: 'historical-reconstruction',
    }))
    const afterQuarter = runtimeGrid(wrapper)[0]
    expect(afterQuarter).toMatchObject({
      id: 'R084_C061', riskLevel: 2, fillColor: '#e1c758', riskSource: 'historical_reconstruction',
    })
    expect(afterQuarter).not.toEqual(initialGrid)

    const monitoringButton = wrapper.findAll('button').find((button) => button.text() === '监测风险')
    expect(monitoringButton).toBeDefined()
    await monitoringButton!.trigger('click')
    await flushPromises()
    expect(loadRiskForecast).toHaveBeenLastCalledWith(expect.objectContaining({
      quarterId: '2025-Q4',
      dataMode: 'monitoring',
    }))
    expect(runtimeGrid(wrapper)[0]).toMatchObject({
      id: 'R084_C061', riskLevel: 2, fillColor: '#e1c758', riskSource: 'monitoring',
    })
    expect(runtimeGrid(wrapper)[0]).not.toEqual(afterQuarter)
  })

  it('区域自动切换同样更新运行时格网，手动刷新仍保留风险页与 GIS 上下文重载', async () => {
    const wrapper = mountView()
    await flushPromises()

    const initialPageCalls = loadRiskForecast.mock.calls.length
    const initialSceneCalls = loadRiskScene.mock.calls.length
    await wrapper.get('[data-select-change="选择行政区域"]').trigger('click')
    await flushPromises()

    expect(loadRiskForecast).toHaveBeenLastCalledWith(expect.objectContaining({
      regionId: 'district-440104',
    }))
    expect(runtimeGrid(wrapper)[0]).toMatchObject({
      id: 'R084_C061', riskLevel: 3, fillColor: '#e99b47', riskSource: 'historical_reconstruction',
    })

    const refreshButton = wrapper.findAll('button').find((button) => button.text().includes('刷新数据'))
    expect(refreshButton).toBeDefined()
    await refreshButton!.trigger('click')
    await flushPromises()

    expect(loadRiskForecast.mock.calls.length).toBeGreaterThan(initialPageCalls)
    expect(loadRiskScene.mock.calls.length).toBeGreaterThan(initialSceneCalls)
  })
})
