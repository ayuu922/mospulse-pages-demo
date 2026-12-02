import { describe, expect, it } from 'vitest'
import type { DashboardRuntimeGridCollection } from './mapGisDashboardRuntimeModel'
import { createMapGisCesiumDashboardLayerAdapter } from './mapGisCesiumDashboardLayerAdapter'

class FakeValueObject {
  constructor(public readonly options: Record<string, unknown> = {}) {}
}

class FakeGraphicsLayer {
  readonly graphics: unknown[] = []
  visible = true

  constructor(public readonly options: Record<string, unknown> = {}) {}

  add(graphic: unknown) {
    this.graphics.push(graphic)
  }

  removeAll() {
    this.graphics.length = 0
  }
}

class FakeFeature extends FakeValueObject {
  readonly id = String(this.options.id)
  readonly attributes = (this.options.attributes ?? {}) as Record<string, unknown>
  readonly geometry = this.options.geometry
  readonly symbol = this.options.symbol
}

class FakeColor {
  readonly options: Record<string, unknown>

  constructor(red: number, green: number, blue: number, alpha = 1) {
    this.options = { red, green, blue, alpha }
  }
}
class FakeColorMaterial extends FakeValueObject {}
class FakeExtrudeSymbol3DLayer extends FakeValueObject {}
class FakePolygonSymbol3D extends FakeValueObject {}
class FakeSimpleMarkerSymbol extends FakeValueObject {}
class FakeSimpleLineSymbol extends FakeValueObject {}
class FakePoint extends FakeValueObject {}
class FakePolygon extends FakeValueObject {}
class FakeMultiPolygon extends FakeValueObject {}
class FakeSpatialReference extends FakeValueObject {}

const sdk = {
  Feature: FakeFeature,
  GraphicsLayer: FakeGraphicsLayer,
  Point: FakePoint,
  Polygon: FakePolygon,
  MultiPolygon: FakeMultiPolygon,
  SpatialReference: FakeSpatialReference,
  Color: FakeColor,
  ColorMaterial: FakeColorMaterial,
  ExtrudeSymbol3DLayer: FakeExtrudeSymbol3DLayer,
  PolygonSymbol3D: FakePolygonSymbol3D,
  SimpleMarkerSymbol: FakeSimpleMarkerSymbol,
  SimpleLineSymbol: FakeSimpleLineSymbol,
}

const collection: DashboardRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'grid-1',
      geometry: {
        type: 'Polygon',
        coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]],
      },
      properties: {
        gridId: 'grid-1',
        districtId: 'district-440106',
        districtName: '天河区',
        riskValue: 1.5,
        riskLevel: 2,
        gistarClass: 'hotspot_95',
        formalHotspot: false,
      },
    },
    {
      type: 'Feature',
      id: 'grid-2',
      geometry: {
        type: 'MultiPolygon',
        coordinates: [[[[113.1, 23.1], [113.11, 23.1], [113.11, 23.11], [113.1, 23.11], [113.1, 23.1]]]],
      },
      properties: {
        gridId: 'grid-2',
        districtId: 'district-440105',
        districtName: '海珠区',
        riskValue: 3.5,
        riskLevel: 4,
        gistarClass: 'not_significant',
        formalHotspot: false,
      },
    },
  ],
}

describe('mapGisCesiumDashboardLayerAdapter', () => {
  it('creates risk graphics as flat polygon fills with the existing risk colors', () => {
    const adapter = createMapGisCesiumDashboardLayerAdapter({ sdk, collection, mode: 'risk-level' })

    expect([adapter.riskLayer, adapter.selectedGridLayer, adapter.selectedPoiLayer]).toHaveLength(3)
    expect(adapter.riskLayer.graphics).toHaveLength(2)
    expect(adapter.riskLayer.graphics.map((graphic) => (graphic as FakeFeature).id)).toEqual(['grid-1', 'grid-2'])

    const firstGraphic = adapter.riskLayer.graphics[0] as FakeFeature
    const firstSymbol = firstGraphic.options.symbol as FakePolygonSymbol3D
    const firstSymbolLayers = Array.isArray(firstSymbol.options.symbolLayers) ? firstSymbol.options.symbolLayers : []
    const [fillLayer] = firstSymbolLayers as Array<Record<string, unknown>>
    if (!fillLayer) throw new Error('flat fill layer not created')
    expect(fillLayer).toMatchObject({ type: 'fill' })
    expect(fillLayer).not.toBeInstanceOf(FakeExtrudeSymbol3DLayer)
    expect(firstSymbolLayers).toHaveLength(1)
    expect(firstSymbolLayers.some((layer: unknown) => layer instanceof FakeExtrudeSymbol3DLayer)).toBe(false)
    expect(firstGraphic.options).not.toHaveProperty('height')
    expect(firstGraphic.options).not.toHaveProperty('extrudedHeight')

    const material = fillLayer.material as FakeColorMaterial
    const color = material.options.color as FakeColor

    expect(color.options).toMatchObject({ red: 225, green: 199, blue: 88 })
    expect(fillLayer).not.toHaveProperty('size')
    expect(fillLayer).not.toHaveProperty('height')
    expect(fillLayer).not.toHaveProperty('extrudedHeight')
    expect(firstGraphic.attributes).toMatchObject({ gridId: 'grid-1', districtName: '天河区', riskLevel: 2 })
    expect((firstGraphic.options.geometry as FakePolygon).options.spatialReference).toBeInstanceOf(FakeSpatialReference)

    adapter.destroy()
    adapter.updateRisk(collection)
    adapter.updateSelectedGrid(collection.features[0]!)
    expect(adapter.riskLayer.graphics).toHaveLength(0)
    expect(adapter.selectedGridLayer.graphics).toHaveLength(0)
    expect(adapter.selectedPoiLayer.graphics).toHaveLength(0)
  })

  it('updates existing layers for selection, POI context, mode, and collection changes', () => {
    const adapter = createMapGisCesiumDashboardLayerAdapter({ sdk, collection, mode: 'risk-level' })
    const riskLayer = adapter.riskLayer

    adapter.updateSelectedGrid(collection.features[1]!)
    adapter.updateSelectedPoi({
      type: 'Feature',
      id: 'poi-1',
      geometry: { type: 'Point', coordinates: [113.02, 23.02] },
      properties: {
        poiId: 'poi-1',
        poiType: 'hospital',
        name: '天河医院',
        gridId: 'grid-1',
        districtId: 'district-440106',
      },
    })

    expect(adapter.riskLayer).toBe(riskLayer)
    expect(adapter.selectedGridLayer.graphics).toHaveLength(1)
    expect(adapter.selectedPoiLayer.graphics).toHaveLength(1)
    const selectedGridGraphic = adapter.selectedGridLayer.graphics[0] as FakeFeature
    const selectedGridSymbol = selectedGridGraphic.options.symbol as FakePolygonSymbol3D
    const selectedGridSymbolLayers = Array.isArray(selectedGridSymbol.options.symbolLayers)
      ? selectedGridSymbol.options.symbolLayers
      : []
    const [selectedFillLayer] = selectedGridSymbolLayers as Array<Record<string, unknown>>
    if (!selectedFillLayer) throw new Error('selected flat fill layer not created')
    expect(selectedFillLayer).toMatchObject({ type: 'fill' })
    expect(selectedFillLayer).not.toBeInstanceOf(FakeExtrudeSymbol3DLayer)
    expect(selectedGridSymbolLayers.some((layer: unknown) => layer instanceof FakeExtrudeSymbol3DLayer)).toBe(false)
    expect(selectedGridGraphic.options).not.toHaveProperty('height')
    expect(selectedGridGraphic.options).not.toHaveProperty('extrudedHeight')
    expect(selectedFillLayer).not.toHaveProperty('size')
    expect((adapter.selectedPoiLayer.graphics[0] as FakeFeature).attributes).toMatchObject({ poiId: 'poi-1', name: '天河医院' })
    const poiSymbol = (adapter.selectedPoiLayer.graphics[0] as FakeFeature).options.symbol as FakeSimpleMarkerSymbol
    expect(poiSymbol).toBeInstanceOf(FakeSimpleMarkerSymbol)
    expect(poiSymbol.options).not.toHaveProperty('model')
    expect(poiSymbol.options).not.toHaveProperty('extrude')
    expect(poiSymbol.options).not.toHaveProperty('height')
    expect(poiSymbol.options).not.toHaveProperty('verticalOffset')

    adapter.setMode('hotspot')
    expect(adapter.riskLayer.graphics).toHaveLength(2)

    adapter.updateRisk({ ...collection, features: [collection.features[0]!] })
    expect(adapter.riskLayer.graphics).toHaveLength(1)
    expect(adapter.selectedGridLayer.graphics).toHaveLength(1)
  })

  it('uses exact green-yellow and dark outline for the selected flat grid', () => {
    const adapter = createMapGisCesiumDashboardLayerAdapter({ sdk, collection, mode: 'risk-level' })

    adapter.updateSelectedGrid(collection.features[0]!)

    const selectedGraphic = adapter.selectedGridLayer.graphics[0] as FakeFeature
    const selectedSymbol = selectedGraphic.options.symbol as FakePolygonSymbol3D
    const selectedSymbolLayers = Array.isArray(selectedSymbol.options.symbolLayers) ? selectedSymbol.options.symbolLayers : []
    const [fillLayer] = selectedSymbolLayers as Array<Record<string, unknown>>
    if (!fillLayer) throw new Error('selected flat fill layer not created')
    const material = fillLayer.material as FakeColorMaterial
    const color = material.options.color as FakeColor

    expect(fillLayer).toMatchObject({ type: 'fill' })
    expect(fillLayer).not.toBeInstanceOf(FakeExtrudeSymbol3DLayer)
    expect(selectedSymbolLayers).toHaveLength(1)
    expect(selectedGraphic.options).not.toHaveProperty('height')
    expect(selectedGraphic.options).not.toHaveProperty('extrudedHeight')
    expect(fillLayer).not.toHaveProperty('size')
    expect(fillLayer).not.toHaveProperty('height')
    expect(fillLayer).not.toHaveProperty('extrudedHeight')
    expect(color.options).toMatchObject({ red: 0, green: 255, blue: 85 })
    expect(color.options.alpha).toBeGreaterThanOrEqual(0.9)
    expect(color.options.alpha).toBeLessThanOrEqual(0.95)
    const outline = fillLayer.outline as Record<string, unknown>
    const outlineColor = outline.color as FakeColor
    expect(outline).toMatchObject({ size: 3.5 })
    expect(outlineColor.options).toMatchObject({ red: 15, green: 23, blue: 42, alpha: 1 })

    adapter.destroy()
  })
})
