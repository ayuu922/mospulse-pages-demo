import { describe, expect, it, vi } from 'vitest'
import type { MapGisRuntimeGridCollection, MapGisRuntimeGridFeature } from './mapGisRiskRuntimeModel'

const sdk = vi.hoisted(() => {
  class FakeValueObject {
    constructor(public readonly options: Record<string, unknown> = {}) {}
  }

  class FakeColor extends FakeValueObject {
    readonly channels: number[]

    constructor(...channels: number[]) {
      super({ channels })
      this.channels = channels
    }
  }

  class FakeSpatialReference extends FakeValueObject {}
  class FakePolygon extends FakeValueObject {}
  class FakeMultiPolygon extends FakeValueObject {}

  class FakeFeature extends FakeValueObject {
    readonly id?: string
    readonly geometry: unknown
    readonly attributes: Record<string, unknown>
    readonly symbol: unknown

    constructor(options: Record<string, unknown>) {
      super(options)
      this.id = options.id as string | undefined
      this.geometry = options.geometry
      this.attributes = options.attributes as Record<string, unknown>
      this.symbol = options.symbol
    }
  }

  class FakeGraphicsLayer extends FakeValueObject {
    readonly id?: string
    readonly opacity: number
    visible: boolean
    graphics: FakeFeature[]

    constructor(options: Record<string, unknown> = {}) {
      super(options)
      this.id = options.id as string | undefined
      this.opacity = options.opacity as number ?? 1
      this.visible = options.visible as boolean ?? true
      this.graphics = [...(options.graphics as FakeFeature[] ?? [])]
    }

    add = vi.fn((feature: FakeFeature) => {
      this.graphics.push(feature)
    })

    addMany = vi.fn((features: FakeFeature[]) => {
      this.graphics.push(...features)
    })

    removeAll = vi.fn(() => {
      this.graphics = []
    })
  }

  class FakeColorMaterial extends FakeValueObject {}
  class FakeEdges3D extends FakeValueObject {}
  class FakeSimpleLineSymbol extends FakeValueObject {}
  class FakeSimpleFillSymbol extends FakeValueObject {}
  class FakeFillSymbol3DLayer extends FakeValueObject {}
  class FakeExtrudeSymbol3DLayer extends FakeValueObject {}
  class FakePolygonSymbol3D extends FakeValueObject {}

  return {
    FakeColor,
    FakeSpatialReference,
    FakePolygon,
    FakeMultiPolygon,
    FakeFeature,
    FakeGraphicsLayer,
    FakeColorMaterial,
    FakeEdges3D,
    FakeSimpleLineSymbol,
    FakeSimpleFillSymbol,
    FakeFillSymbol3DLayer,
    FakeExtrudeSymbol3DLayer,
    FakePolygonSymbol3D,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Color: sdk.FakeColor,
  ColorMaterial: sdk.FakeColorMaterial,
  Edges3D: sdk.FakeEdges3D,
  FillSymbol3DLayer: sdk.FakeFillSymbol3DLayer,
  ExtrudeSymbol3DLayer: sdk.FakeExtrudeSymbol3DLayer,
  Feature: sdk.FakeFeature,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  MultiPolygon: sdk.FakeMultiPolygon,
  Polygon: sdk.FakePolygon,
  PolygonSymbol3D: sdk.FakePolygonSymbol3D,
  SimpleFillSymbol: sdk.FakeSimpleFillSymbol,
  SimpleLineSymbol: sdk.FakeSimpleLineSymbol,
  SpatialReference: sdk.FakeSpatialReference,
}))

import {
  createRiskSceneLayers,
  createSelectedRiskSceneLayer,
  setRiskSceneMode,
  setSelectedRiskSceneLayerVisibility,
  updateRiskSceneLayers,
  updateSelectedRiskSceneLayer,
} from './mapGisWebClientSceneLayerAdapter'

function polygonCoordinates(offset = 0): [[number, number], [number, number], [number, number], [number, number], [number, number]] {
  return [
    [113.1 + offset, 23.1],
    [113.11 + offset, 23.1],
    [113.11 + offset, 23.11],
    [113.1 + offset, 23.11],
    [113.1 + offset, 23.1],
  ]
}

function createGrid(
  id: string,
  riskLevel: 1 | 2 | 3 | 4,
  riskValue: number | null = 1.25,
  geometry: MapGisRuntimeGridFeature['geometry'] = {
    type: 'Polygon',
    coordinates: [polygonCoordinates()],
  },
): MapGisRuntimeGridFeature {
  return {
    type: 'Feature',
    id,
    geometry,
    properties: {
      gridId: id,
      district: '天河区',
      districtCode: '440106',
      riskValue,
      riskLevel,
      riskSource: 'historical_reconstruction',
      extrusionHeight: 80,
    },
  }
}

function collection(features: MapGisRuntimeGridFeature[]): MapGisRuntimeGridCollection {
  return { type: 'FeatureCollection', features }
}

function symbolLayers(feature: InstanceType<typeof sdk.FakeFeature>) {
  const symbol = feature.symbol as InstanceType<typeof sdk.FakePolygonSymbol3D>
  return symbol.options.symbolLayers as Array<{ options: Record<string, unknown> }>
}

function colorChannels(color: unknown) {
  return (color as InstanceType<typeof sdk.FakeColor>).channels
}

function extrusionLayer(feature: InstanceType<typeof sdk.FakeFeature>) {
  return symbolLayers(feature).find((layer) => layer instanceof sdk.FakeExtrudeSymbol3DLayer) as InstanceType<typeof sdk.FakeExtrudeSymbol3DLayer>
}

function extrusionSize(feature: InstanceType<typeof sdk.FakeFeature>) {
  return extrusionLayer(feature).options.size as number
}

function extrusionColor(feature: InstanceType<typeof sdk.FakeFeature>) {
  const material = extrusionLayer(feature).options.material as InstanceType<typeof sdk.FakeColorMaterial>
  return colorChannels(material.options.color)
}

describe('MapGIS WebClient formal Scene risk layers', () => {
  it('constructs both complete risk representations and activates only the requested mode', () => {
    const source = collection(Array.from({ length: 7866 }, (_, index) => (
      createGrid(`grid-${index}`, 1, 2.6131780982017516)
    )))
    const columns = createRiskSceneLayers(source, 'columns')
    const grid = createRiskSceneLayers(source, 'grid')
    const flat = columns.flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const extrusion = columns.extrusionLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const flatFeature = flat.graphics[0]!
    const extrusionFeature = extrusion.graphics[0]!
    const flatSymbol = flatFeature.symbol as InstanceType<typeof sdk.FakeSimpleFillSymbol>
    const flatOutline = flatSymbol.options.outline as InstanceType<typeof sdk.FakeSimpleLineSymbol>

    expect(flat.id).toBe('mosquito-risk-scene-flat-grids')
    expect(extrusion.id).toBe('mosquito-risk-scene-extrusions')
    expect(flat.graphics).toHaveLength(7866)
    expect(extrusion.graphics).toHaveLength(7866)
    expect(flat.visible).toBe(false)
    expect(extrusion.visible).toBe(true)
    expect((grid.flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics).toHaveLength(7866)
    expect((grid.extrusionLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics).toHaveLength(7866)
    expect((grid.flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).visible).toBe(true)
    expect((grid.extrusionLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).visible).toBe(false)
    expect(flatFeature).not.toBe(extrusionFeature)
    expect(flatFeature.geometry).not.toBe(extrusionFeature.geometry)
    expect(flatFeature.id).toBe(extrusionFeature.id)
    expect(flatFeature.attributes).toEqual(extrusionFeature.attributes)
    expect(colorChannels((flatSymbol.options.color as InstanceType<typeof sdk.FakeColor>))).toEqual([99, 184, 165, 0.35])
    expect(colorChannels((flatOutline.options.color as InstanceType<typeof sdk.FakeColor>))).toEqual([99, 184, 165, 0.18])
    expect(flatOutline.options.width).toBe(0.5)
    expect(extrusionColor(extrusionFeature)).toEqual([99, 184, 165, 1])
    expect(extrusionSize(extrusionFeature)).toBe(2400)
    expect(extrusion.opacity).toBe(1)
    expect(columns.acceptedCount).toBe(7866)
    expect(columns.rejectedCount).toBe(0)
    expect(grid.acceptedCount).toBe(7866)
    expect(grid.rejectedCount).toBe(0)
  })

  it('uses riskValue for fixed-P99 height and maps non-finite values to zero', () => {
    const result = createRiskSceneLayers(collection([
      createGrid('zero', 1, 0),
      createGrid('mid', 1, 1.3065890491008758),
      createGrid('p99', 1, 2.6131780982017516),
      createGrid('above', 1, 9),
      createGrid('null', 1, null),
      createGrid('nan', 1, Number.NaN),
    ]), 'columns')
    const layer = result.extrusionLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

    expect(layer.graphics.map(extrusionSize)).toEqual([0, 600, 2400, 2400, 0, 0])
    expect(extrusionSize(layer.graphics[1]!)).not.toBe(1200)
  })

  it('rejects invalid geometry and risk levels without mutating the input collection', () => {
    const valid = createGrid('valid', 2)
    const invalidCoordinate = createGrid('invalid-coordinate', 2, 1, {
      type: 'Polygon',
      coordinates: [[[Number.NaN, 23.1], [113.2, 23.1], [113.2, 23.2], [113.1, 23.1]]],
    })
    const invalidLevel = createGrid('invalid-level', 2)
    invalidLevel.properties.riskLevel = null
    const before = structuredClone(collection([valid, invalidCoordinate, invalidLevel]))
    const result = createRiskSceneLayers(collection([valid, invalidCoordinate, invalidLevel]), 'columns')

    expect(result.acceptedCount).toBe(1)
    expect(result.rejectedCount).toBe(2)
    expect(collection([valid, invalidCoordinate, invalidLevel])).toEqual(before)
  })

  it('reuses both layer references while switching the active representation', () => {
    const result = createRiskSceneLayers(collection([createGrid('grid-1', 1)]), 'columns')
    const flatLayer = result.flatLayer
    const extrusionLayerRef = result.extrusionLayer
    const flatGraphics = (flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics
    const extrusionGraphics = (extrusionLayerRef as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics
    setRiskSceneMode(result, 'grid')

    expect(result.flatLayer).toBe(flatLayer)
    expect(result.extrusionLayer).toBe(extrusionLayerRef)
    expect((flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics).toBe(flatGraphics)
    expect((extrusionLayerRef as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics).toBe(extrusionGraphics)
    expect((flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics[0]?.id).toBe('grid-1')
    expect((extrusionLayerRef as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics).toHaveLength(1)
    expect(flatLayer.visible).toBe(true)
    expect(extrusionLayerRef.visible).toBe(false)

    updateRiskSceneLayers(result, collection([createGrid('grid-3', 4)]))
    expect((flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics[0]?.id).toBe('grid-3')
    expect((extrusionLayerRef as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>).graphics[0]?.id).toBe('grid-3')
  })

  it('does not rebuild features during repeated mode switches', () => {
    const result = createRiskSceneLayers(collection([createGrid('grid-1', 1)]), 'columns')
    const flatLayer = result.flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const extrusionLayer = result.extrusionLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const flatGraphics = flatLayer.graphics
    const extrusionGraphics = extrusionLayer.graphics
    const before = {
      flatRemove: flatLayer.removeAll.mock.calls.length,
      flatAddMany: flatLayer.addMany.mock.calls.length,
      extrusionRemove: extrusionLayer.removeAll.mock.calls.length,
      extrusionAddMany: extrusionLayer.addMany.mock.calls.length,
    }

    for (let index = 0; index < 10; index += 1) {
      setRiskSceneMode(result, index % 2 === 0 ? 'grid' : 'columns')
    }

    expect(flatLayer.removeAll).toHaveBeenCalledTimes(before.flatRemove)
    expect(flatLayer.addMany).toHaveBeenCalledTimes(before.flatAddMany)
    expect(extrusionLayer.removeAll).toHaveBeenCalledTimes(before.extrusionRemove)
    expect(extrusionLayer.addMany).toHaveBeenCalledTimes(before.extrusionAddMany)
    expect(flatLayer.graphics).toBe(flatGraphics)
    expect(extrusionLayer.graphics).toBe(extrusionGraphics)
  })

  it('rebuilds both complete risk layers exactly once when the collection changes', () => {
    const result = createRiskSceneLayers(collection([createGrid('grid-1', 1)]), 'columns')
    const flatLayer = result.flatLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const extrusionLayer = result.extrusionLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const before = {
      flatRemove: flatLayer.removeAll.mock.calls.length,
      flatAddMany: flatLayer.addMany.mock.calls.length,
      extrusionRemove: extrusionLayer.removeAll.mock.calls.length,
      extrusionAddMany: extrusionLayer.addMany.mock.calls.length,
    }

    updateRiskSceneLayers(result, collection([createGrid('grid-2', 4)]))

    expect(flatLayer.removeAll).toHaveBeenCalledTimes(before.flatRemove + 1)
    expect(flatLayer.addMany).toHaveBeenCalledTimes(before.flatAddMany + 1)
    expect(extrusionLayer.removeAll).toHaveBeenCalledTimes(before.extrusionRemove + 1)
    expect(extrusionLayer.addMany).toHaveBeenCalledTimes(before.extrusionAddMany + 1)
    expect(flatLayer.graphics[0]?.id).toBe('grid-2')
    expect(extrusionLayer.graphics[0]?.id).toBe('grid-2')
  })

  it('creates selected as one opaque 3D Feature at actual risk height plus five', () => {
    const source = collection([
      createGrid('grid-1', 1, 2.6131780982017516),
      createGrid('grid-2', 4, 1),
    ])
    const selected = createSelectedRiskSceneLayer(source, 'grid-1', true)
    const layer = selected.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const feature = layer.graphics[0]!

    expect(layer.id).toBe('mosquito-selected-risk-scene-grid')
    expect(layer.graphics).toHaveLength(1)
    expect(feature.id).toBe('grid-1')
    expect(feature.attributes.gridId).toBe('grid-1')
    expect(feature.geometry).toBeInstanceOf(sdk.FakePolygon)
    expect(symbolLayers(feature)).toHaveLength(1)
    expect(extrusionLayer(feature)).toBeInstanceOf(sdk.FakeExtrudeSymbol3DLayer)
    expect(extrusionColor(feature)).toEqual([255, 235, 59, 1])
    expect(extrusionSize(feature)).toBe(2405)
    expect(layer.visible).toBe(true)
  })

  it('creates selected as a bright 2D fill in grid mode', () => {
    const source = collection([createGrid('grid-1', 1, 2.6131780982017516)])
    const selected = createSelectedRiskSceneLayer(source, 'grid-1', true, 'grid')
    const layer = selected.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const feature = layer.graphics[0]!
    const symbol = feature.symbol as InstanceType<typeof sdk.FakeSimpleFillSymbol>
    const outline = symbol.options.outline as InstanceType<typeof sdk.FakeSimpleLineSymbol>

    expect(layer.graphics).toHaveLength(1)
    expect(feature.id).toBe('grid-1')
    expect(feature.geometry).toBeInstanceOf(sdk.FakePolygon)
    expect(colorChannels(symbol.options.color)).toEqual([255, 235, 59, 0.8])
    expect(colorChannels(outline.options.color)).toEqual([15, 23, 42, 1])
    expect(outline.options.width).toBe(3.5)
    expect(layer.visible).toBe(true)
  })

  it('reuses the selected layer while switching its representation', () => {
    const source = collection([createGrid('grid-1', 1, 2.6131780982017516)])
    const selected = createSelectedRiskSceneLayer(source, 'grid-1', true, 'columns')
    const layer = selected.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

    updateSelectedRiskSceneLayer(selected, source, 'grid-1', true, 'grid')

    expect(selected.layer).toBe(layer)
    expect(layer.graphics).toHaveLength(1)
    expect(layer.graphics[0]!.symbol).toBeInstanceOf(sdk.FakeSimpleFillSymbol)
    expect(layer.graphics[0]!.id).toBe('grid-1')
  })

  it('clears invalid selection safely and restores visibility for a valid selection', () => {
    const source = collection([createGrid('grid-1', 1)])
    const selected = createSelectedRiskSceneLayer(source, null, true)
    const layer = selected.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

    expect(layer.graphics).toHaveLength(0)
    expect(layer.visible).toBe(false)
    updateSelectedRiskSceneLayer(selected, source, 'missing-grid', true)
    expect(layer.graphics).toHaveLength(0)
    expect(layer.visible).toBe(false)
    updateSelectedRiskSceneLayer(selected, source, 'grid-1', false)
    expect(layer.graphics).toHaveLength(1)
    expect(layer.visible).toBe(false)
    updateSelectedRiskSceneLayer(selected, source, 'grid-1', true)
    expect(layer.graphics).toHaveLength(1)
    expect(layer.visible).toBe(true)
    setSelectedRiskSceneLayerVisibility(selected, false)
    expect(layer.visible).toBe(false)
  })

})
