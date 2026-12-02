import { describe, expect, it, vi } from 'vitest'
import type { MapGisWebClientBasemapConfig } from '@/config/mapGisWebClient'
import type { DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { DashboardRuntimeGridCollection } from './mapGisDashboardRuntimeModel'
import {
  createMapGisCesiumDashboardRuntime,
  ensureCesiumWidgetStylesheet,
} from './mapGisCesiumDashboardRuntime'

class FakeValueObject {
  constructor(public readonly options: Record<string, unknown> = {}) {}
}

class FakeColor {
  constructor(
    public readonly red: number,
    public readonly green: number,
    public readonly blue: number,
    public readonly alpha = 1,
  ) {}
}

class FakeFeature extends FakeValueObject {
  readonly id = String(this.options.id)
  readonly attributes = (this.options.attributes ?? {}) as Record<string, unknown>
  readonly geometry = this.options.geometry
  readonly symbol = this.options.symbol
}

class FakeGraphicsLayer {
  readonly graphics: unknown[] = []
  readonly id: string
  visible = true

  constructor(options: Record<string, unknown> = {}) {
    this.id = String(options.id ?? '')
  }

  add(graphic: unknown) {
    this.graphics.push(graphic)
  }

  removeAll() {
    this.graphics.length = 0
  }
}

class FakeMap {
  static instances: FakeMap[] = []
  readonly layers: unknown[] = []

  constructor(public readonly options: Record<string, unknown> = {}) {
    FakeMap.instances.push(this)
  }

  add(layer: unknown) {
    this.layers.push(layer)
  }

  remove(layer: unknown) {
    const index = this.layers.indexOf(layer)
    if (index >= 0) this.layers.splice(index, 1)
  }
}

class FakeSceneView {
  static instances: FakeSceneView[] = []
  readonly handlers = new Map<string, Set<(event?: unknown) => void>>()
  zoom = 8
  readonly goTo = vi.fn(async (target?: unknown, _options?: unknown) => {
    if (target && typeof target === 'object' && 'zoom' in target) {
      const nextZoom = (target as { zoom?: unknown }).zoom
      if (typeof nextZoom === 'number') this.zoom = nextZoom
    }
    return true
  })
  readonly hitTest = vi.fn(async () => [] as Array<{ layer?: unknown; graphic?: { id?: string; attributes?: Record<string, unknown> } }>)
  readonly takeScreenshot = vi.fn(async () => ({ dataUrl: 'data:image/png;base64,AA==' }))
  readonly resize = vi.fn()
  readonly destroy = vi.fn()
  loaded = false

  constructor(public readonly options: Record<string, unknown> = {}) {
    if (typeof options.zoom === 'number') this.zoom = options.zoom
    FakeSceneView.instances.push(this)
  }

  on(event: string, handler: (event?: unknown) => void) {
    const handlers = this.handlers.get(event) ?? new Set<(event?: unknown) => void>()
    handlers.add(handler)
    this.handlers.set(event, handlers)
    return this
  }

  off(event: string, handler: (event?: unknown) => void) {
    this.handlers.get(event)?.delete(handler)
    return this
  }

  emit(event: string, payload?: unknown) {
    this.loaded = event === 'loaded' ? true : this.loaded
    this.handlers.get(event)?.forEach((handler) => handler(payload))
  }
}

class FakeWMTSLayer extends FakeValueObject {
  static instances: FakeWMTSLayer[] = []
  static nextLoadError: Error | null = null
  readonly load = vi.fn(async () => {
    if (FakeWMTSLayer.nextLoadError) throw FakeWMTSLayer.nextLoadError
    this.loaded = true
    return this
  })
  loaded = false
  loadStatus = 'not-loaded'
  loadError: unknown = null

  constructor(options: Record<string, unknown> = {}) {
    super(options)
    FakeWMTSLayer.instances.push(this)
  }
}

const sdk = {
  Map: FakeMap,
  Basemap: class extends FakeValueObject {},
  Collection: class extends Array<unknown> {
    constructor(items: unknown[] = []) { super(...items) }
  },
  Extent: class extends FakeValueObject {},
  Point: class extends FakeValueObject {},
  Polygon: class extends FakeValueObject {},
  MultiPolygon: class extends FakeValueObject {},
  SpatialReference: class extends FakeValueObject {},
  Feature: FakeFeature,
  GraphicsLayer: FakeGraphicsLayer,
  Color: FakeColor,
  ColorMaterial: class extends FakeValueObject {},
  ExtrudeSymbol3DLayer: class extends FakeValueObject {},
  PolygonSymbol3D: class extends FakeValueObject {},
  SimpleMarkerSymbol: class extends FakeValueObject {},
  SimpleLineSymbol: class extends FakeValueObject {},
  WMTSLayer: FakeWMTSLayer,
  SceneView: FakeSceneView,
  ViewEventType: { loaded: 'loaded', immediateClick: 'immediate-click', resize: 'resize' },
  PictureFormat: { PNG: 'png' },
}

const basemap: MapGisWebClientBasemapConfig = {
  id: 'standard',
  label: '标准地图',
  layers: [{ id: 'wmts', url: 'https://example.test/wmts' }],
}

const collection: DashboardRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'grid-1',
      geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] },
      properties: {
        gridId: 'grid-1', districtId: 'district-440106', districtName: '天河区', riskValue: 1.5,
        riskLevel: 2, gistarClass: 'hotspot_95', formalHotspot: false,
      },
    },
    {
      type: 'Feature',
      id: 'grid-2',
      geometry: { type: 'MultiPolygon', coordinates: [[[[113.1, 23.1], [113.11, 23.1], [113.11, 23.11], [113.1, 23.11], [113.1, 23.1]]]] },
      properties: {
        gridId: 'grid-2', districtId: 'district-440105', districtName: '海珠区', riskValue: 3.5,
        riskLevel: 4, gistarClass: 'not_significant', formalHotspot: false,
      },
    },
  ],
}

const poi: DashboardPoiVM = {
  poiId: 'poi-1', name: '天河医院', poiType: 'hospital', longitude: 113.02, latitude: 23.02,
  districtId: 'district-440106', districtName: '天河区', gridId: 'grid-1',
}

function runtimeOptions(onStateChange = vi.fn(), onGridSelected = vi.fn()) {
  return {
    viewId: 'homepage-map', basemap, tokenKey: 'tk', tokenValue: 'token', spatialReferenceWkid: 4326,
    resetExtent: { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }, collection, mode: 'risk-level' as const,
    selectedGridId: null, selectedPoi: null, onStateChange, onGridSelected,
  }
}

function resetFakes() {
  FakeMap.instances.length = 0
  FakeSceneView.instances.length = 0
  FakeWMTSLayer.instances.length = 0
  FakeWMTSLayer.nextLoadError = null
}

async function createReadyRuntime(options = runtimeOptions()) {
  const loader = vi.fn(async ({ assetBaseUrl }: { assetBaseUrl: string }) => {
    expect(assetBaseUrl).toBe('/cesium/')
    return sdk
  })
  const runtime = createMapGisCesiumDashboardRuntime({ loadSdk: loader })
  const createPromise = runtime.create(options)
  await vi.waitFor(() => expect(FakeSceneView.instances).toHaveLength(1))
  const view = FakeSceneView.instances[0]
  if (!view) throw new Error('view not created')
  view.emit('loaded')
  await createPromise
  return { runtime, view, loader }
}

describe('mapGisCesiumDashboardRuntime', () => {
  it('mounts the Cesium widget stylesheet only once', () => {
    document.head.innerHTML = ''

    ensureCesiumWidgetStylesheet('/cesium/')
    ensureCesiumWidgetStylesheet('/cesium/')

    const links = document.head.querySelectorAll<HTMLLinkElement>('#mospulse-cesium-widgets-css')
    expect(links).toHaveLength(1)
    expect(links[0]?.href).toContain('/cesium/Widgets/widgets.css')
  })

  it('lazy-loads Cesium, renders the full grid, forwards selection, updates in place, runs tools, exports, resizes, and destroys', async () => {
    resetFakes()
    const stateChange = vi.fn()
    const onGridSelected = vi.fn()
    const { runtime, view, loader } = await createReadyRuntime(runtimeOptions(stateChange, onGridSelected))
    const map = FakeMap.instances[0]
    if (!map) throw new Error('map not created')

    expect(loader).toHaveBeenCalledOnce()
    expect(runtime.runtimeKind).toBe('cesium')
    expect(map.layers).toHaveLength(3)
    expect(map.layers.map((layer) => (layer as FakeGraphicsLayer).id)).toEqual([
      'mospulse-dashboard-risk-grids',
      'mospulse-dashboard-selected-grid',
      'mospulse-dashboard-selected-poi',
    ])
    expect((map.layers[0] as FakeGraphicsLayer).graphics).toHaveLength(2)
    expect(stateChange.mock.calls.map(([state]) => state)).toEqual(['creating', 'ready'])
    expect(view.options).toMatchObject({ initialGoTo: false, logoScale: 1, heading: 0, tilt: 0 })
    expect(view.goTo.mock.calls[0]?.[1]).toMatchObject({
      animate: false,
      orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 },
    })

    const riskLayer = map.layers[0]
    view.hitTest.mockResolvedValue([{ layer: riskLayer, graphic: { id: 'grid-2' } }])
    view.emit('immediate-click', { x: 120, y: 180 })
    await vi.waitFor(() => expect(onGridSelected).toHaveBeenCalledWith('grid-2'))

    runtime.setSelectedGrid('grid-1')
    runtime.setSelectedPoi(poi)
    expect((map.layers[1] as FakeGraphicsLayer).graphics).toHaveLength(1)
    expect((map.layers[2] as FakeGraphicsLayer).graphics).toHaveLength(1)

    await runtime.updateGridCollection({ ...collection, features: [collection.features[0]!] })
    expect((map.layers[0] as FakeGraphicsLayer).graphics).toHaveLength(1)

    await runtime.applyMapTool('zoom-in')
    await runtime.resetView()
    expect(await runtime.locateGrid('grid-1')).toBe(true)
    expect(view.zoom).toBe(10)
    expect(view.goTo.mock.calls[view.goTo.mock.calls.length - 1]?.[0]).toMatchObject({ zoom: 10 })
    expect(view.goTo).toHaveBeenCalled()
    expect(await runtime.locateGrid('missing-grid')).toBe(false)

    const screenshot = await runtime.capturePng()
    expect(screenshot).toBeInstanceOf(Blob)
    expect(screenshot.size).toBeGreaterThan(0)
    expect(view.takeScreenshot).toHaveBeenCalledWith({ format: 'png', isDownload: false })

    runtime.resize()
    expect(view.resize).toHaveBeenCalledOnce()
    runtime.destroy()
    expect(view.destroy).toHaveBeenCalledOnce()
    expect(view.handlers.get('immediate-click')?.size ?? 0).toBe(0)
    expect(view.handlers.get('resize')?.size ?? 0).toBe(0)
  })

  it('keeps business layers and reports degraded when WMTS loading fails', async () => {
    resetFakes()
    FakeWMTSLayer.nextLoadError = new Error('wmts offline')
    const stateChange = vi.fn()
    const { runtime, view } = await createReadyRuntime(runtimeOptions(stateChange))

    expect(view).toBeDefined()
    expect(stateChange.mock.calls.map(([state]) => state)).toEqual(['creating', 'degraded'])
    expect(FakeMap.instances[0]?.layers).toHaveLength(3)
    runtime.destroy()
  })

  it('reports a clear error when the Cesium loader cannot initialize', async () => {
    resetFakes()
    const stateChange = vi.fn()
    const runtime = createMapGisCesiumDashboardRuntime({
      loadSdk: async () => { throw new Error('Cesium module unavailable') },
    })

    await expect(runtime.create(runtimeOptions(stateChange))).rejects.toThrow('Cesium')
    expect(stateChange.mock.calls.map(([state]) => state)).toEqual(['creating', 'error'])
  })
})
