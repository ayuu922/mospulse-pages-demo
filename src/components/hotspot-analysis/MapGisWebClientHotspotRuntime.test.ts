// @vitest-environment jsdom
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  MapGisHotspotGridCollection,
} from '@/map/mapGisHotspotRuntimeModel'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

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

vi.mock('@/map/mapGisWebClientRuntime', () => ({
  createMapGisWebClientRuntime: createRuntime,
}))

const districtAdapter = vi.hoisted(() => {
  const makeLayer = (id: string, visible = true) => ({
    id,
    visible,
    removeAll: vi.fn(),
    destroy: vi.fn(),
  })
  const district = {
    boundaryLayer: makeLayer('scene-district-boundaries'),
    labelLayer: makeLayer('scene-district-labels', false),
  }
  return {
    district,
    createSceneDistrictLayers: vi.fn(() => district),
    updateSceneDistrictLayers: vi.fn(),
    setSceneDistrictVisibility: vi.fn(),
  }
})

vi.mock('@/map/mapGisWebClientSceneDistrictAdapter', () => districtAdapter)

const config = {
  tokenKey: 'tk',
  tokenValue: 'test-token',
  spatialReferenceWkid: 4326,
  basemaps: {
    standard: { id: 'standard', label: '标准地图', layers: [] },
    imagery: { id: 'imagery', label: '影像地图', layers: [] },
  },
}

vi.mock('@/config/mapGisWebClient', () => ({
  resolveMapGisWebClientConfig: () => config,
}))

const layerAdapter = vi.hoisted(() => {
  const makeLayer = (id: string, visible = true) => ({
    id,
    visible,
    load: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn(),
  })
  const grid = { layer: makeLayer('hotspot-grid-0') }
  const selected = { layer: makeLayer('hotspot-selected-0', false), hasFeature: true }
  let sequence = 0
  return {
    grid,
    selected,
    createHotspotGridLayer: vi.fn((_collection: unknown, visible = true) => {
      sequence += 1
      if (sequence === 1) {
        grid.layer.visible = visible
        return grid
      }
      const next = { layer: makeLayer(`hotspot-grid-${sequence}`, visible) }
      return next
    }),
    createSelectedHotspotGridLayer: vi.fn(() => selected),
    updateSelectedHotspotGridLayer: vi.fn(),
    setHotspotGridVisibility: vi.fn(),
    setSelectedHotspotGridVisibility: vi.fn(),
    reset: () => { sequence = 0 },
  }
})

vi.mock('@/map/mapGisWebClientHotspotLayerAdapter', () => layerAdapter)

class FakeResizeObserver {
  observe = vi.fn()
  disconnect = vi.fn()

  constructor(private readonly callback: ResizeObserverCallback) {
    resizeObservers.push(this)
  }

  trigger() {
    this.callback([], this as unknown as ResizeObserver)
  }
}

const resizeObservers: FakeResizeObserver[] = []
vi.stubGlobal('ResizeObserver', FakeResizeObserver)

const mapView = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  hitTest: vi.fn(),
  toMap: vi.fn(),
}))

vi.mock('@/map/mapGisWebClientRuntime', () => ({
  createMapGisWebClientRuntime: createRuntime,
}))

import MapGisWebClientHotspotRuntime from './MapGisWebClientHotspotRuntime.vue'

const extent = { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }
const gridCollection: MapGisHotspotGridCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'G001',
    geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]] },
    properties: { gridId: 'G001', district: '天河区', fillColor: '#d95757' },
  }],
}
const districtBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.1, 23], [113.1, 23.1], [113, 23]]] },
    properties: { districtId: 'district-440106', districtName: '天河区' },
  }],
}

let operationalLayers: unknown[] = []
type MockViewHandler = (event?: { x?: number; y?: number }) => void | Promise<void>

let clickHandler: MockViewHandler | undefined
const viewHandlers = new Map<string, Set<(event?: { x?: number; y?: number }) => void>>()

function emitViewEvent(event: string) {
  viewHandlers.get(event)?.forEach(handler => handler())
}

function lastScaleEmission(wrapper: ReturnType<typeof mount>) {
  const emissions = wrapper.emitted('scale-change') ?? []
  return emissions.at(-1)?.[0] as { label: string; widthPx: number } | null | undefined
}

function setRuntimeContainerSize(wrapper: ReturnType<typeof mount>, width = 640, height = 438) {
  const element = wrapper.find('.mapgis-webclient-hotspot-runtime').element
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: height })
  resizeObservers.at(-1)?.trigger()
}

describe('MapGisWebClientHotspotRuntime', () => {
  beforeEach(() => {
    createRuntime.mockClear()
    Object.values(runtime).forEach((method) => method.mockClear())
    Object.values(layerAdapter).forEach((method) => {
      if (typeof method === 'function' && 'mockClear' in method) method.mockClear()
    })
    layerAdapter.reset()
    operationalLayers = []
    clickHandler = undefined
    resizeObservers.length = 0
    viewHandlers.clear()
    mapView.toMap.mockReset()
    mapView.on.mockImplementation((event: string, handler: MockViewHandler) => {
      const handlers = viewHandlers.get(event) ?? new Set()
      handlers.add(handler)
      viewHandlers.set(event, handlers)
      if (event.toLowerCase().includes('click')) clickHandler = handler
      return mapView
    })
    mapView.off.mockImplementation((event: string, handler: MockViewHandler) => {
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
    runtime.create.mockImplementation((options: { createOperationalLayers?: () => unknown[]; onMapViewReady?: (view: typeof mapView) => unknown }) => {
      operationalLayers = options.createOperationalLayers?.() ?? []
      options.onMapViewReady?.(mapView)
    })
  })

  it('把 WMTS 底图、热点格网、正式区县边界和选中层放入同一个 MapView', () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: {
        resetExtent: extent,
        gridCollection,
        districtBoundaries,
        selectedGridId: 'G001',
      },
    })
    const element = wrapper.find('.mapgis-webclient-hotspot-runtime').element as HTMLElement

    expect(element.id).toMatch(/^mapgis-webclient-hotspot-/u)
    expect(runtime.create).toHaveBeenCalledWith(expect.objectContaining({
      viewId: element.id,
      basemaps: config.basemaps,
      defaultBasemapId: 'standard',
      tokenKey: 'tk',
      tokenValue: 'test-token',
      spatialReferenceWkid: 4326,
      resetExtent: extent,
      createOperationalLayers: expect.any(Function),
      onMapViewReady: expect.any(Function),
    }))
    expect(operationalLayers).toEqual([
      layerAdapter.grid.layer,
      districtAdapter.district.boundaryLayer,
      layerAdapter.selected.layer,
    ])
    expect(districtAdapter.createSceneDistrictLayers).toHaveBeenCalledWith(districtBoundaries, true)

    wrapper.unmount()
    expect(runtime.destroy).toHaveBeenCalledOnce()
  })

  it('范围变化和手动复位只操作同一 MapView，不重新创建 runtime', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    const nextExtent = { xmin: 113, ymin: 23, xmax: 113.6, ymax: 23.4 }

    await wrapper.setProps({ resetExtent: nextExtent })
    await nextTick()

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.resetView).toHaveBeenCalledWith(nextExtent)
    ;(wrapper.vm as unknown as { resetView(): void }).resetView()
    expect(runtime.resetView).toHaveBeenLastCalledWith(nextExtent)
    wrapper.unmount()
  })

  it('复位范围变化后重新读取 MapView 比例尺', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.001, 23],
    }))
    setRuntimeContainerSize(wrapper)
    ;(wrapper.vm as unknown as { resize(): void }).resize()
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    expect(lastScaleEmission(wrapper)?.label).toBe('10 km')

    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.0005, 23],
    }))
    await wrapper.setProps({ resetExtent: { ...extent, xmax: 113.5 } })
    await new Promise<void>(resolve => setTimeout(resolve, 0))

    expect(runtime.resetView).toHaveBeenLastCalledWith({ ...extent, xmax: 113.5 })
    expect(lastScaleEmission(wrapper)?.label).toBe('5 km')
    wrapper.unmount()
  })

  it('季度或分析模式更新只替换同一 MapView 中的格网层并保持选中层', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries, selectedGridId: 'G001' },
    })
    const nextCollection = { ...gridCollection, contentSignature: 'next' }

    await wrapper.setProps({ gridCollection: nextCollection })
    await nextTick()
    await Promise.resolve()

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledWith(
      layerAdapter.grid.layer,
      expect.objectContaining({ id: 'hotspot-grid-2' }),
      { placement: 'business-bottom' },
    )
    expect(layerAdapter.updateSelectedHotspotGridLayer).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('图层显隐和选中变化只更新同一 MapView 的图层状态', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries, selectedGridId: 'G001' },
    })

    await wrapper.setProps({ gridVisible: false, districtVisible: false, selectedGridId: null })
    await nextTick()

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(layerAdapter.setHotspotGridVisibility).toHaveBeenCalledWith(layerAdapter.grid, false)
    expect(districtAdapter.setSceneDistrictVisibility).toHaveBeenCalledWith(
      districtAdapter.district,
      false,
    )
    expect(layerAdapter.setSelectedHotspotGridVisibility).toHaveBeenCalledWith(layerAdapter.selected, false)
    expect(layerAdapter.updateSelectedHotspotGridLayer).toHaveBeenCalledWith(
      layerAdapter.selected,
      gridCollection,
      null,
      false,
    )
    wrapper.unmount()
  })

  it('区县边界数据更新只更新正式边界图层，不重新挂载文字层', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    const nextBoundaries: SceneDistrictBoundaryCollectionVM = {
      ...districtBoundaries,
      features: [{
        ...districtBoundaries.features[0]!,
        properties: { districtId: 'district-440117', districtName: '从化区' },
      }],
    }

    await wrapper.setProps({ districtBoundaries: nextBoundaries })
    await nextTick()

    expect(districtAdapter.updateSceneDistrictLayers).toHaveBeenCalledWith(
      districtAdapter.district,
      nextBoundaries,
    )
    expect(runtime.replaceOperationalLayers).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('同一 MapView 的原生命中只选择热点格网，销毁时移除监听并销毁 runtime', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    mapView.hitTest.mockResolvedValue([{ layer: layerAdapter.grid.layer, graphic: { id: 'G001' } }])

    await clickHandler?.({ x: 10, y: 12 })
    expect(mapView.hitTest).toHaveBeenCalledWith({ x: 10, y: 12 })
    expect(wrapper.emitted('select-grid')).toEqual([['G001']])

    wrapper.unmount()
    expect(mapView.off).toHaveBeenCalled()
    expect(runtime.destroy).toHaveBeenCalledOnce()
  })

  it('根据 MapView.toMap 的实际地理距离发出比例尺，并随视图事件更新', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.001, 23],
    }))

    setRuntimeContainerSize(wrapper)
    ;(wrapper.vm as unknown as { resize(): void }).resize()
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    expect(wrapper.find('.mapgis-webclient-hotspot-runtime').element.clientWidth).toBe(640)
    expect(mapView.on).toHaveBeenCalledWith('view-change', expect.any(Function))
    expect(runtime.resize).toHaveBeenCalled()
    expect(mapView.toMap).toHaveBeenCalled()
    const firstScale = lastScaleEmission(wrapper)
    expect(firstScale?.label).toBe('10 km')
    expect(firstScale?.widthPx).toBeGreaterThan(90)

    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.0001, 23],
    }))
    emitViewEvent('zoom-end')
    await new Promise<void>(resolve => setTimeout(resolve, 0))

    const zoomedScale = lastScaleEmission(wrapper)
    expect(zoomedScale?.label).toBe('1 km')
    expect(zoomedScale?.widthPx).toBeGreaterThan(90)
    expect(zoomedScale?.widthPx).toBeLessThanOrEqual(100)
    wrapper.unmount()
  })

  it('MapView.toMap 无效时不发出静态假刻度，销毁时解绑比例尺事件', async () => {
    const wrapper = mount(MapGisWebClientHotspotRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    mapView.toMap.mockReturnValue(null)

    setRuntimeContainerSize(wrapper)
    ;(wrapper.vm as unknown as { resize(): void }).resize()
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    expect(lastScaleEmission(wrapper)).toBeNull()
    expect(lastScaleEmission(wrapper)).not.toEqual(expect.objectContaining({ label: '0　5　10 km' }))

    wrapper.unmount()
    expect(mapView.off).toHaveBeenCalledWith('view-change', expect.any(Function))
    expect(mapView.off).toHaveBeenCalledWith('zoom-end', expect.any(Function))
    expect(resizeObservers[0]?.disconnect).toHaveBeenCalledOnce()
  })
})
