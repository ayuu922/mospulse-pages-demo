// @vitest-environment jsdom
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'
import type { MapGisRuntimeGridCollection, ScenePoiPointCollection } from '@/map/mapGisRiskRuntimeModel'

const runtime = vi.hoisted(() => ({
  create: vi.fn(),
  destroy: vi.fn(),
  resize: vi.fn(),
  flyTo: vi.fn(),
  resetView: vi.fn(),
  switchBasemap: vi.fn(),
  replaceOperationalLayer: vi.fn(),
  replaceOperationalLayers: vi.fn(),
}))

const createRuntime = vi.hoisted(() => vi.fn(() => runtime))

const mapView = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  hitTest: vi.fn(),
  toMap: vi.fn(),
}))

vi.mock('@/map/mapGisWebClientRuntime', () => ({
  createMapGisWebClientRuntime: createRuntime,
}))

vi.mock('@/config/mapGisWebClient', () => ({
  resolveMapGisWebClientConfig: () => ({
    baseUrl: '/',
    defaultBasemapId: 'standard',
    tokenKey: 'tk',
    tokenValue: 'test-token',
    spatialReferenceWkid: 4326,
    configured: true,
    basemaps: {
      standard: { id: 'standard', label: '标准地图', layers: [{ id: 'vec', url: 'https://example.test/vec_c/wmts' }, { id: 'cva', url: 'https://example.test/cva_c/wmts' }] },
      imagery: { id: 'imagery', label: '影像地图', layers: [{ id: 'img', url: 'https://example.test/img_c/wmts' }, { id: 'cia', url: 'https://example.test/cia_c/wmts' }] },
    },
  }),
}))

const districtAdapter = vi.hoisted(() => {
  const createLayer = (id: string, visible = true) => {
    const layer = { id, visible, load: vi.fn(), destroy: vi.fn() }
    layer.load.mockResolvedValue(layer)
    return layer
  }
  const createDistrict = (suffix: string, visible = true) => ({
    layers: [
      createLayer(`district-polygons-${suffix}`, visible),
      createLayer(`district-multipart-polygons-${suffix}`, visible),
    ],
    labelLayer: { id: `district-labels-${suffix}`, visible, destroy: vi.fn() },
  })
  const layer = createDistrict('0')
  let createCount = 0
  return {
    layer,
    createDistrictLayer: vi.fn((_boundaries: unknown, visible = true) => {
      if (createCount++ === 0) return layer
      return createDistrict(String(createCount), visible)
    }),
    resetCreateCount: () => { createCount = 0 },
    updateDistrictLayer: vi.fn(),
    setDistrictVisibility: vi.fn(),
  }
})

const riskGridAdapter = vi.hoisted(() => {
  const createLayer = (id: string, visible = true) => {
    const layer = {
      id,
      visible,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    layer.load.mockResolvedValue(layer)
    return layer
  }
  const layer = createLayer('mosquito-risk-grids-0')
  const adapter = { layer }
  let createCount = 0
  return {
    layer,
    adapter,
    createRiskGridLayer: vi.fn((_collection: unknown, visible = true) => {
      if (createCount++ === 0) return adapter
      return { layer: createLayer(`mosquito-risk-grids-${createCount}`, visible) }
    }),
    resetCreateCount: () => { createCount = 0 },
    updateRiskGridLayer: vi.fn(),
    setRiskGridVisibility: vi.fn(),
  }
})

const selectedRiskGridAdapter = vi.hoisted(() => {
  const layer = { id: 'selected-risk-grid' }
  const adapter = { layer }
  return {
    layer,
    adapter,
    createSelectedRiskGridLayer: vi.fn(() => adapter),
    updateSelectedRiskGridLayer: vi.fn(),
    setSelectedRiskGridVisibility: vi.fn(),
  }
})

const hotspotAdapter = vi.hoisted(() => {
  const createLayer = (id: string, visible = true) => {
    const layer = { id, visible, load: vi.fn(), destroy: vi.fn() }
    layer.load.mockResolvedValue(layer)
    return layer
  }
  const layer = createLayer('hotspot-layer-0')
  const adapter = { layer }
  let createCount = 0
  return {
    layer,
    adapter,
    createHotspotLayer: vi.fn((_collection: unknown, visible = true) => {
      if (createCount++ === 0) return adapter
      return { layer: createLayer(`hotspot-layer-${createCount}`, visible) }
    }),
    resetCreateCount: () => { createCount = 0 },
    updateHotspotLayer: vi.fn(),
    setHotspotVisibility: vi.fn(),
  }
})

const poiAdapter = vi.hoisted(() => {
  const createLayer = (id: string, visible = true) => {
    const layer = { id, visible, load: vi.fn(), destroy: vi.fn() }
    layer.load.mockResolvedValue(layer)
    return layer
  }
  const layer = createLayer('poi-layer-0')
  const adapter = { layer }
  let createCount = 0
  return {
    layer,
    adapter,
    createPoiLayer: vi.fn((_collection: unknown, visible = true) => {
      if (createCount++ === 0) return adapter
      return { layer: createLayer(`poi-layer-${createCount}`, visible) }
    }),
    resetCreateCount: () => { createCount = 0 },
    updatePoiLayer: vi.fn(),
    setPoiVisibility: vi.fn(),
  }
})

vi.mock('@/map/mapGisWebClientRiskLayerAdapter', () => ({
  ...districtAdapter,
  ...riskGridAdapter,
  ...selectedRiskGridAdapter,
  ...hotspotAdapter,
  ...poiAdapter,
}))

const resizeObservers: Array<{ observe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; trigger(): void }> = []

class FakeResizeObserver {
  observe = vi.fn()
  disconnect = vi.fn()

  constructor(private callback: ResizeObserverCallback) {
    resizeObservers.push({
      observe: this.observe,
      disconnect: this.disconnect,
      trigger: () => this.callback([], this as unknown as ResizeObserver),
    })
  }
}

vi.stubGlobal('ResizeObserver', FakeResizeObserver)

import MapGisWebClientRiskRuntime from './MapGisWebClientRiskRuntime.vue'

const guangzhouExtent = { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }
const districtBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection' as const,
  features: [],
}
const nextDistrictBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    properties: { districtId: 'district-440106', districtName: '天河区' },
    geometry: { type: 'Polygon', coordinates: [[[113.2, 23.1], [113.3, 23.1], [113.2, 23.1]]] },
  }],
}

const gridCollection: MapGisRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'R001_C001',
    geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]] },
    properties: {
      gridId: 'R001_C001', district: '娴嬭瘯鍖哄幙', districtCode: '440100',
      riskValue: 1.2, riskLevel: 2, riskSource: 'monitoring', extrusionHeight: 180,
    },
  }],
}
const nextGridCollection: MapGisRuntimeGridCollection = {
  ...gridCollection,
  features: [],
}
const hotspotCollection: MapGisRuntimeGridCollection = {
  ...gridCollection,
  features: [{
    ...gridCollection.features[0]!,
    properties: { ...gridCollection.features[0]!.properties, gistarClass: 'hotspot_95', formalHotspot: true },
  }],
}
const nextHotspotCollection: MapGisRuntimeGridCollection = {
  ...hotspotCollection,
  features: [{
    ...hotspotCollection.features[0]!,
    id: 'R001_C099',
    properties: { ...hotspotCollection.features[0]!.properties, gridId: 'R001_C099', gistarClass: 'hotspot_99' },
  }],
}
const poiCollection: ScenePoiPointCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', id: 'school:1', geometry: { type: 'Point', coordinates: [113.005, 23.005] }, properties: { poiId: 'school:1', poiType: 'school', name: '学校', gridId: 'R001_C001', districtId: 'district-440115' } },
  ],
}
const nextPoiCollection: ScenePoiPointCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', id: 'market:1', geometry: { type: 'Point', coordinates: [113.025, 23.025] }, properties: { poiId: 'market:1', poiType: 'market', name: '市场', gridId: 'R001_C003', districtId: 'district-440106' } },
  ],
}
let operationalLayers: unknown[] = []
let mapViewReadyCleanup: (() => void) | undefined
let delayedCreateOptions: {
  createOperationalLayers?: () => unknown[]
  onMapViewReady?: (view: typeof mapView) => (() => void) | void
} | null = null

async function flushAsyncWork() {
  await nextTick()
  await Promise.resolve()
  await nextTick()
}

type RiskViewHandler = (event?: { x?: number; y?: number }) => void | Promise<void>
const viewHandlers = new Map<string, Set<RiskViewHandler>>()

function emitViewEvent(event: string) {
  viewHandlers.get(event)?.forEach(handler => handler())
}

function lastScaleEmission(wrapper: ReturnType<typeof mount>) {
  const emissions = wrapper.emitted('scale-change') ?? []
  return emissions.at(-1)?.[0] as { label: string; widthPx: number } | null | undefined
}

function setRuntimeContainerSize(wrapper: ReturnType<typeof mount>, width = 640, height = 560) {
  const element = wrapper.find('[data-mapgis-webclient-risk-runtime]').element
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: height })
  resizeObservers.at(-1)?.trigger()
}

async function flushScaleWork() {
  await new Promise<void>(resolve => setTimeout(resolve, 0))
}

describe('MapGisWebClientRiskRuntime', () => {
  beforeEach(() => {
    createRuntime.mockClear()
    Object.values(runtime).forEach((method) => method.mockClear())
    runtime.create.mockImplementation((options) => {
      operationalLayers = options.createOperationalLayers?.() ?? []
      mapViewReadyCleanup = options.onMapViewReady?.(mapView)
    })
    runtime.destroy.mockImplementation(() => {
      mapViewReadyCleanup?.()
      mapViewReadyCleanup = undefined
    })
    districtAdapter.createDistrictLayer.mockClear()
    districtAdapter.resetCreateCount()
    districtAdapter.updateDistrictLayer.mockClear()
    districtAdapter.setDistrictVisibility.mockClear()
    riskGridAdapter.createRiskGridLayer.mockClear()
    riskGridAdapter.resetCreateCount()
    riskGridAdapter.updateRiskGridLayer.mockClear()
    riskGridAdapter.setRiskGridVisibility.mockClear()
    selectedRiskGridAdapter.createSelectedRiskGridLayer.mockClear()
    selectedRiskGridAdapter.updateSelectedRiskGridLayer.mockClear()
    selectedRiskGridAdapter.setSelectedRiskGridVisibility.mockClear()
    hotspotAdapter.createHotspotLayer.mockClear()
    hotspotAdapter.resetCreateCount()
    hotspotAdapter.updateHotspotLayer.mockClear()
    hotspotAdapter.setHotspotVisibility.mockClear()
    poiAdapter.createPoiLayer.mockClear()
    poiAdapter.resetCreateCount()
    poiAdapter.updatePoiLayer.mockClear()
    poiAdapter.setPoiVisibility.mockClear()
    operationalLayers = []
    mapViewReadyCleanup = undefined
    delayedCreateOptions = null
    resizeObservers.length = 0
    mapView.on.mockClear()
    mapView.off.mockClear()
    mapView.hitTest.mockReset()
    mapView.toMap.mockReset()
    viewHandlers.clear()
    mapView.on.mockImplementation((event: string, handler: RiskViewHandler) => {
      const handlers = viewHandlers.get(event) ?? new Set<RiskViewHandler>()
      handlers.add(handler)
      viewHandlers.set(event, handlers)
      return mapView
    })
    mapView.off.mockImplementation((event: string, handler: RiskViewHandler) => {
      viewHandlers.get(event)?.delete(handler)
    })
    vi.stubGlobal('requestAnimationFrame', undefined)
    vi.stubGlobal('cancelAnimationFrame', undefined)
    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      value: undefined,
    })
    Object.defineProperty(window, 'cancelAnimationFrame', {
      configurable: true,
      value: undefined,
    })
  })

  it('延迟MapView ready时吸收最新初始快照，ready前不重复替换，ready后新变化仍替换', async () => {
    runtime.create.mockImplementation((options) => {
      delayedCreateOptions = options
    })

    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection: nextGridCollection,
        hotspotCollection,
        poiCollection,
        selectedGridId: 'R001_C001',
      },
    })

    await wrapper.setProps({ gridCollection })
    expect(delayedCreateOptions).not.toBeNull()

    await wrapper.setProps({
      gridCollection: nextGridCollection,
      districtBoundaries: nextDistrictBoundaries,
      hotspotCollection: nextHotspotCollection,
      poiCollection: nextPoiCollection,
    })
    await wrapper.setProps({
      gridCollection,
      districtBoundaries,
      hotspotCollection,
      poiCollection,
    })
    await flushAsyncWork()

    expect(runtime.replaceOperationalLayer).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayers).not.toHaveBeenCalled()

    operationalLayers = delayedCreateOptions!.createOperationalLayers?.() ?? []
    const delayedCleanup = delayedCreateOptions!.onMapViewReady?.(mapView)
    mapViewReadyCleanup = typeof delayedCleanup === 'function' ? delayedCleanup : undefined
    await flushAsyncWork()

    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledOnce()
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledWith(gridCollection, true)
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledOnce()
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledWith(hotspotCollection, true)
    expect(poiAdapter.createPoiLayer).toHaveBeenCalledOnce()
    expect(poiAdapter.createPoiLayer).toHaveBeenCalledWith(poiCollection, true)
    expect(districtAdapter.createDistrictLayer).toHaveBeenCalledOnce()
    expect(districtAdapter.createDistrictLayer).toHaveBeenCalledWith(districtBoundaries, true)
    expect(selectedRiskGridAdapter.createSelectedRiskGridLayer).toHaveBeenCalledWith(
      gridCollection,
      'R001_C001',
      true,
    )
    expect(runtime.replaceOperationalLayer).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayers).not.toHaveBeenCalled()

    const lateGridCollection = {
      ...gridCollection,
      features: [{
        ...gridCollection.features[0]!,
        id: 'LATE-GRID',
        properties: { ...gridCollection.features[0]!.properties, gridId: 'LATE-GRID' },
      }],
    }
    await wrapper.setProps({
      gridCollection: lateGridCollection,
      districtBoundaries: nextDistrictBoundaries,
      hotspotCollection: nextHotspotCollection,
      poiCollection: nextPoiCollection,
    })
    await flushAsyncWork()

    expect(runtime.replaceOperationalLayer).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenLastCalledWith(
      riskGridAdapter.layer,
      expect.anything(),
      { placement: 'business-bottom' },
    )
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledTimes(3)
    expect(selectedRiskGridAdapter.updateSelectedRiskGridLayer).toHaveBeenLastCalledWith(
      selectedRiskGridAdapter.adapter,
      lateGridCollection,
      'R001_C001',
      true,
    )

    wrapper.unmount()
  })

  it('未形成一致风险与GIS快照前不创建Runtime，ready后只创建一次', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        initializationReady: false,
      },
    })

    expect(createRuntime).not.toHaveBeenCalled()

    await wrapper.setProps({ initializationReady: true })

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()

    wrapper.unmount()
  })

  it('相同内容签名的新FeatureCollection引用不触发风险图层替换', async () => {
    const initialCollection = { ...gridCollection, contentSignature: 'risk:v1' }
    const equivalentCollection = {
      ...gridCollection,
      features: gridCollection.features.map(feature => ({ ...feature })),
      contentSignature: 'risk:v1',
    }
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection: initialCollection,
      },
    })

    runtime.replaceOperationalLayer.mockClear()
    await wrapper.setProps({ gridCollection: equivalentCollection })
    await flushAsyncWork()

    expect(runtime.replaceOperationalLayer).not.toHaveBeenCalled()
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledOnce()

    wrapper.unmount()
  })

  it('刷新与站内进入在数据到达顺序不同下收敛到同一初始快照', async () => {
    const latestGridCollection = {
      ...gridCollection,
      features: [{
        ...gridCollection.features[0]!,
        id: 'LATEST-GRID',
        properties: { ...gridCollection.features[0]!.properties, gridId: 'LATEST-GRID' },
      }],
    }
    const latestProps = {
      gridCollection: latestGridCollection,
      districtBoundaries: nextDistrictBoundaries,
      hotspotCollection: nextHotspotCollection,
      poiCollection: nextPoiCollection,
      selectedGridId: 'LATEST-GRID',
    }
    const summaries: Array<Record<string, unknown>> = []
    runtime.create.mockImplementation((options) => {
      delayedCreateOptions = options
    })

    const completePath = async (path: 'refresh' | 'navigation') => {
      const wrapper = mount(MapGisWebClientRiskRuntime, {
        props: {
          resetExtent: guangzhouExtent,
          districtBoundaries,
          districtVisible: true,
          gridCollection: path === 'refresh' ? nextGridCollection : gridCollection,
          hotspotCollection,
          poiCollection,
          selectedGridId: 'R001_C001',
        },
      })
      if (path === 'refresh') await wrapper.setProps({ gridCollection })
      await wrapper.setProps(latestProps)
      await flushAsyncWork()

      const options = delayedCreateOptions!
      operationalLayers = options.createOperationalLayers?.() ?? []
      const delayedCleanup = options.onMapViewReady?.(mapView)
      mapViewReadyCleanup = typeof delayedCleanup === 'function' ? delayedCleanup : undefined
      await flushAsyncWork()

      summaries.push({
        risk: riskGridAdapter.createRiskGridLayer.mock.calls.at(-1),
        district: districtAdapter.createDistrictLayer.mock.calls.at(-1),
        hotspot: hotspotAdapter.createHotspotLayer.mock.calls.at(-1),
        poi: poiAdapter.createPoiLayer.mock.calls.at(-1),
        selected: selectedRiskGridAdapter.createSelectedRiskGridLayer.mock.calls.at(-1),
        riskReplacements: runtime.replaceOperationalLayer.mock.calls.length,
        auxiliaryReplacements: runtime.replaceOperationalLayers.mock.calls.length,
      })
      wrapper.unmount()
    }

    await completePath('refresh')
    await completePath('navigation')

    expect(summaries[0]).toMatchObject({
      risk: [latestGridCollection, true],
      district: [nextDistrictBoundaries, true],
      hotspot: [nextHotspotCollection, true],
      poi: [nextPoiCollection, true],
      selected: [latestGridCollection, 'LATEST-GRID', true],
      riskReplacements: 0,
      auxiliaryReplacements: 0,
    })
    expect(summaries[1]).toEqual(summaries[0])
  })

  it('冷启动无风险网格时等待首个非空集合，随后只创建一次Runtime并替换风险图层', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection: nextGridCollection,
      },
    })

    expect(createRuntime).not.toHaveBeenCalled()
    expect(riskGridAdapter.createRiskGridLayer).not.toHaveBeenCalled()
    expect(selectedRiskGridAdapter.createSelectedRiskGridLayer).not.toHaveBeenCalled()
    expect(wrapper.emitted('runtime-ready')).toBeUndefined()

    await wrapper.setProps({ gridCollection })

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledWith(gridCollection, true)
    expect(selectedRiskGridAdapter.createSelectedRiskGridLayer).toHaveBeenCalledWith(
      gridCollection,
      null,
      true,
    )
    expect(wrapper.emitted('runtime-ready')).toEqual([[]])

    await wrapper.setProps({ gridCollection: nextGridCollection })
    await flushAsyncWork()

    expect(runtime.create).toHaveBeenCalledOnce()
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledTimes(2)
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenLastCalledWith(nextGridCollection, true)
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledOnce()
    expect(riskGridAdapter.updateRiskGridLayer).not.toHaveBeenCalled()

    await wrapper.setProps({ gridCollection })
    await flushAsyncWork()

    expect(runtime.create).toHaveBeenCalledOnce()
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledTimes(3)
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })

  it('已有非空风险集合进入风险页时立即创建一次Runtime并在卸载时销毁', () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: false,
        gridCollection,
        ariaLabel: 'Risk WebClient 地图',
      },
    })

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
    expect(runtime.create.mock.calls[0]?.[0]).toMatchObject({
      defaultBasemapId: 'standard',
      tokenValue: 'test-token',
      resetExtent: guangzhouExtent,
      createOperationalLayers: expect.any(Function),
    })
    expect(wrapper.get('[data-mapgis-webclient-risk-runtime]').attributes('aria-label')).toBe('Risk WebClient 地图')
    expect(districtAdapter.createDistrictLayer).toHaveBeenCalledWith(districtBoundaries, false)
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledWith(expect.any(Object), true)
    expect(selectedRiskGridAdapter.createSelectedRiskGridLayer).toHaveBeenCalledWith(expect.any(Object), null, true)
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledWith(expect.any(Object), true)
    expect(poiAdapter.createPoiLayer).toHaveBeenCalledWith(expect.any(Object), true)
    expect(operationalLayers).toEqual([
      riskGridAdapter.layer,
      hotspotAdapter.layer,
      poiAdapter.layer,
      ...districtAdapter.layer.layers,
      districtAdapter.layer.labelLayer,
      selectedRiskGridAdapter.layer,
    ])

    wrapper.unmount()
    expect(runtime.destroy).toHaveBeenCalledOnce()
    expect(resizeObservers[0]?.disconnect).toHaveBeenCalledOnce()
  })

  it('使用 MapView.toMap 的真实距离生成比例尺，并在视图变化、复位和尺寸变化后更新', async () => {
    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.001, 23],
    }))
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    setRuntimeContainerSize(wrapper)
    await flushScaleWork()
    expect(lastScaleEmission(wrapper)?.label).toBe('10 km')
    expect(lastScaleEmission(wrapper)?.widthPx).toBeGreaterThan(90)

    const eventSteps = [
      ['view-change', 0.0005, '5 km'],
      ['zoom', 0.0001, '1 km'],
      ['zoom-end', 0.00005, '500 m'],
      ['map-move', 0.00002, '200 m'],
      ['map-move-end', 0.00001, '100 m'],
      ['resize', 0.000005, '50 m'],
    ] as const
    for (const [event, step, label] of eventSteps) {
      mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
        coordinates: [113 + (x - 14) * step, 23],
      }))
      emitViewEvent(event)
      await flushScaleWork()
      expect(lastScaleEmission(wrapper)?.label).toBe(label)
    }

    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.0005, 23],
    }))
    ;(wrapper.vm as unknown as { resetView(): void }).resetView()
    await flushScaleWork()
    expect(runtime.resetView).toHaveBeenLastCalledWith(guangzhouExtent)
    expect(lastScaleEmission(wrapper)?.label).toBe('5 km')
    wrapper.unmount()
  })

  it('无效 MapView 坐标时隐藏比例尺，卸载时解绑所有比例尺监听并断开尺寸观察', async () => {
    mapView.toMap.mockReturnValue(null)
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    setRuntimeContainerSize(wrapper)
    await flushScaleWork()
    expect(lastScaleEmission(wrapper)).toBeNull()

    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.001, 23],
    }))
    emitViewEvent('zoom-end')
    await flushScaleWork()
    expect(lastScaleEmission(wrapper)?.label).toBe('10 km')

    mapView.toMap.mockReturnValue(null)
    emitViewEvent('zoom-end')
    await flushScaleWork()
    expect(lastScaleEmission(wrapper)).toBeNull()

    wrapper.unmount()
    for (const event of ['view-change', 'zoom', 'zoom-end', 'map-move', 'map-move-end', 'resize']) {
      expect(mapView.off).toHaveBeenCalledWith(event, expect.any(Function))
    }
    expect(resizeObservers[0]?.disconnect).toHaveBeenCalledOnce()
  })

  it('风险集合更新先独立加载新图层，再在同一Runtime中替换旧风险图层', async () => {
    const initialLayer = riskGridAdapter.adapter.layer
    const nextLayer = {
      id: 'mosquito-risk-grids-next',
      visible: true,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    nextLayer.load.mockResolvedValue(nextLayer)
    const nextAdapter = { layer: nextLayer }
    riskGridAdapter.createRiskGridLayer
      .mockReturnValueOnce(riskGridAdapter.adapter)
      .mockReturnValueOnce(nextAdapter)

    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    await wrapper.setProps({ gridCollection: nextGridCollection })
    await flushAsyncWork()

    expect(nextLayer.load).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledWith(
      initialLayer,
      nextLayer,
      { placement: 'business-bottom' },
    )
    expect(riskGridAdapter.updateRiskGridLayer).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('新风险图层加载期间旧图层仍可命中，替换完成后才切换当前集合', async () => {
    const initialLayer = riskGridAdapter.adapter.layer
    const nextLayer = {
      id: 'mosquito-risk-grids-pending',
      visible: true,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    let resolveNext!: () => void
    nextLayer.load.mockImplementation(() => new Promise<void>(resolve => {
      resolveNext = () => resolve()
    }))
    riskGridAdapter.createRiskGridLayer
      .mockReturnValueOnce(riskGridAdapter.adapter)
      .mockReturnValueOnce({ layer: nextLayer })

    mapView.hitTest.mockReturnValue([{ layer: initialLayer, graphic: { id: 'R001_C001' } }])
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })
    const handler = mapView.on.mock.calls[0]?.[1] as ((event: { x: number; y: number }) => Promise<void>) | undefined

    await wrapper.setProps({ gridCollection: nextGridCollection })
    await handler?.({ x: 20, y: 30 })

    expect(wrapper.emitted('select-grid')).toEqual([['R001_C001']])

    resolveNext()
    await flushAsyncWork()
    wrapper.unmount()
  })

  it('新风险图层加载失败时保留旧图层并销毁未挂载的新图层', async () => {
    const initialLayer = riskGridAdapter.adapter.layer
    const failedLayer = {
      id: 'mosquito-risk-grids-failed',
      visible: true,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    const loadError = new Error('Q4 风险图层加载失败')
    failedLayer.load.mockRejectedValue(loadError)
    riskGridAdapter.createRiskGridLayer
      .mockReturnValueOnce(riskGridAdapter.adapter)
      .mockReturnValueOnce({ layer: failedLayer })

    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    await wrapper.setProps({ gridCollection: nextGridCollection })
    await flushAsyncWork()

    expect(failedLayer.load).toHaveBeenCalledOnce()
    expect(failedLayer.destroy).toHaveBeenCalledOnce()
    expect(riskGridAdapter.adapter.layer).toBe(initialLayer)
    expect(initialLayer.destroy).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayer).not.toHaveBeenCalled()
    expect(wrapper.emitted('runtime-error')).toEqual([['Q4 风险图层加载失败']])

    wrapper.unmount()
  })

  it('快速经历 Q3→Q4→Q2→Q3 时只提交最后一代图层且命中测试使用当前层', async () => {
    const initialLayer = riskGridAdapter.adapter.layer
    const q4Layer = {
      id: 'mosquito-risk-grids-q4',
      visible: true,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    const q2Layer = {
      id: 'mosquito-risk-grids-q2',
      visible: true,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    const q3Layer = {
      id: 'mosquito-risk-grids-q3',
      visible: true,
      load: vi.fn(),
      destroy: vi.fn(),
    }
    let resolveQ4!: () => void
    q4Layer.load.mockImplementation(() => new Promise<void>(resolve => {
      resolveQ4 = () => resolve()
    }))
    q2Layer.load.mockResolvedValue(undefined)
    q3Layer.load.mockResolvedValue(undefined)
    const q4Collection = {
      ...gridCollection,
      features: [{
        ...gridCollection.features[0]!,
        id: 'Q4-GRID',
        properties: { ...gridCollection.features[0]!.properties, gridId: 'Q4-GRID' },
      }],
    }
    const q2Collection = {
      ...gridCollection,
      features: [{
        ...gridCollection.features[0]!,
        id: 'Q2-GRID',
        properties: { ...gridCollection.features[0]!.properties, gridId: 'Q2-GRID' },
      }],
    }
    const q3Collection = {
      ...gridCollection,
      features: [{
        ...gridCollection.features[0]!,
        id: 'Q3-GRID',
        properties: { ...gridCollection.features[0]!.properties, gridId: 'Q3-GRID' },
      }],
    }
    riskGridAdapter.createRiskGridLayer
      .mockReturnValueOnce(riskGridAdapter.adapter)
      .mockReturnValueOnce({ layer: q4Layer })
      .mockReturnValueOnce({ layer: q2Layer })
      .mockReturnValueOnce({ layer: q3Layer })

    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    await wrapper.setProps({ gridCollection: q4Collection })
    await flushAsyncWork()
    expect(q4Layer.load).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).not.toHaveBeenCalled()

    await wrapper.setProps({ gridCollection: q2Collection })
    await flushAsyncWork()
    expect(q2Layer.load).not.toHaveBeenCalled()

    resolveQ4()
    await flushAsyncWork()
    expect(q4Layer.destroy).toHaveBeenCalledOnce()
    expect(q2Layer.load).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledWith(
      initialLayer,
      q2Layer,
      { placement: 'business-bottom' },
    )

    await wrapper.setProps({ gridCollection: q3Collection })
    await flushAsyncWork()
    expect(q3Layer.load).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledTimes(2)
    expect(runtime.replaceOperationalLayer).toHaveBeenLastCalledWith(
      q2Layer,
      q3Layer,
      { placement: 'business-bottom' },
    )

    mapView.hitTest.mockReturnValue([{ layer: q3Layer, graphic: { id: 'Q3-GRID' } }])
    const handler = mapView.on.mock.calls[0]?.[1] as ((event: { x: number; y: number }) => Promise<void>) | undefined
    await handler?.({ x: 20, y: 30 })
    expect(wrapper.emitted('select-grid')).toEqual([['Q3-GRID']])

    wrapper.unmount()
  })

  it('底图prop变化只切换同一Runtime而不重建MapView或复位相机', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        basemapId: 'standard',
      },
    })

    await wrapper.setProps({ basemapId: 'imagery' })

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
    expect(runtime.switchBasemap).toHaveBeenCalledOnce()
    expect(runtime.switchBasemap).toHaveBeenCalledWith('imagery')
    expect(runtime.resetView).not.toHaveBeenCalled()
    expect(runtime.flyTo).not.toHaveBeenCalled()
  })

  it('GIS辅助集合变化独立加载新层并原子替换，不在已挂载层上reload', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        hotspotCollection,
        poiCollection,
      },
    })
    const initialDistrict = districtAdapter.layer
    const initialHotspot = hotspotAdapter.adapter
    const initialPoi = poiAdapter.adapter
    runtime.replaceOperationalLayers.mockClear()

    await wrapper.setProps({
      districtBoundaries: nextDistrictBoundaries,
      hotspotCollection: nextHotspotCollection,
      poiCollection: nextPoiCollection,
    })
    await flushAsyncWork()

    expect(districtAdapter.createDistrictLayer).toHaveBeenCalledTimes(2)
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledTimes(2)
    expect(poiAdapter.createPoiLayer).toHaveBeenCalledTimes(2)
    const nextDistrict = districtAdapter.createDistrictLayer.mock.results[1]?.value
    const nextHotspot = hotspotAdapter.createHotspotLayer.mock.results[1]?.value
    const nextPoi = poiAdapter.createPoiLayer.mock.results[1]?.value
    expect(districtAdapter.updateDistrictLayer).not.toHaveBeenCalled()
    expect(hotspotAdapter.updateHotspotLayer).not.toHaveBeenCalled()
    expect(poiAdapter.updatePoiLayer).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [...initialDistrict.layers, initialDistrict.labelLayer],
      [...(nextDistrict as typeof initialDistrict).layers, (nextDistrict as typeof initialDistrict).labelLayer],
    )
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [initialHotspot.layer],
      [(nextHotspot as typeof initialHotspot).layer],
    )
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [initialPoi.layer],
      [(nextPoi as typeof initialPoi).layer],
    )

    wrapper.unmount()
  })

  it('辅助图层加载失败时销毁 detached 图层并保留当前组', async () => {
    const failedDistrict = {
      layers: [
        { id: 'district-polygons-failed', visible: true, load: vi.fn(), destroy: vi.fn() },
        { id: 'district-multipart-failed', visible: true, load: vi.fn(), destroy: vi.fn() },
      ],
      labelLayer: { id: 'district-labels-failed', visible: true, destroy: vi.fn() },
    }
    failedDistrict.layers[0]!.load.mockRejectedValue(new Error('区县图层加载失败'))
    failedDistrict.layers[1]!.load.mockResolvedValue(failedDistrict.layers[1])
    districtAdapter.createDistrictLayer
      .mockReturnValueOnce(districtAdapter.layer)
      .mockReturnValueOnce(failedDistrict)

    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    await wrapper.setProps({ districtBoundaries: nextDistrictBoundaries })
    await flushAsyncWork()

    expect(failedDistrict.layers[0]!.load).toHaveBeenCalledOnce()
    expect(failedDistrict.layers[0]!.destroy).toHaveBeenCalledOnce()
    expect(failedDistrict.layers[1]!.destroy).toHaveBeenCalledOnce()
    expect(failedDistrict.labelLayer.destroy).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayers).not.toHaveBeenCalled()
    expect(wrapper.emitted('runtime-error')).toEqual([['区县图层加载失败']])
    expect(districtAdapter.createDistrictLayer).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })

  it('辅助图层快速切换只提交最后一代且不重复创建中间热点层', async () => {
    const q4Layer = { id: 'hotspot-layer-q4', visible: true, load: vi.fn(), destroy: vi.fn() }
    const q3Layer = { id: 'hotspot-layer-q3', visible: true, load: vi.fn(), destroy: vi.fn() }
    const q4Adapter = { layer: q4Layer }
    const q3Adapter = { layer: q3Layer }
    let resolveQ4!: () => void
    q4Layer.load.mockImplementation(() => new Promise<void>(resolve => { resolveQ4 = () => resolve() }))
    q3Layer.load.mockResolvedValue(q3Layer)
    hotspotAdapter.createHotspotLayer
      .mockReturnValueOnce(hotspotAdapter.adapter)
      .mockReturnValueOnce(q4Adapter)
      .mockReturnValueOnce(q3Adapter)

    const q4Collection = { ...hotspotCollection, features: [{ ...hotspotCollection.features[0]!, id: 'Q4-HOTSPOT' }] }
    const q2Collection = { ...hotspotCollection, features: [{ ...hotspotCollection.features[0]!, id: 'Q2-HOTSPOT' }] }
    const q3Collection = { ...hotspotCollection, features: [{ ...hotspotCollection.features[0]!, id: 'Q3-HOTSPOT' }] }
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        hotspotCollection,
      },
    })

    await wrapper.setProps({ hotspotCollection: q4Collection })
    await flushAsyncWork()
    await wrapper.setProps({ hotspotCollection: q2Collection })
    await wrapper.setProps({ hotspotCollection: q3Collection })
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledTimes(2)

    resolveQ4()
    await flushAsyncWork()

    expect(q4Layer.destroy).toHaveBeenCalledOnce()
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledTimes(3)
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [hotspotAdapter.adapter.layer],
      [q3Layer],
    )

    wrapper.unmount()
  })

  it('区县数据变化加载新图层并与显隐状态一起原子替换', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    await wrapper.setProps({
      districtBoundaries: nextDistrictBoundaries,
      districtVisible: false,
    })
    await flushAsyncWork()

    const nextDistrict = districtAdapter.createDistrictLayer.mock.results[1]?.value
    expect(districtAdapter.createDistrictLayer).toHaveBeenCalledTimes(2)
    expect(districtAdapter.updateDistrictLayer).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [...districtAdapter.layer.layers, districtAdapter.layer.labelLayer],
      [
        ...(nextDistrict as typeof districtAdapter.layer).layers,
        (nextDistrict as typeof districtAdapter.layer).labelLayer,
      ],
    )
    expect(districtAdapter.setDistrictVisibility).toHaveBeenLastCalledWith(nextDistrict, false)
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('范围变化和容器变化只更新同一个Runtime而不重建MapView', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })
    const districtExtent = { xmin: 113.1, ymin: 22.9, xmax: 113.6, ymax: 23.4 }

    await wrapper.setProps({ resetExtent: districtExtent })
    resizeObservers[0]?.trigger()
    await nextTick()

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
    expect(runtime.resetView).toHaveBeenCalledWith(districtExtent)
    expect(runtime.resize).toHaveBeenCalled()
  })

  it('暴露骨架相机与底图切换能力', () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
      },
    })

    const exposed = wrapper.vm as unknown as Record<string, unknown>
    expect(Object.keys(exposed).sort()).toEqual(['flyTo', 'resetView', 'resize', 'switchBasemap'])
  })

  it('risk data and visibility changes replace the risk layer without rebuilding the Runtime', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
        selectedGridId: 'R001_C001',
      },
    })

    await wrapper.setProps({ gridCollection: nextGridCollection, gridVisible: false })
    await flushAsyncWork()

    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledTimes(2)
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenLastCalledWith(nextGridCollection, false)
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledOnce()
    expect(riskGridAdapter.updateRiskGridLayer).not.toHaveBeenCalled()
    expect(riskGridAdapter.setRiskGridVisibility).toHaveBeenCalledWith(riskGridAdapter.adapter, false)
    expect(selectedRiskGridAdapter.updateSelectedRiskGridLayer).toHaveBeenCalledWith(
      selectedRiskGridAdapter.adapter,
      nextGridCollection,
      'R001_C001',
      false,
    )
    expect(selectedRiskGridAdapter.setSelectedRiskGridVisibility).toHaveBeenCalledWith(
      selectedRiskGridAdapter.adapter,
      false,
    )

    await wrapper.setProps({ gridVisible: true })

    expect(selectedRiskGridAdapter.setSelectedRiskGridVisibility).toHaveBeenLastCalledWith(
      selectedRiskGridAdapter.adapter,
      true,
    )
    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('热点数据变化加载新图层并组合网格与热点显隐', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
        hotspotCollection,
        hotspotVisible: true,
      },
    })

    await wrapper.setProps({
      gridCollection: nextGridCollection,
      hotspotCollection: nextHotspotCollection,
      gridVisible: false,
      hotspotVisible: true,
    })
    await flushAsyncWork()

    const nextHotspot = hotspotAdapter.createHotspotLayer.mock.results[1]?.value
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledTimes(2)
    expect(hotspotAdapter.updateHotspotLayer).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [hotspotAdapter.adapter.layer],
      [(nextHotspot as typeof hotspotAdapter.adapter).layer],
    )
    expect(hotspotAdapter.setHotspotVisibility).toHaveBeenLastCalledWith(nextHotspot, false)

    await wrapper.setProps({ gridVisible: true, hotspotVisible: false })
    expect(hotspotAdapter.setHotspotVisibility).toHaveBeenLastCalledWith(nextHotspot, false)

    await wrapper.setProps({ hotspotVisible: true })
    expect(hotspotAdapter.setHotspotVisibility).toHaveBeenLastCalledWith(nextHotspot, true)
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledTimes(2)
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledTimes(2)
    expect(selectedRiskGridAdapter.createSelectedRiskGridLayer).toHaveBeenCalledOnce()
    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('changes selectedGridId on the existing highlight layer without rebuilding Runtime or base risk layer', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
        hotspotCollection,
        hotspotVisible: true,
        selectedGridId: 'R001_C002',
      },
    })

    await wrapper.setProps({ selectedGridId: 'R001_C001' })

    expect(selectedRiskGridAdapter.updateSelectedRiskGridLayer).toHaveBeenCalledWith(
      selectedRiskGridAdapter.adapter,
      gridCollection,
      'R001_C001',
      true,
    )
    expect(riskGridAdapter.createRiskGridLayer).toHaveBeenCalledOnce()
    expect(selectedRiskGridAdapter.createSelectedRiskGridLayer).toHaveBeenCalledOnce()
    expect(hotspotAdapter.createHotspotLayer).toHaveBeenCalledOnce()
    expect(hotspotAdapter.updateHotspotLayer).not.toHaveBeenCalled()
    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('updates one POI layer and keeps POI visibility independent from the risk grid', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: false,
        hotspotCollection,
        hotspotVisible: true,
        poiCollection,
        poiVisible: true,
      },
    })

    expect(poiAdapter.createPoiLayer).toHaveBeenCalledWith(poiCollection, true)

    await wrapper.setProps({ poiCollection: nextPoiCollection, poiVisible: false })
    await flushAsyncWork()

    const nextPoi = poiAdapter.createPoiLayer.mock.results[1]?.value
    expect(poiAdapter.createPoiLayer).toHaveBeenCalledTimes(2)
    expect(poiAdapter.updatePoiLayer).not.toHaveBeenCalled()
    expect(runtime.replaceOperationalLayers).toHaveBeenCalledWith(
      [poiAdapter.adapter.layer],
      [(nextPoi as typeof poiAdapter.adapter).layer],
    )
    expect(poiAdapter.setPoiVisibility).toHaveBeenLastCalledWith(nextPoi, false)

    await wrapper.setProps({ gridVisible: true, poiVisible: true })
    expect(poiAdapter.setPoiVisibility).toHaveBeenLastCalledWith(nextPoi, true)
    expect(poiAdapter.createPoiLayer).toHaveBeenCalledTimes(2)
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('忽略与当前风险层同业务前缀但已过期的MapGIS layer对象', async () => {
    const staleRiskLayer = { id: 'mosquito-risk-grids', visible: true }
    mapView.hitTest.mockReturnValue([{ layer: staleRiskLayer, graphic: { id: 'R001_C001' } }])
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
      },
    })
    const handler = mapView.on.mock.calls[0]?.[1] as ((event: { x: number; y: number }) => Promise<void>) | undefined

    await handler?.({ x: 20, y: 30 })

    expect(wrapper.emitted('select-grid')).toBeUndefined()
    wrapper.unmount()
  })

  it('uses MapGIS immediateClick and hitTest to emit one current risk grid id', async () => {
    mapView.hitTest.mockReturnValue([
      { layer: hotspotAdapter.layer, graphic: { id: 'hotspot-feature', attributes: { gridId: 'R001_C001' } } },
      { layer: riskGridAdapter.layer, graphic: { id: 'R001_C001', attributes: { gridId: 'R001_C001' } } },
      { layer: riskGridAdapter.layer, graphic: { id: 'R001_C001', attributes: { gridId: 'R001_C001' } } },
    ])
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
      },
    })

    const handler = mapView.on.mock.calls[0]?.[1] as ((event: { x: number; y: number }) => Promise<void>) | undefined
    expect(handler).toBeDefined()
    await handler?.({ x: 20, y: 30 })

    expect(mapView.on).toHaveBeenCalledWith(expect.any(String), handler)
    expect(mapView.on).toHaveBeenCalledWith('view-change', expect.any(Function))
    expect(mapView.hitTest).toHaveBeenCalledWith({ x: 20, y: 30 })
    expect(wrapper.emitted('select-grid')).toEqual([['R001_C001']])

    wrapper.unmount()
    expect(mapView.off).toHaveBeenCalledWith(expect.any(String), handler)
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('ignores blank results, hidden risk layers and ids absent from the current collection', async () => {
    mapView.hitTest.mockReturnValue([])
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
      },
    })
    const handler = mapView.on.mock.calls[0]?.[1] as ((event: { x: number; y: number }) => Promise<void>) | undefined

    await handler?.({ x: 20, y: 30 })
    expect(wrapper.emitted('select-grid')).toBeUndefined()

    await wrapper.setProps({ gridVisible: false })
    mapView.hitTest.mockReturnValue([{ layer: riskGridAdapter.layer, graphic: { id: 'R001_C001' } }])
    await handler?.({ x: 20, y: 30 })
    expect(mapView.hitTest).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('select-grid')).toBeUndefined()

    await wrapper.setProps({ gridVisible: true, gridCollection: nextGridCollection })
    await handler?.({ x: 20, y: 30 })
    expect(mapView.hitTest).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('select-grid')).toBeUndefined()
  })

  it('does not emit after an asynchronous hitTest resolves after Runtime destruction', async () => {
    let resolveHitTest!: (results: unknown[]) => void
    mapView.hitTest.mockReturnValue(new Promise<unknown[]>(resolve => { resolveHitTest = resolve }))
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        gridVisible: true,
      },
    })
    const handler = mapView.on.mock.calls[0]?.[1] as ((event: { x: number; y: number }) => Promise<void>) | undefined

    const pending = handler?.({ x: 20, y: 30 })
    wrapper.unmount()
    resolveHitTest([{ layer: riskGridAdapter.layer, graphic: { id: 'R001_C001' } }])
    await pending

    expect(wrapper.emitted('select-grid')).toBeUndefined()
  })

  it('selectedGridId变化不重建POI layer', async () => {
    const wrapper = mount(MapGisWebClientRiskRuntime, {
      props: {
        resetExtent: guangzhouExtent,
        districtBoundaries,
        districtVisible: true,
        gridCollection,
        hotspotCollection,
        poiCollection,
        selectedGridId: 'R001_C001',
      },
    })

    await wrapper.setProps({ selectedGridId: 'R001_C099' })

    expect(poiAdapter.createPoiLayer).toHaveBeenCalledOnce()
    expect(poiAdapter.updatePoiLayer).not.toHaveBeenCalled()
    expect(runtime.create).toHaveBeenCalledOnce()
  })
})
