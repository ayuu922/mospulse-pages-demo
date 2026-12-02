import { describe, expect, it, vi } from 'vitest'
import type { MultiPolygonCoordinatesVM, PolygonCoordinatesVM } from '@/types/viewModels/map'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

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

  class FakePoint extends FakeValueObject {}

  class FakeSimpleLineSymbol extends FakeValueObject {}

  class FakeSimpleFillSymbol extends FakeValueObject {}

  class FakeFont extends FakeValueObject {}

  class FakeTextSymbol extends FakeValueObject {}

  class FakeFeature extends FakeValueObject {
    readonly id?: string
    readonly geometry: unknown
    readonly attributes: Record<string, unknown>
    readonly symbol: unknown

    constructor(options: Record<string, unknown>) {
      super(options)
      this.id = options.id as string | undefined
      this.geometry = options.geometry
      this.attributes = options.attributes as Record<string, unknown> ?? {}
      this.symbol = options.symbol
    }
  }

  class FakeGraphicsLayer extends FakeValueObject {
    readonly id?: string
    visible: boolean
    graphics: FakeFeature[]

    constructor(options: Record<string, unknown> = {}) {
      super(options)
      this.id = options.id as string | undefined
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

  class FakeGeometryEngine {
    static getLabelPoint = vi.fn((geometry: FakePolygon) => {
      const coordinates = geometry.options.coordinates as number[][][]
      if (coordinates[0]?.[0]?.[0] === 999) return null
      return new FakePoint({ coordinates: [coordinates[0]![0]![0], coordinates[0]![0]![1]] })
    })
  }

  return {
    FakeColor,
    FakeSpatialReference,
    FakePolygon,
    FakeMultiPolygon,
    FakePoint,
    FakeSimpleLineSymbol,
    FakeSimpleFillSymbol,
    FakeFont,
    FakeTextSymbol,
    FakeFeature,
    FakeGraphicsLayer,
    FakeGeometryEngine,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Color: sdk.FakeColor,
  Feature: sdk.FakeFeature,
  Font: sdk.FakeFont,
  GeometryEngine: sdk.FakeGeometryEngine,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  MultiPolygon: sdk.FakeMultiPolygon,
  Point: sdk.FakePoint,
  Polygon: sdk.FakePolygon,
  SimpleFillSymbol: sdk.FakeSimpleFillSymbol,
  SimpleLineSymbol: sdk.FakeSimpleLineSymbol,
  SpatialReference: sdk.FakeSpatialReference,
  TextSymbol: sdk.FakeTextSymbol,
}))

import {
  clearSceneDistrictLayers,
  createSceneDistrictLayers,
  setSceneDistrictVisibility,
  updateSceneDistrictLayers,
} from './mapGisWebClientSceneDistrictAdapter'

type Ring = [[number, number], [number, number], [number, number], [number, number], [number, number]]

function rectangle(xmin: number, ymin: number, width = 0.1, height = 0.1): Ring {
  return [
    [xmin, ymin],
    [xmin + width, ymin],
    [xmin + width, ymin + height],
    [xmin, ymin + height],
    [xmin, ymin],
  ]
}

function polygonFeature(
  districtCode: string,
  districtName: string,
  coordinates: PolygonCoordinatesVM,
): SceneDistrictBoundaryCollectionVM['features'][number] {
  return {
    type: 'Feature',
    properties: {
      districtId: `district-${districtCode}` as `district-${string}`,
      districtName,
    },
    geometry: { type: 'Polygon', coordinates },
  }
}

function multiPolygonFeature(
  districtCode: string,
  districtName: string,
  coordinates: MultiPolygonCoordinatesVM,
): SceneDistrictBoundaryCollectionVM['features'][number] {
  return {
    type: 'Feature',
    properties: {
      districtId: `district-${districtCode}` as `district-${string}`,
      districtName,
    },
    geometry: { type: 'MultiPolygon', coordinates },
  }
}

function collection(features: SceneDistrictBoundaryCollectionVM['features']): SceneDistrictBoundaryCollectionVM {
  return { type: 'FeatureCollection', features }
}

const formalBoundaries = collection(Array.from({ length: 11 }, (_, index) => (
  polygonFeature(`44010${index + 1}`, `区县${index + 1}`, [rectangle(113 + index * 0.01, 23)])
)))

function fakeLayer(layer: unknown) {
  return layer as InstanceType<typeof sdk.FakeGraphicsLayer>
}

describe('MapGIS WebClient formal Scene district layers', () => {
  it('creates 11 boundary Features and one label Feature per formal district', () => {
    const result = createSceneDistrictLayers(formalBoundaries, true)
    const boundaryLayer = fakeLayer(result.boundaryLayer)
    const labelLayer = fakeLayer(result.labelLayer)

    expect(boundaryLayer.id).toBe('mosquito-risk-scene-district-boundaries')
    expect(labelLayer.id).toBe('mosquito-risk-scene-district-labels')
    expect(boundaryLayer.graphics).toHaveLength(11)
    expect(labelLayer.graphics).toHaveLength(11)
    expect(labelLayer.graphics.map(feature => feature.attributes.districtName)).toEqual(
      formalBoundaries.features.map(feature => feature.properties.districtName),
    )
    expect(result.boundaryCount).toBe(11)
    expect(result.labelCount).toBe(11)
    expect(result.rejectedBoundaryCount).toBe(0)
    expect(result.rejectedLabelCount).toBe(0)
  })

  it('uses transparent fills, dark teal 2px boundaries, and readable labels', () => {
    const result = createSceneDistrictLayers(collection([
      polygonFeature('440106', '天河区', [rectangle(113.3, 23.1)]),
    ]), true)
    const boundary = fakeLayer(result.boundaryLayer).graphics[0]!
    const fill = boundary.symbol as InstanceType<typeof sdk.FakeSimpleFillSymbol>
    const outline = fill.options.outline as InstanceType<typeof sdk.FakeSimpleLineSymbol>
    const label = fakeLayer(result.labelLayer).graphics[0]!
    const text = label.symbol as InstanceType<typeof sdk.FakeTextSymbol>
    const font = text.options.font as InstanceType<typeof sdk.FakeFont>

    expect((fill.options.color as InstanceType<typeof sdk.FakeColor>).channels).toEqual([31, 125, 113, 0])
    expect((outline.options.color as InstanceType<typeof sdk.FakeColor>).channels).toEqual([0, 60, 50, 1])
    expect(outline.options.width).toBe(2)
    expect(text.options.text).toBe('天河区')
    expect((text.options.color as InstanceType<typeof sdk.FakeColor>).channels).toEqual([15, 61, 57, 1])
    expect(font.options.size).toBe(14)
    expect(font.options.weight).toBe('bold')
    expect((text.options.haloColor as InstanceType<typeof sdk.FakeColor>).channels).toEqual([255, 255, 255, 1])
    expect(text.options.haloSize).toBe(2)
  })

  it('uses the largest MultiPolygon component before one label-point calculation', () => {
    sdk.FakeGeometryEngine.getLabelPoint.mockClear()
    const small = rectangle(113, 23, 0.1, 0.1)
    const large = rectangle(113.5, 23.5, 0.4, 0.3)
    const result = createSceneDistrictLayers(collection([
      multiPolygonFeature('440115', '南沙区', [[small], [large]] as MultiPolygonCoordinatesVM),
    ]), true)
    const boundary = fakeLayer(result.boundaryLayer).graphics[0]!
    const label = fakeLayer(result.labelLayer).graphics[0]!
    const geometry = boundary.geometry as InstanceType<typeof sdk.FakeMultiPolygon>
    const labelPolygon = sdk.FakeGeometryEngine.getLabelPoint.mock.calls[0]?.[0] as InstanceType<typeof sdk.FakePolygon>

    expect(geometry).toBeInstanceOf(sdk.FakeMultiPolygon)
    expect(sdk.FakeGeometryEngine.getLabelPoint).toHaveBeenCalledTimes(1)
    expect(labelPolygon.options.coordinates).toEqual([large])
    expect(label.geometry).toBeInstanceOf(sdk.FakePoint)
  })

  it('skips only invalid boundary, empty-name, non-finite, and invalid-label-point entries', () => {
    const invalidCoordinate = polygonFeature('440102', '无效坐标', [[
      [Number.NaN, 23], [113.1, 23], [113.1, 23.1], [113, 23], [Number.NaN, 23],
    ]] as PolygonCoordinatesVM)
    const emptyName = polygonFeature('440103', '', [rectangle(113.2, 23.2)])
    const invalidLabelPoint = polygonFeature('440104', '无效标签点', [rectangle(999, 999)])
    const valid = polygonFeature('440105', '海珠区', [rectangle(113.4, 23.4)])

    const result = createSceneDistrictLayers(collection([
      invalidCoordinate,
      emptyName,
      invalidLabelPoint,
      valid,
    ]), true)

    expect(fakeLayer(result.boundaryLayer).graphics).toHaveLength(3)
    expect(fakeLayer(result.labelLayer).graphics).toHaveLength(1)
    expect(result.rejectedBoundaryCount).toBe(1)
    expect(result.rejectedLabelCount).toBe(2)
    expect(fakeLayer(result.boundaryLayer).graphics.map(feature => feature.attributes.districtName)).toEqual([
      '',
      '无效标签点',
      '海珠区',
    ])
    expect(fakeLayer(result.labelLayer).graphics[0]?.attributes.districtName).toBe('海珠区')
  })

  it('updates existing layers and applies one shared visibility flag', () => {
    const first = collection([polygonFeature('440106', '天河区', [rectangle(113.3, 23.1)])])
    const next = collection([polygonFeature('440115', '南沙区', [rectangle(113.5, 22.8)])])
    const result = createSceneDistrictLayers(first, false)
    const boundaryLayer = result.boundaryLayer
    const labelLayer = result.labelLayer

    setSceneDistrictVisibility(result, true)
    expect(boundaryLayer.visible).toBe(true)
    expect(labelLayer.visible).toBe(true)
    updateSceneDistrictLayers(result, next)

    expect(result.boundaryLayer).toBe(boundaryLayer)
    expect(result.labelLayer).toBe(labelLayer)
    expect(fakeLayer(boundaryLayer).graphics[0]?.attributes.districtName).toBe('南沙区')
    expect(fakeLayer(labelLayer).graphics[0]?.attributes.districtName).toBe('南沙区')
    expect(fakeLayer(boundaryLayer).removeAll).toHaveBeenCalled()
    expect(fakeLayer(labelLayer).removeAll).toHaveBeenCalled()
    setSceneDistrictVisibility(result, false)
    expect(boundaryLayer.visible).toBe(false)
    expect(labelLayer.visible).toBe(false)
  })

  it('clears district features for columns mode and restores them for grid mode', () => {
    const result = createSceneDistrictLayers(formalBoundaries, true)
    const boundaryLayer = fakeLayer(result.boundaryLayer)
    const labelLayer = fakeLayer(result.labelLayer)

    clearSceneDistrictLayers(result)

    expect(boundaryLayer.graphics).toHaveLength(0)
    expect(labelLayer.graphics).toHaveLength(0)
    expect(boundaryLayer.visible).toBe(false)
    expect(labelLayer.visible).toBe(false)

    updateSceneDistrictLayers(result, formalBoundaries)
    setSceneDistrictVisibility(result, true)

    expect(boundaryLayer.graphics).toHaveLength(11)
    expect(labelLayer.graphics).toHaveLength(11)
    expect(boundaryLayer.visible).toBe(true)
    expect(labelLayer.visible).toBe(true)
  })

  it('handles an empty collection without throwing', () => {
    const result = createSceneDistrictLayers(collection([]), true)

    expect(fakeLayer(result.boundaryLayer).graphics).toHaveLength(0)
    expect(fakeLayer(result.labelLayer).graphics).toHaveLength(0)
    expect(result.rejectedBoundaryCount).toBe(0)
    expect(result.rejectedLabelCount).toBe(0)
  })
})
