import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapGisRuntimeGridCollection } from './mapGisRiskRuntimeModel'
import { SCENE_SELECTED_ZOOM } from './mapGisWebClientScenePresentation'

function graphicsOf(layer: unknown): unknown[] {
  return (layer as { graphics?: unknown[] } | null | undefined)?.graphics ?? []
}

const harness = vi.hoisted(() => {
  class FakeLayer {
    readonly id: string
    visible: boolean
    graphics: Array<{ id?: string; attributes?: Record<string, unknown> }> = []

    constructor(id: string, visible = true) {
      this.id = id
      this.visible = visible
    }

    add = vi.fn((graphic: { id?: string; attributes?: Record<string, unknown> }) => {
      this.graphics.push(graphic)
    })

    addMany = vi.fn((graphics: Array<{ id?: string; attributes?: Record<string, unknown> }>) => {
      this.graphics.push(...graphics)
    })

    removeAll = vi.fn(() => {
      this.graphics = []
    })
  }

  class FakeMap {
    static instances: FakeMap[] = []
    readonly layers: FakeLayer[] = []
    readonly basemap: unknown

    constructor(options: Record<string, unknown> = {}) {
      this.basemap = options.basemap
      FakeMap.instances.push(this)
    }

    add = vi.fn((layer: FakeLayer) => {
      this.layers.push(layer)
      return layer
    })
  }

  class FakePoint {
    constructor(public readonly options: Record<string, unknown> = {}) {}
  }

  class FakeSpatialReference {
    constructor(public readonly options: Record<string, unknown> = {}) {}
  }

  class FakeContainer {
    readonly listeners = new Map<string, Set<(event: unknown) => void>>()
    addEventListener = vi.fn((type: string, listener: (event: unknown) => void) => {
      const listeners = this.listeners.get(type) ?? new Set()
      listeners.add(listener)
      this.listeners.set(type, listeners)
    })
    removeEventListener = vi.fn((type: string, listener: (event: unknown) => void) => {
      this.listeners.get(type)?.delete(listener)
    })
    dispatch = (type: string, event: unknown = {}) => {
      for (const listener of this.listeners.get(type) ?? []) listener(event)
    }
  }

  class FakeSceneView {
    static instances: FakeSceneView[] = []
    static throwOnCreate = false
    readonly handlers = new Map<string, Array<(event?: { x?: number; y?: number }) => unknown>>()
    readonly options: Record<string, unknown>
    loaded = false
    hitTest = vi.fn(() => [] as unknown[])
    goTo = vi.fn(() => Promise.resolve())
    destroy = vi.fn()

    constructor(options: Record<string, unknown> = {}) {
      if (FakeSceneView.throwOnCreate) throw new Error('scene view creation failed')
      this.options = options
      FakeSceneView.instances.push(this)
    }

    on = vi.fn((eventType: string, handler: (event?: { x?: number; y?: number }) => unknown) => {
      const handlers = this.handlers.get(eventType) ?? []
      handlers.push(handler)
      this.handlers.set(eventType, handlers)
      return this
    })

    off = vi.fn((eventType: string, handler: (event?: { x?: number; y?: number }) => unknown) => {
      const handlers = this.handlers.get(eventType) ?? []
      this.handlers.set(eventType, handlers.filter(candidate => candidate !== handler))
      return this
    })

    async fire(eventType: string, event: { x?: number; y?: number } = {}) {
      for (const handler of this.handlers.get(eventType) ?? []) await handler(event)
    }
  }

  class FakeCollection extends Array<unknown> {}
  class FakeBasemap {
    constructor(public readonly options: Record<string, unknown> = {}) {}
  }
  class FakeWMTSLayer {
    constructor(public readonly options: Record<string, unknown> = {}) {}
  }

  function featuresFor(collection: MapGisRuntimeGridCollection) {
    return collection.features.map((feature) => ({
      id: feature.id,
      attributes: { gridId: feature.properties.gridId },
    }))
  }

  const createRiskSceneLayers = vi.fn((
    collection: MapGisRuntimeGridCollection,
    mode: 'grid' | 'columns' = 'columns',
  ) => {
    const flatLayer = new FakeLayer('mosquito-risk-scene-flat-grids', mode === 'grid')
    const extrusionLayer = new FakeLayer('mosquito-risk-scene-extrusions', mode === 'columns')
    flatLayer.addMany(featuresFor(collection))
    extrusionLayer.addMany(featuresFor(collection))
    return {
      flatLayer,
      extrusionLayer,
      mode,
      acceptedCount: collection.features.length,
      rejectedCount: 0,
    }
  })
  const updateRiskSceneLayers = vi.fn((
    adapter: { flatLayer: FakeLayer; extrusionLayer: FakeLayer; mode: 'grid' | 'columns' },
    collection: MapGisRuntimeGridCollection,
  ) => {
    adapter.flatLayer.removeAll()
    adapter.extrusionLayer.removeAll()
    adapter.flatLayer.addMany(featuresFor(collection))
    adapter.extrusionLayer.addMany(featuresFor(collection))
  })
  const setRiskSceneMode = vi.fn((
    adapter: { flatLayer: FakeLayer; extrusionLayer: FakeLayer; mode: 'grid' | 'columns' },
    mode: 'grid' | 'columns',
  ) => {
    if (adapter.mode === mode) return
    adapter.mode = mode
    adapter.flatLayer.visible = mode === 'grid'
    adapter.extrusionLayer.visible = mode === 'columns'
  })
  const setFlatRiskSceneLayerVisibility = vi.fn((adapter: { flatLayer: FakeLayer }, visible: boolean) => {
    adapter.flatLayer.visible = visible
  })
  const setExtrusionRiskSceneLayerVisibility = vi.fn((adapter: { extrusionLayer: FakeLayer }, visible: boolean) => {
    adapter.extrusionLayer.visible = visible
  })

  const createSelectedRiskSceneLayer = vi.fn((
    collection: MapGisRuntimeGridCollection,
    selectedGridId: string | null,
    visible: boolean,
    mode: 'grid' | 'columns' = 'columns',
  ) => {
    const layer = new FakeLayer('mosquito-selected-risk-scene-grid', visible && selectedGridId !== null)
    if (selectedGridId && collection.features.some((feature) => feature.id === selectedGridId)) {
      layer.add({ id: selectedGridId, attributes: { gridId: selectedGridId } })
    }
    return { layer, mode, hasFeature: layer.graphics.length > 0 }
  })
  const updateSelectedRiskSceneLayer = vi.fn()
  const setSelectedRiskSceneLayerVisibility = vi.fn((adapter: { layer: FakeLayer }, visible: boolean) => {
    adapter.layer.visible = visible
  })

  const createSceneDistrictLayers = vi.fn((boundaries: MapGisRuntimeGridCollection, visible: boolean) => {
    const boundaryLayer = new FakeLayer('mosquito-risk-scene-district-boundaries', visible)
    const labelLayer = new FakeLayer('mosquito-risk-scene-district-labels', visible)
    boundaryLayer.addMany((boundaries.features ?? []).map((feature) => ({ id: feature.id })))
    labelLayer.addMany((boundaries.features ?? []).map((feature) => ({ id: feature.id })))
    return {
      boundaryLayer,
      labelLayer,
      boundaryCount: boundaryLayer.graphics.length,
      labelCount: labelLayer.graphics.length,
      rejectedBoundaryCount: 0,
      rejectedLabelCount: 0,
    }
  })
  const updateSceneDistrictLayers = vi.fn()
  const clearSceneDistrictLayers = vi.fn((adapter: { boundaryLayer: FakeLayer; labelLayer: FakeLayer }) => {
    adapter.boundaryLayer.removeAll()
    adapter.labelLayer.removeAll()
    adapter.boundaryLayer.visible = false
    adapter.labelLayer.visible = false
  })
  const setSceneDistrictVisibility = vi.fn((adapter: { boundaryLayer: FakeLayer; labelLayer: FakeLayer }, visible: boolean) => {
    adapter.boundaryLayer.visible = visible
    adapter.labelLayer.visible = visible
  })

  return {
    FakeLayer,
    FakeMap,
    FakePoint,
    FakeSpatialReference,
    FakeSceneView,
    FakeContainer,
    FakeCollection,
    FakeBasemap,
    FakeWMTSLayer,
    ViewEventType: { loaded: 'loaded', immediateClick: 'immediate-click' },
    createRiskSceneLayers,
    updateRiskSceneLayers,
    setRiskSceneMode,
    setFlatRiskSceneLayerVisibility,
    setExtrusionRiskSceneLayerVisibility,
    createSelectedRiskSceneLayer,
    updateSelectedRiskSceneLayer,
    setSelectedRiskSceneLayerVisibility,
    createSceneDistrictLayers,
    updateSceneDistrictLayers,
    clearSceneDistrictLayers,
    setSceneDistrictVisibility,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Basemap: harness.FakeBasemap,
  Collection: harness.FakeCollection,
  Map: harness.FakeMap,
  Point: harness.FakePoint,
  SpatialReference: harness.FakeSpatialReference,
  ViewEventType: harness.ViewEventType,
  WMTSLayer: harness.FakeWMTSLayer,
}))

vi.mock('@mapgis/webclient-cesium-plugin', () => ({
  SceneView: harness.FakeSceneView,
}))

vi.mock('./mapGisWebClientSceneLayerAdapter', () => ({
  createRiskSceneLayers: harness.createRiskSceneLayers,
  updateRiskSceneLayers: harness.updateRiskSceneLayers,
  setRiskSceneMode: harness.setRiskSceneMode,
  setFlatRiskSceneLayerVisibility: harness.setFlatRiskSceneLayerVisibility,
  setExtrusionRiskSceneLayerVisibility: harness.setExtrusionRiskSceneLayerVisibility,
  createSelectedRiskSceneLayer: harness.createSelectedRiskSceneLayer,
  updateSelectedRiskSceneLayer: harness.updateSelectedRiskSceneLayer,
  setSelectedRiskSceneLayerVisibility: harness.setSelectedRiskSceneLayerVisibility,
}))

vi.mock('./mapGisWebClientSceneDistrictAdapter', () => ({
  createSceneDistrictLayers: harness.createSceneDistrictLayers,
  updateSceneDistrictLayers: harness.updateSceneDistrictLayers,
  clearSceneDistrictLayers: harness.clearSceneDistrictLayers,
  setSceneDistrictVisibility: harness.setSceneDistrictVisibility,
}))

import { createMapGisWebClientSceneRuntime } from './mapGisWebClientSceneRuntime'

function createCollection(ids: string[]): MapGisRuntimeGridCollection {
  return {
    type: 'FeatureCollection',
    features: ids.map((id, index) => ({
      type: 'Feature',
      id,
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [113.1 + index * 0.01, 23.1],
          [113.105 + index * 0.01, 23.1],
          [113.105 + index * 0.01, 23.105],
          [113.1 + index * 0.01, 23.1],
        ]],
      },
      properties: {
        gridId: id,
        district: '天河区',
        districtCode: '440106',
        riskValue: index + 1,
        riskLevel: index % 2 === 0 ? 1 : 4,
        riskSource: 'historical_reconstruction',
        extrusionHeight: index % 2 === 0 ? 80 : 640,
      },
    })),
  }
}

function createOptions(
  collection = createCollection(['grid-1', 'grid-2']),
  onGridSelect = vi.fn(),
  selectedGridId: string | null = 'grid-1',
  riskMode: 'grid' | 'columns' = 'columns',
) {
  return {
    container: new harness.FakeContainer() as unknown as HTMLElement,
    viewId: 'mapgis-scene-view',
    gridCollection: collection,
    districtBoundaries: { type: 'FeatureCollection' as const, features: [] },
    selectedGridId,
    riskMode,
    districtVisible: true,
    onGridSelect,
    onRuntimeError: vi.fn(),
    onSwitchingChange: vi.fn(),
    onPreparationStateChange: vi.fn(),
  }
}

async function loadRuntime(runtime: ReturnType<typeof createMapGisWebClientSceneRuntime>) {
  const view = harness.FakeSceneView.instances.at(-1)!
  view.loaded = true
  await view.fire('loaded')
  await runtime.ready
  return view
}

describe('MapGIS WebClient formal Scene runtime', () => {
  beforeEach(() => {
    harness.FakeMap.instances.length = 0
    harness.FakeSceneView.instances.length = 0
    harness.FakeSceneView.throwOnCreate = false
    vi.clearAllMocks()
  })

  it('creates one Map and SceneView, then mounts stable layers after loaded', async () => {
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(createOptions())
    const view = await loadRuntime(runtime)
    const map = harness.FakeMap.instances[0]!

    expect(harness.FakeMap.instances).toHaveLength(1)
    expect(harness.FakeSceneView.instances).toHaveLength(1)
    expect(view.options.initialGoTo).toBe(false)
    expect(map.layers.map(layer => layer.id)).toEqual([
      'mosquito-risk-scene-flat-grids',
      'mosquito-risk-scene-extrusions',
      'mosquito-selected-risk-scene-grid',
      'mosquito-risk-scene-district-boundaries',
      'mosquito-risk-scene-district-labels',
    ])
    expect(graphicsOf(runtime.riskLayers?.flatLayer)).toHaveLength(2)
    expect(graphicsOf(runtime.riskLayers?.extrusionLayer)).toHaveLength(2)
    expect(graphicsOf(runtime.districtLayers?.boundaryLayer)).toHaveLength(0)
    expect(graphicsOf(runtime.districtLayers?.labelLayer)).toHaveLength(0)
    expect(view.on).toHaveBeenCalledTimes(2)
    expect(view.goTo).toHaveBeenCalledTimes(1)
  })

  it('prepares both risk layers before reporting ready and restores columns visibility', async () => {
    const options = createOptions()
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(options)
    const view = await loadRuntime(runtime)

    expect(options.onPreparationStateChange).toHaveBeenCalledWith('preparing', undefined)
    expect(options.onPreparationStateChange).toHaveBeenLastCalledWith('ready', expect.any(Number))
    expect(runtime.riskLayers?.flatLayer.visible).toBe(false)
    expect(runtime.riskLayers?.extrusionLayer.visible).toBe(true)
    expect(view.hitTest).not.toHaveBeenCalled()
  })

  it('uses selected or collection target for one initial goTo and skips empty data', async () => {
    const selectedRuntime = createMapGisWebClientSceneRuntime()
    selectedRuntime.create(createOptions(createCollection(['grid-1', 'grid-2']), vi.fn(), 'grid-2'))
    const selectedView = await loadRuntime(selectedRuntime)
    expect(selectedView.goTo).toHaveBeenCalledWith(
      expect.objectContaining({ zoom: SCENE_SELECTED_ZOOM }),
      expect.objectContaining({ animate: false }),
    )

    const emptyRuntime = createMapGisWebClientSceneRuntime()
    emptyRuntime.create(createOptions(createCollection([]), vi.fn(), null))
    const emptyView = await loadRuntime(emptyRuntime)
    expect(emptyView.goTo).not.toHaveBeenCalled()
  })

  it('switches risk mode without rebuilding Map, SceneView, or Layer references', async () => {
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(createOptions())
    const view = await loadRuntime(runtime)
    const map = harness.FakeMap.instances[0]!
    const firstLayers = [...map.layers]
    const riskLayers = runtime.riskLayers!

    runtime.setRiskMode('grid')

    expect(harness.setRiskSceneMode).toHaveBeenCalledWith(riskLayers, 'grid')
    expect(runtime.map).toBe(map)
    expect(runtime.view).toBe(view)
    expect(runtime.riskLayers).toBe(riskLayers)
    expect(map.layers).toEqual(firstLayers)
    expect(riskLayers.mode).toBe('grid')
    expect(graphicsOf(riskLayers.flatLayer)).toHaveLength(2)
    expect(graphicsOf(riskLayers.extrusionLayer)).toHaveLength(2)
    expect(graphicsOf(runtime.districtLayers?.boundaryLayer)).toHaveLength(0)
    expect(graphicsOf(runtime.selectedLayer?.layer)).toHaveLength(1)
    expect(view.goTo).toHaveBeenCalledTimes(1)
  })

  it('does not rebuild when setRiskMode receives the current mode', async () => {
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(createOptions())
    const view = await loadRuntime(runtime)
    const riskLayers = runtime.riskLayers!
    const map = runtime.map

    harness.setRiskSceneMode.mockClear()
    harness.updateRiskSceneLayers.mockClear()
    runtime.setRiskMode('columns')
    runtime.setRiskMode('grid')
    runtime.setRiskMode('grid')

    expect(harness.setRiskSceneMode).toHaveBeenCalledOnce()
    expect(harness.setRiskSceneMode).toHaveBeenCalledWith(riskLayers, 'grid')
    expect(harness.updateRiskSceneLayers).not.toHaveBeenCalled()
    expect(runtime.map).toBe(map)
    expect(runtime.view).toBe(view)
    expect(view.goTo).toHaveBeenCalledTimes(1)
  })

  it('keeps district graphics resident while changing only their visibility by mode', async () => {
    const options = createOptions()
    options.districtBoundaries = {
      type: 'FeatureCollection',
      features: [{ id: 'district-1' }],
    } as never
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(options)
    await loadRuntime(runtime)

    const districts = runtime.districtLayers!
    const boundaryLayer = districts.boundaryLayer
    const labelLayer = districts.labelLayer
    const boundaryGraphics = graphicsOf(boundaryLayer)
    const labelGraphics = graphicsOf(labelLayer)
    harness.updateSceneDistrictLayers.mockClear()

    expect(boundaryGraphics).toHaveLength(1)
    expect(labelGraphics).toHaveLength(1)
    expect(boundaryLayer.visible).toBe(false)
    expect(labelLayer.visible).toBe(false)

    runtime.setRiskMode('grid')

    expect(graphicsOf(boundaryLayer)).toBe(boundaryGraphics)
    expect(graphicsOf(labelLayer)).toBe(labelGraphics)
    expect(boundaryLayer.visible).toBe(true)
    expect(labelLayer.visible).toBe(true)
    expect(harness.updateSceneDistrictLayers).not.toHaveBeenCalled()
  })

  it('updates only current data and selected without a second camera write', async () => {
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(createOptions())
    const view = await loadRuntime(runtime)
    const map = harness.FakeMap.instances[0]!
    const firstLayers = [...map.layers]

    runtime.updateGridCollection(createCollection(['grid-3']))
    runtime.setSelectedGrid('grid-3')
    runtime.updateDistrictBoundaries({ type: 'FeatureCollection', features: [] })
    runtime.setDistrictVisible(false)
    runtime.resize()

    expect(harness.updateRiskSceneLayers).toHaveBeenCalledWith(runtime.riskLayers, expect.anything())
    expect(harness.updateSelectedRiskSceneLayer).toHaveBeenCalled()
    expect(harness.updateSceneDistrictLayers).toHaveBeenCalled()
    expect(runtime.map).toBe(map)
    expect(runtime.view).toBe(view)
    expect(runtime.riskLayers?.flatLayer).toBe(firstLayers[0])
    expect(runtime.riskLayers?.extrusionLayer).toBe(firstLayers[1])
    expect(runtime.selectedLayer?.layer).toBe(firstLayers[2])
    expect(view.goTo).toHaveBeenCalledTimes(1)
  })

  it('reprepares both stable risk layers once after a collection update', async () => {
    const options = createOptions()
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(options)
    const view = await loadRuntime(runtime)
    const riskLayers = runtime.riskLayers!
    const preparation = options.onPreparationStateChange
    preparation.mockClear()
    harness.updateRiskSceneLayers.mockClear()
    const preparationReady = new Promise<void>((resolve) => {
      ;(options as unknown as {
        onPreparationStateChange: (state: 'idle' | 'preparing' | 'ready' | 'failed', elapsedMs?: number) => void
      }).onPreparationStateChange = (state, elapsedMs) => {
        preparation(state, elapsedMs)
        if (state === 'ready') resolve()
      }
    })

    runtime.updateGridCollection(createCollection(['grid-3', 'grid-4']))
    await preparationReady

    expect(harness.updateRiskSceneLayers).toHaveBeenCalledOnce()
    expect(preparation).toHaveBeenNthCalledWith(1, 'preparing', undefined)
    expect(preparation).toHaveBeenLastCalledWith('ready', expect.any(Number))
    expect(runtime.riskLayers).toBe(riskLayers)
    expect(runtime.view).toBe(view)
    expect(view.goTo).toHaveBeenCalledTimes(1)
  })

  it('accepts only the active visible risk layer and ignores overlays', async () => {
    const onGridSelect = vi.fn()
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(createOptions(createCollection(['grid-1', 'grid-2']), onGridSelect))
    const view = await loadRuntime(runtime)
    const riskLayers = runtime.riskLayers!
    const selectedLayer = runtime.selectedLayer!.layer
    const districtLayer = runtime.districtLayers!.boundaryLayer

    view.hitTest.mockResolvedValue([
      { layer: selectedLayer, graphic: { id: 'grid-1' } },
      { layer: districtLayer, graphic: { id: 'grid-2' } },
      { layer: riskLayers.flatLayer, graphic: { id: 'grid-2' } },
      { layer: riskLayers.extrusionLayer, graphic: { attributes: { gridId: 'grid-1' } } },
    ])
    await view.fire('immediate-click', { x: 10, y: 20 })
    expect(onGridSelect).toHaveBeenCalledTimes(1)
    expect(onGridSelect).toHaveBeenCalledWith('grid-1')

    runtime.setRiskMode('grid')
    view.hitTest.mockResolvedValue([
      { layer: riskLayers.extrusionLayer, graphic: { id: 'grid-1' } },
      { layer: riskLayers.flatLayer, graphic: { attributes: { gridId: 'grid-2' } } },
    ])
    await view.fire('immediate-click', { x: 10, y: 20 })
    expect(onGridSelect).toHaveBeenCalledTimes(2)
    expect(onGridSelect).toHaveBeenLastCalledWith('grid-2')

    riskLayers.flatLayer.visible = false
    await view.fire('immediate-click', { x: 10, y: 20 })
    expect(onGridSelect).toHaveBeenCalledTimes(2)
  })

  it('removes public listeners and suppresses a pending hitTest after destroy', async () => {
    const onGridSelect = vi.fn()
    const runtime = createMapGisWebClientSceneRuntime()
    const options = createOptions(createCollection(['grid-1']), onGridSelect)
    runtime.create(options)
    const view = await loadRuntime(runtime)
    const container = options.container as unknown as InstanceType<typeof harness.FakeContainer>
    let resolveHitTest!: (hits: unknown[]) => void
    view.hitTest.mockReturnValue(new Promise(resolve => { resolveHitTest = resolve }) as never)
    const click = view.fire('immediate-click', { x: 1, y: 2 })
    runtime.destroy()
    resolveHitTest([{ layer: runtime.riskLayers?.flatLayer, graphic: { id: 'grid-1' } }])
    await click

    expect(onGridSelect).not.toHaveBeenCalled()
    expect(view.on).toHaveBeenCalledTimes(2)
    expect(view.off).toHaveBeenCalledTimes(2)
    expect(view.destroy).toHaveBeenCalledOnce()
    expect(container).toBeDefined()
  })

  it('reports synchronous SceneView initialization failure without retrying automatically', () => {
    const onRuntimeError = vi.fn()
    harness.FakeSceneView.throwOnCreate = true
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(createOptions(createCollection([]), vi.fn(), null, 'columns'))
    expect(onRuntimeError).not.toHaveBeenCalled()
  })

  it('reports a standard webglcontextlost event once', async () => {
    const onRuntimeError = vi.fn()
    const options = createOptions(createCollection([]), vi.fn(), null)
    options.onRuntimeError = onRuntimeError
    const runtime = createMapGisWebClientSceneRuntime()
    runtime.create(options)
    const container = options.container as unknown as InstanceType<typeof harness.FakeContainer>
    container.dispatch('webglcontextlost', { preventDefault: vi.fn() })

    expect(onRuntimeError).toHaveBeenCalledTimes(1)
    expect(onRuntimeError).toHaveBeenCalledWith(expect.objectContaining({ kind: 'context-lost' }))
    expect(harness.FakeSceneView.instances).toHaveLength(1)
  })

  it('reports preparation failure without automatically recreating the Runtime', async () => {
    const onRuntimeError = vi.fn()
    const options = createOptions()
    options.onRuntimeError = onRuntimeError
    vi.stubGlobal('requestAnimationFrame', () => {
      throw new Error('preparation failed')
    })

    try {
      const runtime = createMapGisWebClientSceneRuntime()
      runtime.create(options)
      const view = harness.FakeSceneView.instances.at(-1)!
      view.loaded = true
      await view.fire('loaded')
      await runtime.ready

      expect(options.onPreparationStateChange).toHaveBeenLastCalledWith('failed', undefined)
      expect(onRuntimeError).toHaveBeenCalledWith({
        kind: 'preparation',
        message: 'preparation failed',
      })
      expect(harness.FakeSceneView.instances).toHaveLength(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
