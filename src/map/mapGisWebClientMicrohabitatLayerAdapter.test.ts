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
    removeAll = vi.fn(() => { this.graphics = [] })
    destroy = vi.fn()

    constructor(options: Record<string, unknown>) {
      super(options)
      this.visible = options.visible as boolean
    }
  }

  return {
    FakeGeoJSONLayer,
    FakeGraphicsLayer,
    FakeValueObject,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Color: sdk.FakeValueObject,
  Extent: sdk.FakeValueObject,
  Feature: sdk.FakeValueObject,
  GeoJSONLayer: sdk.FakeGeoJSONLayer,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  Polygon: sdk.FakeValueObject,
  SimpleFillSymbol: sdk.FakeValueObject,
  SimpleLineSymbol: sdk.FakeValueObject,
  SpatialReference: sdk.FakeValueObject,
  UniqueValueRenderer: sdk.FakeValueObject,
}))

import {
  createMicrohabitatGridLayer,
  createSelectedMicrohabitatGridLayer,
  setMicrohabitatGridVisibility,
  setSelectedMicrohabitatGridVisibility,
} from './mapGisWebClientMicrohabitatLayerAdapter'
import type { MapGisMicrohabitatGridCollection } from './mapGisMicrohabitatRuntimeModel'

const collection: MapGisMicrohabitatGridCollection = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    id: 'G001',
    geometry: {
      type: 'Polygon',
      coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]],
    },
    properties: { gridId: 'G001', district: '天河区', fillColor: '#4f9187' },
  }],
}

describe('mapGisWebClientMicrohabitatLayerAdapter', () => {
  it('创建二维环境贡献 GeoJSON 图层并沿用页面颜色', () => {
    const adapter = createMicrohabitatGridLayer(collection, true)
    const layer = adapter.layer as unknown as { options: Record<string, unknown> }

    expect(layer.options.url).toBe(collection)
    expect(layer.options.visible).toBe(true)
    expect(layer.options.renderer).toMatchObject({ options: { field: 'fillColor' } })
  })

  it('选中网格使用独立平面 Polygon Graphic，并可随网格显隐同步', () => {
    const selected = createSelectedMicrohabitatGridLayer(collection, 'G001', true)
    const layer = selected.layer as unknown as { graphics: unknown[] }

    expect(selected.hasFeature).toBe(true)
    expect(layer.graphics).toHaveLength(1)
    expect((layer.graphics[0] as { options?: { id?: string } }).options?.id).toBe('G001')
    expect(selected.layer.visible).toBe(true)

    setMicrohabitatGridVisibility({ layer: createMicrohabitatGridLayer(collection, true).layer }, false)
    setSelectedMicrohabitatGridVisibility(selected, false)
    expect(selected.layer.visible).toBe(false)
  })
})
