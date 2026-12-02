// @vitest-environment jsdom
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapGisMicrohabitatGridCollection } from '@/map/mapGisMicrohabitatRuntimeModel'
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

const districtAdapter = vi.hoisted(() => {
  const makeLayer = (id: string, visible = true) => ({
    id,
    visible,
    removeAll: vi.fn(),
    destroy: vi.fn(),
  })
  const district = {
    boundaryLayer: makeLayer('microhabitat-district-boundaries'),
    labelLayer: makeLayer('microhabitat-district-labels', false),
  }
  return {
    district,
    createSceneDistrictLayers: vi.fn(() => district),
    updateSceneDistrictLayers: vi.fn(),
    setSceneDistrictVisibility: vi.fn(),
  }
})

vi.mock('@/map/mapGisWebClientSceneDistrictAdapter', () => districtAdapter)

const layerAdapter = vi.hoisted(() => {
  const makeLayer = (id: string, visible = true) => ({
    id,
    visible,
    load: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn(),
  })
  const grid = { layer: makeLayer('microhabitat-grid-0') }
  const selected = { layer: makeLayer('microhabitat-selected-0', false), hasFeature: true }
  let sequence = 0
  return {
    grid,
    selected,
    createMicrohabitatGridLayer: vi.fn((_collection: unknown, visible = true) => {
      sequence += 1
      if (sequence === 1) {
        grid.layer.visible = visible
        return grid
      }
      return { layer: makeLayer(`microhabitat-grid-${sequence}`, visible) }
    }),
    createSelectedMicrohabitatGridLayer: vi.fn(() => selected),
    updateSelectedMicrohabitatGridLayer: vi.fn(),
    setMicrohabitatGridVisibility: vi.fn(),
    setSelectedMicrohabitatGridVisibility: vi.fn(),
    reset: () => { sequence = 0 },
  }
})

vi.mock('@/map/mapGisWebClientMicrohabitatLayerAdapter', () => layerAdapter)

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

import MapGisWebClientMicrohabitatRuntime from './MapGisWebClientMicrohabitatRuntime.vue'

const extent = { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }
const gridCollection: MapGisMicrohabitatGridCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'G001',
    geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]] },
    properties: { gridId: 'G001', district: '天河区', fillColor: '#4f9187' },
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
const viewHandlers = new Map<string, Set<MockViewHandler>>()

function setRuntimeContainerSize(wrapper: ReturnType<typeof mount>, width = 640, height = 438) {
  const element = wrapper.find('.mapgis-webclient-microhabitat-runtime').element
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: height })
  resizeObservers.at(-1)?.trigger()
}

function lastScaleEmission(wrapper: ReturnType<typeof mount>) {
  const emissions = wrapper.emitted('scale-change') ?? []
  return emissions.at(-1)?.[0] as { label: string; widthPx: number } | null | undefined
}

describe('MapGisWebClientMicrohabitatRuntime', () => {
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
    mapView.hitTest.mockReset()
    mapView.toMap.mockReset()
    mapView.on.mockImplementation((event: string, handler: MockViewHandler) => {
      const handlers = viewHandlers.get(event) ?? new Set<MockViewHandler>()
      handlers.add(handler)
      viewHandlers.set(event, handlers)
      if (event.toLowerCase().includes('click')) clickHandler = handler
      return mapView
    })
    mapView.off.mockImplementation((event: string, handler: MockViewHandler) => {
      viewHandlers.get(event)?.delete(handler)
    })
    Object.defineProperty(window, 'requestAnimationFrame', { configurable: true, value: undefined })
    Object.defineProperty(window, 'cancelAnimationFrame', { configurable: true, value: undefined })
    runtime.create.mockImplementation((options: { createOperationalLayers?: () => unknown[]; onMapViewReady?: (view: typeof mapView) => unknown }) => {
      operationalLayers = options.createOperationalLayers?.() ?? []
      options.onMapViewReady?.(mapView)
    })
  })

  it('把 WMTS 底图、微生境网格、正式区县边界和选中层放入同一个 MapView', () => {
    const wrapper = mount(MapGisWebClientMicrohabitatRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries, selectedGridId: 'G001' },
    })
    const element = wrapper.find('.mapgis-webclient-microhabitat-runtime').element

    expect(element.id).toMatch(/^mapgis-webclient-microhabitat-/u)
    expect(runtime.create).toHaveBeenCalledWith(expect.objectContaining({
      viewId: element.id,
      basemaps: config.basemaps,
      defaultBasemapId: 'standard',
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
    expect(districtAdapter.district.labelLayer.removeAll).toHaveBeenCalled()
    expect(districtAdapter.district.labelLayer.visible).toBe(false)

    wrapper.unmount()
    expect(runtime.destroy).toHaveBeenCalledOnce()
  })

  it('同一 MapView 中只选择主导驱动因素网格，并在数据变化时替换网格层', async () => {
    const wrapper = mount(MapGisWebClientMicrohabitatRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    mapView.hitTest.mockResolvedValue([{ layer: layerAdapter.grid.layer, graphic: { id: 'G001' } }])

    await clickHandler?.({ x: 10, y: 12 })
    expect(mapView.hitTest).toHaveBeenCalledWith({ x: 10, y: 12 })
    expect(wrapper.emitted('select-grid')).toEqual([['G001']])

    await wrapper.setProps({ gridCollection: { ...gridCollection, contentSignature: 'next' } })
    await nextTick()
    await Promise.resolve()

    expect(createRuntime).toHaveBeenCalledOnce()
    expect(runtime.replaceOperationalLayer).toHaveBeenCalledWith(
      layerAdapter.grid.layer,
      expect.objectContaining({ id: 'microhabitat-grid-2' }),
      { placement: 'business-bottom' },
    )
    expect(layerAdapter.updateSelectedMicrohabitatGridLayer).toHaveBeenCalled()

    wrapper.unmount()
    expect(mapView.off).toHaveBeenCalled()
  })

  it('按 MapView.toMap 的实际距离发出比例尺，不显示静态假刻度', async () => {
    const wrapper = mount(MapGisWebClientMicrohabitatRuntime, {
      props: { resetExtent: extent, gridCollection, districtBoundaries },
    })
    mapView.toMap.mockImplementation(({ x }: { x: number }) => ({
      coordinates: [113 + (x - 14) * 0.001, 23],
    }))

    setRuntimeContainerSize(wrapper)
    ;(wrapper.vm as unknown as { resize(): void }).resize()
    await new Promise<void>(resolve => setTimeout(resolve, 0))

    expect(lastScaleEmission(wrapper)?.label).toBe('10 km')
    expect(lastScaleEmission(wrapper)?.widthPx).toBeGreaterThan(90)
    wrapper.unmount()
  })
})
