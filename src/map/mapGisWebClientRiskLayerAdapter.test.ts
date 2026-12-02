import { describe, expect, it, vi } from 'vitest'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'
import { riskLevelPresentation, scenePoiPresentation } from '@/config/mapPresentation'

const sdk = vi.hoisted(() => {
  class FakeColor {
    readonly channels: number[]

    constructor(...channels: number[]) {
      this.channels = channels
    }
  }

  class FakeValueObject {
    constructor(public readonly options: Record<string, unknown>) {}
  }

  class FakeGeoJSONLayer extends FakeValueObject {
    url: unknown
    visible: boolean
    loaded = true
    loadStatus = 'loaded'
    extent: unknown = { xmin: 113, ymin: 23, xmax: 114, ymax: 24 }
    load = vi.fn(() => Promise.resolve(this))
    refresh = vi.fn()

    constructor(options: Record<string, unknown>) {
      super(options)
      this.url = options.url
      this.visible = options.visible as boolean
    }
  }

  class FakeUniqueValueRenderer extends FakeValueObject {}

  class FakeSimpleMarkerSymbol extends FakeValueObject {}

  class FakeGraphicsLayer extends FakeValueObject {
    readonly id?: string
    visible: boolean
    graphics: unknown[]
    add = vi.fn((graphic: unknown) => {
      this.graphics.push(graphic)
    })
    addMany = vi.fn((graphics: unknown[]) => {
      this.graphics.push(...graphics)
    })
    removeAll = vi.fn(() => {
      this.graphics = []
    })

    constructor(options: Record<string, unknown> = {}) {
      super(options)
      this.id = options.id as string | undefined
      this.visible = options.visible as boolean ?? true
      this.graphics = [...(options.graphics as unknown[] ?? [])]
    }
  }

  class FakeFeature extends FakeValueObject {
    readonly id?: string
    readonly geometry: unknown
    readonly attributes: unknown
    readonly symbol: unknown

    constructor(options: Record<string, unknown>) {
      super(options)
      this.id = options.id as string | undefined
      this.geometry = options.geometry
      this.attributes = options.attributes
      this.symbol = options.symbol
    }
  }

  class FakePolygon extends FakeValueObject {
    readonly coordinates: unknown

    constructor(options: Record<string, unknown>) {
      super(options)
      this.coordinates = options.coordinates
    }
  }

  class FakePoint extends FakeValueObject {
    readonly coordinates: unknown

    constructor(options: Record<string, unknown>) {
      super(options)
      this.coordinates = options.coordinates
    }
  }

  class FakeGeometryEngine {
    static getLabelPoint = vi.fn((geometry: FakePolygon) => {
      const coordinates = geometry.coordinates as [[[number, number]]]
      return new FakePoint({ coordinates: coordinates[0]?.[0] ?? [0, 0] })
    })
  }

  class FakeTextSymbol extends FakeValueObject {}
  class FakeFont extends FakeValueObject {}

  class FakeExtent extends FakeValueObject {
    readonly xmin: number
    readonly ymin: number
    readonly xmax: number
    readonly ymax: number

    constructor(options: Record<string, unknown>) {
      super(options)
      this.xmin = options.xmin as number
      this.ymin = options.ymin as number
      this.xmax = options.xmax as number
      this.ymax = options.ymax as number
    }
  }

  return {
    FakeColor,
    FakeValueObject,
    FakeGeoJSONLayer,
    FakeUniqueValueRenderer,
    FakeSimpleMarkerSymbol,
    FakeGraphicsLayer,
    FakeFeature,
    FakePolygon,
    FakePoint,
    FakeGeometryEngine,
    FakeTextSymbol,
    FakeFont,
    FakeExtent,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Color: sdk.FakeColor,
  Extent: sdk.FakeExtent,
  Feature: sdk.FakeFeature,
  Font: sdk.FakeFont,
  GeometryEngine: sdk.FakeGeometryEngine,
  GeoJSONLayer: sdk.FakeGeoJSONLayer,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  Point: sdk.FakePoint,
  Polygon: sdk.FakePolygon,
  SimpleFillSymbol: sdk.FakeValueObject,
  SimpleLineSymbol: sdk.FakeValueObject,
  SimpleMarkerSymbol: sdk.FakeSimpleMarkerSymbol,
  SimpleRenderer: sdk.FakeValueObject,
  SpatialReference: sdk.FakeValueObject,
  TextSymbol: sdk.FakeTextSymbol,
  UniqueValueRenderer: sdk.FakeUniqueValueRenderer,
}))

import {
  createDistrictLayer,
  createHotspotLayer,
  createPoiLayer,
  createRiskGridLayer,
  createSelectedRiskGridLayer,
  setDistrictVisibility,
  setHotspotVisibility,
  setPoiVisibility,
  setRiskGridVisibility,
  setSelectedRiskGridVisibility,
  updateDistrictLayer,
  updateHotspotLayer,
  updatePoiLayer,
  updateRiskGridLayer,
  updateSelectedRiskGridLayer,
} from './mapGisWebClientRiskLayerAdapter'
import type { MapGisRuntimeGridCollection } from './mapGisRiskRuntimeModel'
import type { ScenePoiPointCollection } from './mapGisRiskRuntimeModel'

const firstBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    properties: { districtId: 'district-440106', districtName: '天河区' },
    geometry: {
      type: 'Polygon',
      coordinates: [[[113.2, 23.1], [113.4, 23.1], [113.4, 23.3], [113.2, 23.1]]],
    },
  }],
}

const nextBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [],
}

const riskGridCollection: MapGisRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [1, 2, 3, 4].map((riskLevel) => ({
    type: 'Feature' as const,
    id: `R001_C00${riskLevel}`,
    geometry: {
      type: 'Polygon' as const,
      coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]],
    },
    properties: {
      gridId: `R001_C00${riskLevel}`,
      district: '娴嬭瘯鍖哄幙',
      districtCode: '440100',
      riskValue: riskLevel,
      riskLevel: riskLevel as 1 | 2 | 3 | 4,
      riskSource: 'monitoring' as const,
      extrusionHeight: riskLevel * 80,
    },
  })),
}

const nextRiskGridCollection: MapGisRuntimeGridCollection = {
  ...riskGridCollection,
  features: riskGridCollection.features.slice(0, 2),
}

const emptyRiskGridCollection: MapGisRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [],
}

const poiCollection: ScenePoiPointCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', id: 'school:1', geometry: { type: 'Point', coordinates: [113.005, 23.005] }, properties: { poiId: 'school:1', poiType: 'school', name: '学校', gridId: 'R001_C001', districtId: 'district-440115' } },
    { type: 'Feature', id: 'hospital:1', geometry: { type: 'Point', coordinates: [113.015, 23.015] }, properties: { poiId: 'hospital:1', poiType: 'hospital', name: '医院', gridId: 'R001_C002', districtId: 'district-440113' } },
    { type: 'Feature', id: 'market:1', geometry: { type: 'Point', coordinates: [113.025, 23.025] }, properties: { poiId: 'market:1', poiType: 'market', name: '市场', gridId: 'R001_C003', districtId: 'district-440106' } },
  ],
}

const emptyPoiCollection: ScenePoiPointCollection = {
  type: 'FeatureCollection',
  features: [],
}

const hotspotGridCollection: MapGisRuntimeGridCollection = {
  ...riskGridCollection,
  features: [
    {
      ...riskGridCollection.features[0]!,
      id: 'R001_H95',
      properties: {
        ...riskGridCollection.features[0]!.properties,
        gridId: 'R001_H95',
        gistarClass: 'hotspot_95',
        formalHotspot: true,
      },
    },
    {
      ...riskGridCollection.features[1]!,
      id: 'R001_H99',
      properties: {
        ...riskGridCollection.features[1]!.properties,
        gridId: 'R001_H99',
        gistarClass: 'hotspot_99',
        formalHotspot: true,
      },
    },
  ],
}

const multiPolygonCoordinates: [number, number][][][] = [
  [[[113.5, 22.7], [113.6, 22.7], [113.6, 22.8], [113.5, 22.7]]],
  [[[113.7, 22.6], [113.8, 22.6], [113.8, 22.7], [113.7, 22.6]]],
]

const mixedBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [
    ...firstBoundaries.features,
    {
      type: 'Feature',
      properties: { districtId: 'district-440115', districtName: '南沙区' },
      geometry: { type: 'MultiPolygon', coordinates: multiPolygonCoordinates },
    },
  ],
}

describe('mapGisWebClientRiskLayerAdapter district layer', () => {
  it('区县、热点和POI辅助GeoJSON实例使用带业务前缀的唯一ID', () => {
    const firstDistrict = createDistrictLayer(firstBoundaries, true)
    const secondDistrict = createDistrictLayer(nextBoundaries, true)
    const firstHotspot = createHotspotLayer(hotspotGridCollection, true)
    const secondHotspot = createHotspotLayer(hotspotGridCollection, true)
    const firstPoi = createPoiLayer(poiCollection, true)
    const secondPoi = createPoiLayer(poiCollection, true)
    const ids = [
      ...firstDistrict.layers,
      ...secondDistrict.layers,
      firstHotspot.layer,
      secondHotspot.layer,
      firstPoi.layer,
      secondPoi.layer,
    ].map(layer => (layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>).options.id as string)

    expect(ids).toHaveLength(new Set(ids).size)
    expect(ids.filter(id => id.startsWith('mosquito-risk-district-boundaries-'))).toHaveLength(4)
    expect(ids.filter(id => id.startsWith('mosquito-risk-hotspots-'))).toHaveLength(2)
    expect(ids.filter(id => id.startsWith('mosquito-risk-pois-'))).toHaveLength(2)
  })

  it('用原始区县GeoJSON和线渲染器创建GeoJSONLayer', () => {
    const districtLayer = createDistrictLayer(firstBoundaries, false)
    const layer = districtLayer.layers[0] as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const renderer = layer.options.renderer as InstanceType<typeof sdk.FakeValueObject>
    const fillSymbol = renderer.options.symbol as InstanceType<typeof sdk.FakeValueObject>
    const fillColor = fillSymbol.options.color as InstanceType<typeof sdk.FakeColor>
    const outline = fillSymbol.options.outline as InstanceType<typeof sdk.FakeValueObject>

    expect(layer.options).toMatchObject({
      url: firstBoundaries,
      visible: false,
    })
    expect(layer.options.id).toMatch(/^mosquito-risk-district-boundaries-polygons-/u)
    expect(districtLayer.layers).toHaveLength(2)
    expect(fillSymbol.options).toHaveProperty('color')
    expect(fillColor.channels[3]).toBe(0)
    expect(outline.options).toMatchObject({ width: 2 })
    expect((outline.options.color as InstanceType<typeof sdk.FakeColor>).channels.slice(0, 3)).toEqual([0, 60, 50])
    expect(districtLayer.labelLayer).toBeInstanceOf(sdk.FakeGraphicsLayer)
  })

  it('空区县数据初始创建时仍提供有限的MapGIS Layer范围', () => {
    const districtLayer = createDistrictLayer(nextBoundaries, true)
    const layers = districtLayer.layers as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>[]

    expect(layers.every(layer => layer.options.extent)).toBe(true)
    expect(layers.every(layer => {
      const extent = layer.options.extent as { xmin: number; ymin: number; xmax: number; ymax: number }
      return [extent.xmin, extent.ymin, extent.xmax, extent.ymax].every(Number.isFinite)
    })).toBe(true)
  })

  it('更新时让同一图层按 MapGIS load 生命周期重新解析数据', async () => {
    const districtLayer = createDistrictLayer(firstBoundaries, true)
    const layers = districtLayer.layers as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>[]

    const result = updateDistrictLayer(districtLayer, nextBoundaries)
    await Promise.resolve()

    expect(result).toBe(districtLayer)
    expect(layers[0]?.url).toBe(nextBoundaries)
    expect(layers[1]?.url).toEqual(nextBoundaries)
    expect(layers.every(layer => layer.loaded === false)).toBe(true)
    expect(layers.every(layer => layer.loadStatus === 'not-loaded')).toBe(true)
    expect(layers.every(layer => layer.extent === null)).toBe(true)
    expect(layers.every(layer => layer.load.mock.calls.length === 1)).toBe(true)
    expect(layers.every(layer => layer.refresh.mock.calls.length === 1)).toBe(true)
  })

  it('只拆分混合GeoJSON中的MultiPolygon外壳并复用原坐标，不修改输入数据', () => {
    const districtLayer = createDistrictLayer(mixedBoundaries, true)
    const polygonLayer = districtLayer.layers[0] as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const multipartLayer = districtLayer.layers[1] as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const polygons = polygonLayer.url as SceneDistrictBoundaryCollectionVM
    const multipartPolygons = multipartLayer.url as SceneDistrictBoundaryCollectionVM

    expect(polygons.features).toEqual(firstBoundaries.features)
    expect(multipartPolygons.features).toHaveLength(2)
    expect(multipartPolygons.features.every(feature => feature.geometry.type === 'Polygon')).toBe(true)
    expect(multipartPolygons.features[0]?.geometry.coordinates).toBe(multiPolygonCoordinates[0])
    expect(multipartPolygons.features[1]?.geometry.coordinates).toBe(multiPolygonCoordinates[1])
    expect(mixedBoundaries.features[1]?.geometry.type).toBe('MultiPolygon')
  })

  it('显隐只修改GeoJSONLayer.visible', () => {
    const districtLayer = createDistrictLayer(firstBoundaries, true)
    const layers = districtLayer.layers as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>[]

    setDistrictVisibility(districtLayer, false)

    expect(layers.every(layer => layer.visible === false)).toBe(true)
    expect(layers.every(layer => layer.refresh.mock.calls.length === 0)).toBe(true)
  })

  it('creates one label Feature per district and uses the largest MultiPolygon part', () => {
    const districtLayer = createDistrictLayer(mixedBoundaries, true)
    const labelLayer = districtLayer.labelLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const labels = labelLayer.graphics as Array<InstanceType<typeof sdk.FakeFeature>>
    const symbols = labels.map(label => label.symbol as InstanceType<typeof sdk.FakeTextSymbol>)

    expect(labelLayer.id).toMatch(/^mosquito-risk-district-labels-/u)
    expect(labels).toHaveLength(2)
    expect(labels.map(label => (label.attributes as { districtName: string }).districtName)).toEqual([
      firstBoundaries.features[0]!.properties.districtName,
      mixedBoundaries.features[1]!.properties.districtName,
    ])
    expect((labels[1]!.geometry as InstanceType<typeof sdk.FakePoint>).coordinates).toEqual(
      multiPolygonCoordinates[1]![0]![0],
    )
    expect(symbols.every(symbol => Number(symbol.options.font && (symbol.options.font as InstanceType<typeof sdk.FakeValueObject>).options.size) === 14)).toBe(true)
    expect(symbols.every(symbol => (symbol.options.font as InstanceType<typeof sdk.FakeValueObject>).options.weight === 'bold')).toBe(true)
    expect(symbols.every(symbol => Number(symbol.options.haloSize) === 2)).toBe(true)
    expect(labelLayer.addMany).toHaveBeenCalledOnce()
  })

  it('updates and toggles the same district label GraphicsLayer without mutating boundaries', () => {
    const districtLayer = createDistrictLayer(mixedBoundaries, true)
    const labelLayer = districtLayer.labelLayer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>
    const originalBoundaryJson = JSON.stringify(mixedBoundaries)

    updateDistrictLayer(districtLayer, nextBoundaries)
    setDistrictVisibility(districtLayer, false)

    expect(districtLayer.labelLayer).toBe(labelLayer)
    expect(labelLayer.removeAll).toHaveBeenCalledTimes(2)
    expect(labelLayer.addMany).toHaveBeenCalledTimes(2)
    expect(labelLayer.graphics).toHaveLength(0)
    expect(labelLayer.visible).toBe(false)
    expect(JSON.stringify(mixedBoundaries)).toBe(originalBoundaryJson)
  })
})

describe('mapGisWebClientRiskLayerAdapter risk grid layer', () => {
  it('uses one GeoJSONLayer with a UniqueValueRenderer over the existing riskLevel field', () => {
    const riskGridLayer = createRiskGridLayer(riskGridCollection, false)
    const layer = riskGridLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const renderer = layer.options.renderer as InstanceType<typeof sdk.FakeUniqueValueRenderer>

    expect(layer.options).toMatchObject({
      url: riskGridCollection,
      visible: false,
    })
    expect(layer.options.id).toMatch(/^mosquito-risk-grids-/u)
    expect(renderer).toBeInstanceOf(sdk.FakeUniqueValueRenderer)
    expect(renderer.options.field).toBe('riskLevel')
    const uniqueValueInfos = renderer.options.uniqueValueInfos as Array<{
      value: number
      symbol: InstanceType<typeof sdk.FakeValueObject>
    }>
    expect(uniqueValueInfos).toHaveLength(4)
    expect(uniqueValueInfos.map((info) => info.value)).toEqual([1, 2, 3, 4])
    expect(uniqueValueInfos.map((info) => (info.symbol.options.color as InstanceType<typeof sdk.FakeColor>).channels.slice(0, 3))).toEqual(
      [1, 2, 3, 4].map((level) => {
        const hex = riskLevelPresentation[level as 1 | 2 | 3 | 4].color.slice(1)
        return [
          Number.parseInt(hex.slice(0, 2), 16),
          Number.parseInt(hex.slice(2, 4), 16),
          Number.parseInt(hex.slice(4, 6), 16),
        ]
      }),
    )
  })

  it('空风险数据初始创建时仍提供有限的MapGIS Layer范围', () => {
    const riskGridLayer = createRiskGridLayer(emptyRiskGridCollection, true)
    const layer = riskGridLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const extent = layer.options.extent as { xmin: number; ymin: number; xmax: number; ymax: number }

    expect([extent.xmin, extent.ymin, extent.xmax, extent.ymax].every(Number.isFinite)).toBe(true)
  })

  it('每个风险集合都创建独立的GeoJSONLayer、URL和renderer，供原子替换使用', () => {
    const first = createRiskGridLayer(riskGridCollection, true)
    const second = createRiskGridLayer(nextRiskGridCollection, true)
    const firstLayer = first.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const secondLayer = second.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>

    expect(secondLayer).not.toBe(firstLayer)
    expect(firstLayer.options.id).toMatch(/^mosquito-risk-grids-/u)
    expect(secondLayer.options.id).toMatch(/^mosquito-risk-grids-/u)
    expect(secondLayer.options.id).not.toBe(firstLayer.options.id)
    expect(firstLayer.url).toBe(riskGridCollection)
    expect(secondLayer.url).toBe(nextRiskGridCollection)
    expect(secondLayer.options.renderer).not.toBe(firstLayer.options.renderer)
  })

  it('keeps all risk features in the single layer and updates its data through the MapGIS load lifecycle', async () => {
    const riskGridLayer = createRiskGridLayer(riskGridCollection, true)
    const layer = riskGridLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>

    updateRiskGridLayer(riskGridLayer, nextRiskGridCollection)
    await Promise.resolve()

    expect(layer.url).toBe(nextRiskGridCollection)
    expect(layer.loaded).toBe(false)
    expect(layer.loadStatus).toBe('not-loaded')
    expect(layer.extent).toBeNull()
    expect(layer.load).toHaveBeenCalledOnce()
    expect(layer.refresh).toHaveBeenCalledOnce()
    expect(riskGridLayer.layer).toBe(layer)
  })

  it('数据模式切换提交新的风险属性与颜色，旧异步加载完成不能覆盖最新模式', async () => {
    const monitoringCollection: MapGisRuntimeGridCollection = {
      ...riskGridCollection,
      features: [{
        ...riskGridCollection.features[0]!,
        properties: {
          ...riskGridCollection.features[0]!.properties,
          riskSource: 'monitoring',
          riskLevel: 1,
          riskValue: 0.95,
          fillColor: '#63b8a5',
        },
      }],
    }
    const futureCollection: MapGisRuntimeGridCollection = {
      ...monitoringCollection,
      features: [{
        ...monitoringCollection.features[0]!,
        properties: {
          ...monitoringCollection.features[0]!.properties,
          riskSource: 'future_outlook',
          riskLevel: 2,
          riskValue: 1.698,
          fillColor: '#e1c758',
        },
      }],
    }
    const riskGridLayer = createRiskGridLayer(monitoringCollection, true)
    const layer = riskGridLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const pendingLoads: Array<{ source: unknown; resolve: () => void }> = []
    let activeLoad: Promise<typeof layer> | null = null
    let loadedSource: unknown
    let renderedSource: unknown

    layer.load = vi.fn(() => {
      if (activeLoad) return activeLoad
      const source = layer.url
      activeLoad = new Promise<typeof layer>((resolve) => {
        pendingLoads.push({
          source,
          resolve: () => {
            loadedSource = source
            activeLoad = null
            resolve(layer)
          },
        })
      })
      return activeLoad
    })
    layer.refresh = vi.fn(() => {
      renderedSource = loadedSource
    })

    expect(monitoringCollection.features[0]?.properties).toMatchObject({
      riskSource: 'monitoring',
      riskLevel: 1,
      fillColor: '#63b8a5',
    })
    expect(futureCollection.features[0]?.properties).toMatchObject({
      riskSource: 'future_outlook',
      riskLevel: 2,
      fillColor: '#e1c758',
    })

    updateRiskGridLayer(riskGridLayer, monitoringCollection)
    updateRiskGridLayer(riskGridLayer, futureCollection)

    expect(pendingLoads.map(({ source }) => source)).toEqual([
      monitoringCollection,
    ])

    pendingLoads[0]!.resolve()
    await Promise.resolve()
    await Promise.resolve()
    expect(pendingLoads.map(({ source }) => source)).toEqual([
      monitoringCollection,
      futureCollection,
    ])

    pendingLoads[1]!.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(layer.url).toBe(futureCollection)
    expect(renderedSource).toBe(futureCollection)
    expect(layer.refresh).toHaveBeenCalledOnce()
  })

  it('快速经过空集合时不会复用首个pending load而把空结果作为最终可见内容', async () => {
    const emptyCollection = emptyRiskGridCollection
    const nextCollection: MapGisRuntimeGridCollection = {
      ...riskGridCollection,
      features: [riskGridCollection.features[0]!],
    }
    const riskGridLayer = createRiskGridLayer(riskGridCollection, true)
    const layer = riskGridLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    let activeLoad: Promise<typeof layer> | null = null
    const pendingLoads: Array<{ source: unknown; resolve: () => void }> = []
    let loadedSource: unknown = undefined
    let renderedSource: unknown

    layer.load = vi.fn(() => {
      if (activeLoad) return activeLoad
      const sourceAtLoad = layer.url
      activeLoad = new Promise<typeof layer>((resolve) => {
        pendingLoads.push({
          source: sourceAtLoad,
          resolve: () => {
            loadedSource = sourceAtLoad
            activeLoad = null
            resolve(layer)
          },
        })
      })
      return activeLoad
    })
    layer.refresh = vi.fn(() => {
      renderedSource = loadedSource
    })

    updateRiskGridLayer(riskGridLayer, emptyCollection)
    updateRiskGridLayer(riskGridLayer, nextCollection)

    expect(layer.load).toHaveBeenCalledOnce()
    expect(pendingLoads).toHaveLength(1)
    expect(pendingLoads[0]?.source).toBe(emptyCollection)
    expect(layer.url).toBe(nextCollection)

    pendingLoads[0]!.resolve()
    await Promise.resolve()
    await Promise.resolve()
    expect(layer.load).toHaveBeenCalledTimes(2)
    expect(pendingLoads).toHaveLength(2)
    expect(pendingLoads[1]?.source).toBe(nextCollection)

    pendingLoads[1]!.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(renderedSource).toBe(nextCollection)
  })

  it('controls visibility on the same GeoJSONLayer', () => {
    const riskGridLayer = createRiskGridLayer(riskGridCollection, true)
    const layer = riskGridLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>

    setRiskGridVisibility(riskGridLayer, false)

    expect(layer.visible).toBe(false)
    expect(layer.refresh).not.toHaveBeenCalled()
  })

  it('uses one GeoJSONLayer with a gistarClass UniqueValueRenderer and formal hotspot colors', () => {
    const hotspotLayer = createHotspotLayer(hotspotGridCollection, true)
    const layer = hotspotLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const renderer = layer.options.renderer as InstanceType<typeof sdk.FakeUniqueValueRenderer>

    expect(layer.options).toMatchObject({
      url: hotspotGridCollection,
      visible: true,
    })
    expect(layer.options.id).toMatch(/^mosquito-risk-hotspots-/u)
    expect(renderer).toBeInstanceOf(sdk.FakeUniqueValueRenderer)
    expect(renderer.options.field).toBe('gistarClass')

    const infos = renderer.options.uniqueValueInfos as Array<{
      value: string
      symbol: InstanceType<typeof sdk.FakeValueObject>
    }>
    expect(infos.map((info) => info.value)).toEqual(['hotspot_95', 'hotspot_99'])
    expect(infos.map((info) => (info.symbol.options.color as InstanceType<typeof sdk.FakeColor>).channels.slice(0, 3))).toEqual([
      [0xdf, 0x5b, 0x52],
      [0xa9, 0x36, 0x3d],
    ])
    expect(infos.every((info) => {
      const symbol = info.symbol
      const fillColor = symbol.options.color as InstanceType<typeof sdk.FakeColor>
      const outline = symbol.options.outline as InstanceType<typeof sdk.FakeValueObject>
      return (fillColor.channels[3] ?? 0) < 0.2 && Number(outline.options.width) > 1
    })).toBe(true)
  })

  it('updates the same hotspot GeoJSONLayer and preserves the source collection', async () => {
    const hotspotLayer = createHotspotLayer(hotspotGridCollection, true)
    const nextHotspotCollection: MapGisRuntimeGridCollection = {
      ...hotspotGridCollection,
      features: [hotspotGridCollection.features[1]!],
    }
    const layer = hotspotLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const snapshot = JSON.stringify(hotspotGridCollection)

    const result = updateHotspotLayer(hotspotLayer, nextHotspotCollection)
    await Promise.resolve()

    expect(result).toBe(hotspotLayer)
    expect(hotspotLayer.layer).toBe(layer)
    expect(layer.url).toBe(nextHotspotCollection)
    expect(layer.load).toHaveBeenCalledOnce()
    expect(layer.refresh).toHaveBeenCalledOnce()
    expect(JSON.stringify(hotspotGridCollection)).toBe(snapshot)
  })

  it('空热点集合安全隐藏，显隐只作用于热点GeoJSONLayer', () => {
    const emptyHotspotLayer = createHotspotLayer(emptyRiskGridCollection, true)
    const emptyLayer = emptyHotspotLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const activeHotspotLayer = createHotspotLayer(hotspotGridCollection, true)
    const activeLayer = activeHotspotLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>

    expect(emptyLayer.visible).toBe(false)
    setHotspotVisibility(emptyHotspotLayer, true)
    expect(emptyLayer.visible).toBe(false)

    setHotspotVisibility(activeHotspotLayer, false)
    expect(activeLayer.visible).toBe(false)
    setHotspotVisibility(activeHotspotLayer, true)
    expect(activeLayer.visible).toBe(true)
    expect(activeLayer.refresh).not.toHaveBeenCalled()
  })

  it('uses one POI GeoJSONLayer with a poiType UniqueValueRenderer and the three formal marker classes', () => {
    const poiLayer = createPoiLayer(poiCollection, true)
    const layer = poiLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const renderer = layer.options.renderer as InstanceType<typeof sdk.FakeUniqueValueRenderer>

    expect(layer.options).toMatchObject({
      url: poiCollection,
      visible: true,
    })
    expect(layer.options.id).toMatch(/^mosquito-risk-pois-/u)
    expect(renderer).toBeInstanceOf(sdk.FakeUniqueValueRenderer)
    expect(renderer.options.field).toBe('poiType')

    const infos = renderer.options.uniqueValueInfos as Array<{
      value: string
      symbol: InstanceType<typeof sdk.FakeSimpleMarkerSymbol>
    }>
    expect(infos.map((info) => info.value)).toEqual(['school', 'hospital', 'market'])
    expect(infos.every((info) => info.symbol instanceof sdk.FakeSimpleMarkerSymbol)).toBe(true)
    expect(infos.map((info) => (info.symbol.options.color as InstanceType<typeof sdk.FakeColor>).channels.slice(0, 3))).toEqual(
      (['school', 'hospital', 'market'] as const).map((poiType) => {
        const hex = scenePoiPresentation[poiType].color.slice(1)
        return [
          Number.parseInt(hex.slice(0, 2), 16),
          Number.parseInt(hex.slice(2, 4), 16),
          Number.parseInt(hex.slice(4, 6), 16),
        ]
      }),
    )
    expect(infos.every((info) => info.symbol.options.outline instanceof sdk.FakeValueObject)).toBe(true)
    expect(infos.every((info) => Number((info.symbol.options.outline as InstanceType<typeof sdk.FakeValueObject>).options.width) > 0)).toBe(true)
  })

  it('updates one POI layer, hides empty data, and restores visibility when valid data returns', async () => {
    const poiLayer = createPoiLayer(emptyPoiCollection, true)
    const layer = poiLayer.layer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>

    expect(layer.visible).toBe(false)
    updatePoiLayer(poiLayer, poiCollection, true)
    await Promise.resolve()

    expect(poiLayer.layer).toBe(layer)
    expect(layer.url).toBe(poiCollection)
    expect(layer.visible).toBe(true)
    expect(layer.load).toHaveBeenCalledOnce()
    expect(layer.refresh).toHaveBeenCalledOnce()

    updatePoiLayer(poiLayer, emptyPoiCollection, true)
    await Promise.resolve()
    expect(layer.visible).toBe(false)

    const refreshCallsBeforeVisibilityChange = layer.refresh.mock.calls.length
    setPoiVisibility(poiLayer, false)
    expect(layer.visible).toBe(false)
    updatePoiLayer(poiLayer, poiCollection, false)
    await Promise.resolve()
    expect(layer.visible).toBe(false)
    setPoiVisibility(poiLayer, true)
    expect(layer.visible).toBe(true)
    expect(layer.refresh.mock.calls.length).toBe(refreshCallsBeforeVisibilityChange + 1)
  })

  it('creates an independent one-feature highlight GraphicsLayer with a MapGIS Polygon Feature', () => {
    const selectedLayer = createSelectedRiskGridLayer(riskGridCollection, 'R001_C002', true)
    const layer = selectedLayer.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

    expect(layer).toBeInstanceOf(sdk.FakeGraphicsLayer)
    expect(layer).not.toBeInstanceOf(sdk.FakeGeoJSONLayer)

    const selectedFeature = layer.graphics[0] as InstanceType<typeof sdk.FakeFeature>
    const geometry = selectedFeature.geometry as InstanceType<typeof sdk.FakePolygon>
    const symbol = selectedFeature.symbol as InstanceType<typeof sdk.FakeValueObject>
    const outline = symbol.options.outline as InstanceType<typeof sdk.FakeValueObject>

    expect(layer.id).toBe('mosquito-selected-risk-grid')
    expect(layer.visible).toBe(true)
    expect(layer.graphics).toHaveLength(1)
    expect(selectedFeature).toBeInstanceOf(sdk.FakeFeature)
    expect(selectedFeature.id).toBe('R001_C002')
    expect(geometry).toBeInstanceOf(sdk.FakePolygon)
    expect(geometry.coordinates).toEqual(riskGridCollection.features[1]!.geometry.coordinates)
    expect(selectedFeature.attributes).toMatchObject({
      ...riskGridCollection.features[1]!.properties,
      gridId: 'R001_C002',
    })
    expect(symbol.options).toHaveProperty('color')
    const fillColor = symbol.options.color as InstanceType<typeof sdk.FakeColor>
    const outlineColor = outline.options.color as InstanceType<typeof sdk.FakeColor>
    expect(fillColor.channels).toEqual([255, 235, 59, 0.8])
    expect(outlineColor.channels.slice(0, 3)).toEqual([15, 23, 42])
    expect(fillColor.channels[3]).toBe(0.8)
    expect(outline.options.width).toBe(3.5)
  })

  it('safely hides an empty or unmatched selection in an empty GraphicsLayer', () => {
    const noSelection = createSelectedRiskGridLayer(riskGridCollection, null, true)
    const unmatchedSelection = createSelectedRiskGridLayer(riskGridCollection, 'R999_C999', true)

    for (const adapter of [noSelection, unmatchedSelection]) {
      const layer = adapter.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

      expect(layer).toBeInstanceOf(sdk.FakeGraphicsLayer)
      expect(layer.graphics).toHaveLength(0)
      expect(layer.visible).toBe(false)
    }
  })

  it('updates the same GraphicsLayer with one new Feature and never mutates the source collection', () => {
    const selectedLayer = createSelectedRiskGridLayer(riskGridCollection, 'R001_C001', true)
    const originalCollection = JSON.stringify(riskGridCollection)
    const layer = selectedLayer.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

    expect(layer).toBeInstanceOf(sdk.FakeGraphicsLayer)

    const result = updateSelectedRiskGridLayer(
      selectedLayer,
      riskGridCollection,
      'R001_C003',
      true,
    )

    expect(result).toBe(selectedLayer)
    expect(layer.graphics).toHaveLength(1)
    expect((layer.graphics[0] as InstanceType<typeof sdk.FakeFeature>).id).toBe('R001_C003')
    expect(layer.removeAll).toHaveBeenCalledTimes(2)
    expect(layer.add).toHaveBeenCalledTimes(2)
    expect(JSON.stringify(riskGridCollection)).toBe(originalCollection)
  })

  it('keeps visibility safe across hidden, cleared, and restored selections', () => {
    const selectedLayer = createSelectedRiskGridLayer(riskGridCollection, 'R001_C001', true)
    const layer = selectedLayer.layer as unknown as InstanceType<typeof sdk.FakeGraphicsLayer>

    expect(layer).toBeInstanceOf(sdk.FakeGraphicsLayer)

    setSelectedRiskGridVisibility(selectedLayer, false)

    expect(layer.visible).toBe(false)
    expect(layer.graphics).toHaveLength(1)

    updateSelectedRiskGridLayer(selectedLayer, riskGridCollection, null, true)
    expect(layer.visible).toBe(false)
    expect(layer.graphics).toHaveLength(0)

    updateSelectedRiskGridLayer(selectedLayer, nextRiskGridCollection, 'R001_C002', true)
    expect(layer.visible).toBe(true)
    expect(layer.graphics).toHaveLength(1)
    expect((layer.graphics[0] as InstanceType<typeof sdk.FakeFeature>).id).toBe('R001_C002')
  })
})
