import { describe, expect, it, vi } from 'vitest'
import type { MapGisRuntimeGridCollection } from '@/map/mapGisRiskRuntimeModel'
import {
  createMapGisCesiumProbeRuntime,
  createRiskExtrudedFeature,
} from './mapGisCesiumRuntime'
import type { MapGisCesiumFeatureLike } from './mapGisCesiumRuntime'

function createGridCollection(): MapGisRuntimeGridCollection {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'grid-001',
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [113.25, 23.1],
            [113.26, 23.1],
            [113.26, 23.11],
            [113.25, 23.11],
            [113.25, 23.1],
          ]],
        },
        properties: {
          gridId: 'grid-001',
          district: '天河区',
          districtCode: '440106',
          riskValue: 7.5,
          riskLevel: 4,
          riskSource: 'historical_reconstruction',
          extrusionHeight: 640,
          riskLevelHeight: 640,
          rmaxVisualHeight: 640,
        },
      },
      {
        type: 'Feature',
        id: 'grid-002',
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [113.26, 23.1],
            [113.27, 23.1],
            [113.27, 23.11],
            [113.26, 23.11],
            [113.26, 23.1],
          ]],
        },
        properties: {
          gridId: 'grid-002',
          district: '天河区',
          districtCode: '440106',
          riskValue: 2.5,
          riskLevel: 2,
          riskSource: 'historical_reconstruction',
          extrusionHeight: 180,
          riskLevelHeight: 180,
          rmaxVisualHeight: 420,
        },
      },
    ],
  }
}

function createSdk() {
  class FakeMap {
    layers: unknown[] = []

    add = vi.fn((layer: unknown) => {
      this.layers.push(layer)
      return layer
    })
  }

  class FakeSceneView {
    static instances: FakeSceneView[] = []
    options: Record<string, unknown>
    on = vi.fn()
    off = vi.fn()
    hitTest = vi.fn(() => Promise.resolve([]))
    goTo = vi.fn(() => Promise.resolve())
    destroy = vi.fn()

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
      FakeSceneView.instances.push(this)
    }
  }

  class FakeGraphicsLayer {
    graphics: MapGisCesiumFeatureLike[] = []
    add = vi.fn((feature: MapGisCesiumFeatureLike) => {
      this.graphics.push(feature)
      return feature
    })
    removeAll = vi.fn(() => {
      this.graphics = []
    })
  }

  class FakeFeature {
    id: string
    attributes: Record<string, unknown>
    geometry: unknown
    symbol: unknown

    constructor(options: Record<string, any> = {}) {
      this.id = options.id
      this.attributes = options.attributes
      this.geometry = options.geometry
      this.symbol = options.symbol
    }
  }

  class FakePolygon {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  class FakePoint {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  class FakeSpatialReference {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  class FakeColor {
    args: unknown[]

    constructor(...args: unknown[]) {
      this.args = args
    }
  }

  class FakeColorMaterial {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  class FakeExtrudeSymbol3DLayer {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  class FakePolygonSymbol3D {
    options: Record<string, unknown>

    constructor(options: Record<string, unknown> = {}) {
      this.options = options
    }
  }

  return {
    Map: FakeMap,
    SceneView: FakeSceneView,
    Feature: FakeFeature,
    GraphicsLayer: FakeGraphicsLayer,
    Point: FakePoint,
    Polygon: FakePolygon,
    SpatialReference: FakeSpatialReference,
    Color: FakeColor,
    ColorMaterial: FakeColorMaterial,
    ExtrudeSymbol3DLayer: FakeExtrudeSymbol3DLayer,
    PolygonSymbol3D: FakePolygonSymbol3D,
    ViewEventType: { loaded: 'loaded', immediateClick: 'immediate-click' },
  }
}

describe('MapGIS Cesium disposable probe runtime', () => {
  it('converts a real runtime grid feature into a MapGIS 3D extruded Feature', () => {
    const sdk = createSdk()
    const grid = createGridCollection().features[0]!

    const feature = createRiskExtrudedFeature(grid, sdk)

    expect(feature.id).toBe('grid-001')
    expect(feature.attributes.gridId).toBe('grid-001')
    expect(feature.attributes.riskValue).toBe(7.5)
    expect(feature.geometry).toBeInstanceOf(sdk.Polygon)
    expect((feature.geometry as { options: { spatialReference: unknown } }).options.spatialReference)
      .toBeInstanceOf(sdk.SpatialReference)
    expect(feature.symbol).toBeInstanceOf(sdk.PolygonSymbol3D)
    const symbolLayers = (feature.symbol as { options: { symbolLayers: Array<{ options: { size: number } }> } })
      .options.symbolLayers
    expect(symbolLayers[0]).toBeInstanceOf(sdk.ExtrudeSymbol3DLayer)
    expect(symbolLayers[0]!.options.size).toBe(640)
  })

  it('creates one Map, SceneView and GraphicsLayer, then reuses them for data updates', async () => {
    const sdk = createSdk()
    const onGridSelect = vi.fn()
    const runtime = createMapGisCesiumProbeRuntime({
      sdk,
      viewId: 'mapgis-cesium-probe',
      gridCollection: createGridCollection(),
      onGridSelect,
      mountWhenLoaded: true,
    })

    const firstLayer = runtime.gridLayer
    const loadedCall = (runtime.view.on as ReturnType<typeof vi.fn>).mock.calls[0]!
    loadedCall[1]({})
    await runtime.ready
    expect(runtime.map).toBeInstanceOf(sdk.Map)
    expect(runtime.view).toBeInstanceOf(sdk.SceneView)
    expect(firstLayer).toBeInstanceOf(sdk.GraphicsLayer)
    expect(firstLayer.graphics).toHaveLength(2)
    expect(sdk.SceneView.instances).toHaveLength(1)

    runtime.update({
      type: 'FeatureCollection',
      features: [createGridCollection().features[1]!],
    })

    expect(runtime.gridLayer).toBe(firstLayer)
    expect(firstLayer.graphics).toHaveLength(1)
    expect(firstLayer.graphics[0]!.id).toBe('grid-002')
    expect(sdk.SceneView.instances).toHaveLength(1)

    const firstOnCall = (runtime.view.on as ReturnType<typeof vi.fn>).mock.calls[1]!
    const clickHandler = firstOnCall[1]
    runtime.view.hitTest = vi.fn(() => Promise.resolve([
      { layer: firstLayer, graphic: { id: 'grid-002' } },
    ]))
    await clickHandler({ x: 10, y: 20 })
    expect(onGridSelect).toHaveBeenCalledWith('grid-002')

    runtime.destroy()
    expect(runtime.view.off).toHaveBeenCalledTimes(2)
    expect(runtime.view.destroy).toHaveBeenCalledTimes(1)
  })
})
