import { describe, expect, it, vi } from 'vitest'
import type { MapGisWebClientBasemapConfig } from '@/config/mapGisWebClient'
import type { DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { DashboardRuntimeGridCollection } from './mapGisDashboardRuntimeModel'

const sdk = vi.hoisted(() => {
  class FakeValueObject {
    constructor(public readonly options: Record<string, unknown>) {}
  }

  class FakeMap {
    static instances: FakeMap[] = []
    basemap: unknown
    layers: unknown[] = []
    constructor(options: Record<string, unknown>) {
      this.basemap = options.basemap
      FakeMap.instances.push(this)
    }
    add = vi.fn((layer: unknown) => this.layers.push(layer))
    remove = vi.fn((layer: unknown) => { this.layers = this.layers.filter((item) => item !== layer) })
  }

  class FakeMapView {
    static instances: FakeMapView[] = []
    handlers = new Map<string, Set<(event?: unknown) => void>>()
    goTo = vi.fn(async (_target?: unknown, _options?: unknown) => true)
    flyTo = vi.fn()
    hitTest = vi.fn((): Array<{ layer?: unknown; graphic?: { id?: string; attributes?: Record<string, unknown>; properties?: Record<string, unknown> } }> => [])
    takeScreenshot = vi.fn(async () => ({ dataUrl: 'data:image/png;base64,AA==' }))
    destroy = vi.fn()
    constructor(public readonly options: Record<string, unknown>) { FakeMapView.instances.push(this) }
    on = vi.fn((event: string, handler: (event?: unknown) => void) => {
      const handlers = this.handlers.get(event) ?? new Set<(event?: unknown) => void>()
      handlers.add(handler)
      this.handlers.set(event, handlers)
      return this
    })
    off = vi.fn((event: string, handler: (event?: unknown) => void) => {
      this.handlers.get(event)?.delete(handler)
      return this
    })
    emit(event: string, payload?: unknown) {
      this.handlers.get(event)?.forEach((handler) => handler(payload))
    }
  }

  class FakeWMTSLayer extends FakeValueObject {
    static instances: FakeWMTSLayer[] = []
    static loads: Array<Promise<unknown>> = []
    loaded = false
    loadStatus = 'not-loaded'
    loadError: unknown = null
    load = vi.fn(() => FakeWMTSLayer.loads.shift() ?? Promise.resolve(this))
    constructor(options: Record<string, unknown>) { super(options); FakeWMTSLayer.instances.push(this) }
  }

  return {
    FakeMap,
    FakeMapView,
    FakeWMTSLayer,
    FakeBasemap: class extends FakeValueObject {},
    FakeCollection: class extends Array<unknown> {
      constructor(items: unknown[] = []) { super(...items) }
    },
    FakeExtent: class extends FakeValueObject {},
    FakePoint: class extends FakeValueObject {},
    FakeSpatialReference: class extends FakeValueObject {},
  }
})

const adapterSdk = vi.hoisted(() => {
  const riskLayer = { id: 'dashboard-risk-grids' }
  return {
    riskLayer,
    adapter: {
      riskLayer,
      selectedGridLayer: { id: 'selected-grid' },
      selectedPoiLayer: { id: 'selected-poi' },
      selectedGridFeatureCount: 0,
      selectedPoiFeatureCount: 0,
      destroy: vi.fn(),
    },
    create: vi.fn(),
    updateRisk: vi.fn(async () => {}),
    updateGrid: vi.fn(),
    updatePoi: vi.fn(),
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Basemap: sdk.FakeBasemap,
  Collection: sdk.FakeCollection,
  Extent: sdk.FakeExtent,
  Map: sdk.FakeMap,
  Point: sdk.FakePoint,
  SpatialReference: sdk.FakeSpatialReference,
  ViewEventType: { loaded: 'loaded', immediateClick: 'immediate-click', resize: 'resize' },
  PictureFormat: { PNG: 'png', JPEG: 'jpeg' },
  WMTSLayer: sdk.FakeWMTSLayer,
}))

vi.mock('@mapgis/webclient-mapboxgl-plugin', () => ({ MapView: sdk.FakeMapView }))
vi.mock('./mapGisDashboardLayerAdapter', () => ({
  createDashboardLayerAdapter: adapterSdk.create,
  updateDashboardRiskLayer: adapterSdk.updateRisk,
  updateDashboardSelectedGrid: adapterSdk.updateGrid,
  updateDashboardSelectedPoi: adapterSdk.updatePoi,
}))

import { createMapGisDashboardRuntime } from './mapGisDashboardRuntime'

const basemap: MapGisWebClientBasemapConfig = {
  id: 'standard',
  label: '标准地图',
  layers: [{ id: 'wmts', url: 'https://example.test/wmts' }],
}

const collection: DashboardRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'grid-1',
    geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] },
    properties: {
      gridId: 'grid-1', districtId: 'district-440106', districtName: '天河区', riskValue: 1.5,
      riskLevel: 2, gistarClass: 'hotspot_95', formalHotspot: false,
    },
  }],
}

const multiPolygonCollection: DashboardRuntimeGridCollection = {
  ...collection,
  features: [{
    ...collection.features[0]!,
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [[[112, 22], [112.2, 22], [112.2, 22.2], [112, 22.2], [112, 22]]],
        [[[113.8, 23.8], [114, 23.8], [114, 24], [113.8, 24], [113.8, 23.8]]],
      ],
    },
  }],
}

const invalidGeometryCollection: DashboardRuntimeGridCollection = {
  ...collection,
  features: [{
    ...collection.features[0]!,
    geometry: { type: 'Polygon', coordinates: [] },
  }],
}

const poi: DashboardPoiVM = {
  poiId: 'poi-1', name: '天河医院', poiType: 'hospital', longitude: 113.01, latitude: 23.01,
  districtId: 'district-440106', districtName: '天河区', gridId: 'grid-1',
}

function options(onStateChange = vi.fn()) {
  return {
    viewId: 'dashboard-map', basemap, tokenKey: 'tk', tokenValue: 'token', spatialReferenceWkid: 4326,
    resetExtent: { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }, collection, mode: 'risk-level' as const,
    selectedGridId: null, selectedPoi: null, onStateChange,
  }
}

function resetFakes() {
  sdk.FakeMap.instances.length = 0
  sdk.FakeMapView.instances.length = 0
  sdk.FakeWMTSLayer.instances.length = 0
  sdk.FakeWMTSLayer.loads.length = 0
  adapterSdk.create.mockReset()
  adapterSdk.updateRisk.mockReset()
  adapterSdk.updateRisk.mockResolvedValue(undefined)
  adapterSdk.updateGrid.mockReset()
  adapterSdk.updatePoi.mockReset()
  adapterSdk.adapter.destroy.mockReset()
  adapterSdk.create.mockReturnValue(adapterSdk.adapter)
}

describe('mapGisDashboardRuntime', () => {
  it('creates one Map/MapView, waits for loaded, keeps business layers on WMTS degradation, and captures PNG', async () => {
    resetFakes()
    const stateChange = vi.fn()
    const runtime = createMapGisDashboardRuntime()
    const createPromise = runtime.create(options(stateChange))
    const view = sdk.FakeMapView.instances[0]
    if (!view) throw new Error('view not created')
    view.emit('loaded')
    await createPromise

    expect(sdk.FakeMap.instances).toHaveLength(1)
    expect(sdk.FakeMapView.instances).toHaveLength(1)
    expect(view.options.viewId).toBe('dashboard-map')
    expect(adapterSdk.create).toHaveBeenCalledOnce()
    expect(sdk.FakeMap.instances[0]?.layers).toHaveLength(3)
    expect(stateChange.mock.calls.map(([state]) => state)).toEqual(['creating', 'ready'])

    const screenshot = await runtime.capturePng()
    expect(screenshot.type).toBe('image/png')
    expect(view.takeScreenshot).toHaveBeenCalledWith({ format: 'png', isDownload: false })
    runtime.destroy()
    expect(view.destroy).toHaveBeenCalledOnce()
    expect(adapterSdk.adapter.destroy).toHaveBeenCalledOnce()
  })

  it('reports degraded WMTS without hiding business layers', async () => {
    resetFakes()
    sdk.FakeWMTSLayer.loads.push(Promise.reject(new Error('wmts offline')))
    const stateChange = vi.fn()
    const runtime = createMapGisDashboardRuntime()
    const createPromise = runtime.create(options(stateChange))
    const view = sdk.FakeMapView.instances[0]
    if (!view) throw new Error('view not created')
    view.emit('loaded')
    await createPromise
    expect(stateChange.mock.calls.map(([state]) => state)).toEqual(['creating', 'degraded'])
    expect(sdk.FakeMap.instances[0]?.layers).toHaveLength(3)
  })

  it('forwards async updates, selected layers, public goTo actions, and filters hitTest to current risk layer', async () => {
    resetFakes()
    const onGridSelected = vi.fn()
    const runtime = createMapGisDashboardRuntime()
    const createPromise = runtime.create({ ...options(), onGridSelected })
    const view = sdk.FakeMapView.instances[0]
    if (!view) throw new Error('view not created')
    view.emit('loaded')
    await createPromise
    const mapAdapter = adapterSdk.adapter

    await runtime.updateGridCollection(collection)
    await runtime.setMode('hotspot')
    runtime.setSelectedGrid('grid-1')
    runtime.setSelectedPoi(poi)
    expect(adapterSdk.updateRisk).toHaveBeenCalledTimes(3)
    expect(adapterSdk.updateGrid).toHaveBeenCalledWith(mapAdapter, collection, 'grid-1')
    expect(adapterSdk.updatePoi).toHaveBeenCalledWith(mapAdapter, poi)

    view.hitTest.mockReturnValue([
      { layer: { id: 'other-layer' }, graphic: { id: 'grid-1' } },
      { layer: mapAdapter.riskLayer, graphic: { attributes: { gridId: 'grid-1' } } },
    ])
    view.emit('immediate-click', { x: 10, y: 20 })
    await Promise.resolve()
    expect(onGridSelected).toHaveBeenCalledWith('grid-1')

    await runtime.locateGrid('grid-1')
    await runtime.applyMapTool('zoom-in')
    await runtime.applyMapTool('zoom-out')
    await runtime.applyMapTool('fit')
    await runtime.resetView()
    expect(view.goTo).toHaveBeenCalled()
    expect(sdk.FakeMapView.instances).toHaveLength(1)
    runtime.destroy()
  })

  it('locates a polygon by its center at zoom 10 and keeps subsequent zoom actions relative to 10', async () => {
    resetFakes()
    const runtime = createMapGisDashboardRuntime()
    const createPromise = runtime.create(options())
    const view = sdk.FakeMapView.instances[0]
    if (!view) throw new Error('view not created')
    view.emit('loaded')
    await createPromise
    view.goTo.mockClear()

    await expect(runtime.locateGrid('grid-1')).resolves.toBe(true)
    const locateCall = view.goTo.mock.calls[0]?.[0] as { center?: { options?: Record<string, unknown> }; target?: unknown; zoom?: number }
    expect(locateCall.target).toBeUndefined()
    expect(locateCall.zoom).toBe(10)
    const polygonCenter = locateCall.center?.options?.coordinates as number[]
    expect(polygonCenter[0]).toBeCloseTo(113.005, 10)
    expect(polygonCenter[1]).toBeCloseTo(23.005, 10)

    await runtime.applyMapTool('zoom-in')
    expect(view.goTo).toHaveBeenLastCalledWith({ zoom: 11 })
    await runtime.locateGrid('grid-1')
    await runtime.applyMapTool('zoom-out')
    expect(view.goTo).toHaveBeenLastCalledWith({ zoom: 9 })
    runtime.destroy()
  })

  it('locates a finite MultiPolygon center and leaves the camera unchanged for missing or invalid grids', async () => {
    resetFakes()
    const runtime = createMapGisDashboardRuntime()
    const createPromise = runtime.create({ ...options(), collection: multiPolygonCollection })
    const view = sdk.FakeMapView.instances[0]
    if (!view) throw new Error('view not created')
    view.emit('loaded')
    await createPromise
    view.goTo.mockClear()

    await expect(runtime.locateGrid('grid-1')).resolves.toBe(true)
    const multiPolygonCall = view.goTo.mock.calls[0]?.[0] as { center?: { options?: Record<string, unknown> }; target?: unknown; zoom?: number }
    expect(multiPolygonCall.target).toBeUndefined()
    expect(multiPolygonCall.zoom).toBe(10)
    expect(multiPolygonCall.center?.options?.coordinates).toEqual([113, 23])

    view.goTo.mockClear()
    await expect(runtime.locateGrid('missing-grid')).resolves.toBe(false)
    expect(view.goTo).not.toHaveBeenCalled()
    runtime.destroy()

    resetFakes()
    const invalidRuntime = createMapGisDashboardRuntime()
    const invalidCreatePromise = invalidRuntime.create({ ...options(), collection: invalidGeometryCollection })
    const invalidView = sdk.FakeMapView.instances[0]
    if (!invalidView) throw new Error('invalid view not created')
    invalidView.emit('loaded')
    await invalidCreatePromise
    invalidView.goTo.mockClear()
    await expect(invalidRuntime.locateGrid('grid-1')).resolves.toBe(false)
    expect(invalidView.goTo).not.toHaveBeenCalled()
    invalidRuntime.destroy()
  })

  it('does not issue an imperative resize command and ignores late updates after destroy', async () => {
    resetFakes()
    const pending = deferred<void>()
    adapterSdk.updateRisk.mockResolvedValueOnce(undefined).mockReturnValueOnce(pending.promise)
    const runtime = createMapGisDashboardRuntime()
    const createPromise = runtime.create(options())
    const view = sdk.FakeMapView.instances[0]
    if (!view) throw new Error('view not created')
    view.emit('loaded')
    await createPromise
    const update = runtime.updateGridCollection(collection)
    runtime.destroy()
    view.emit('resize')
    pending.resolve()
    await update
    expect(adapterSdk.adapter.destroy).toHaveBeenCalledOnce()
    expect(view).not.toHaveProperty('resize')
  })
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => { resolve = resolvePromise })
  return { promise, resolve }
}
