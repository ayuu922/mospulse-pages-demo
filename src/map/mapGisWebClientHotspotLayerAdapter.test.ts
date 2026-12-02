import { describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => {
  class FakeValueObject {
    constructor(public readonly options: Record<string, unknown>) {}
  }

  class FakeGeoJSONLayer extends FakeValueObject {
    visible: boolean
    load = vi.fn(() => Promise.resolve(this))
    destroy = vi.fn()

    constructor(options: Record<string, unknown>) {
      super(options)
      this.visible = options.visible as boolean
    }
  }

  class FakeGraphicsLayer extends FakeValueObject {
    visible: boolean
    graphics: unknown[] = []
    add = vi.fn((graphic: unknown) => this.graphics.push(graphic))
    addMany = vi.fn((graphics: unknown[]) => this.graphics.push(...graphics))
    removeAll = vi.fn(() => { this.graphics = [] })
    destroy = vi.fn()

    constructor(options: Record<string, unknown>) {
      super(options)
      this.visible = options.visible as boolean
    }
  }

  class FakeFeature extends FakeValueObject {}
  class FakePolygon extends FakeValueObject {}
  class FakePoint extends FakeValueObject {}
  class FakeSpatialReference extends FakeValueObject {}
  class FakeExtent extends FakeValueObject {}

  return {
    FakeValueObject,
    FakeGeoJSONLayer,
    FakeGraphicsLayer,
    FakeFeature,
    FakePolygon,
    FakePoint,
    FakeSpatialReference,
    FakeExtent,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Color: sdk.FakeValueObject,
  Extent: sdk.FakeExtent,
  Feature: sdk.FakeFeature,
  Font: sdk.FakeValueObject,
  GeoJSONLayer: sdk.FakeGeoJSONLayer,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  Point: sdk.FakePoint,
  Polygon: sdk.FakePolygon,
  SimpleFillSymbol: sdk.FakeValueObject,
  SimpleLineSymbol: sdk.FakeValueObject,
  SpatialReference: sdk.FakeSpatialReference,
  TextSymbol: sdk.FakeValueObject,
  UniqueValueRenderer: sdk.FakeValueObject,
}))

import {
  createHotspotGridLayer,
  createSelectedHotspotGridLayer,
  setHotspotGridVisibility,
  setSelectedHotspotGridVisibility,
} from './mapGisWebClientHotspotLayerAdapter'
import type { MapGisHotspotGridCollection } from './mapGisHotspotRuntimeModel'

const collection: MapGisHotspotGridCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'G001',
    geometry: {
      type: 'Polygon',
      coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]],
    },
    properties: { gridId: 'G001', district: '天河区', fillColor: '#d95757' },
  }],
}

describe('mapGisWebClientHotspotLayerAdapter', () => {
  it('创建带热点颜色 renderer 的二维 GeoJSON 图层', () => {
    const adapter = createHotspotGridLayer(collection, true)
    const gridLayer = adapter.layer as unknown as {
      options: Record<string, unknown>
    }

    expect(gridLayer.options.url).toBe(collection)
    expect(gridLayer.options.visible).toBe(true)
    expect(gridLayer.options.renderer).toMatchObject({ options: { field: 'fillColor' } })
  })

  it('选中层是独立平面 Polygon Graphic，并按可见性置于格网之上', () => {
    const selected = createSelectedHotspotGridLayer(collection, 'G001', true)
    const selectedLayer = selected.layer as unknown as { graphics: unknown[] }

    expect(selected.hasFeature).toBe(true)
    expect(selectedLayer.graphics).toHaveLength(1)
    expect((selectedLayer.graphics[0] as { options?: { id?: string } }).options?.id).toBe('G001')
    expect(selected.layer.visible).toBe(true)

    setHotspotGridVisibility({ layer: createHotspotGridLayer(collection, true).layer }, false)
    setSelectedHotspotGridVisibility(selected, false)
    expect(selected.layer.visible).toBe(false)
  })
})
