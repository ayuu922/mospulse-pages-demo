import { describe, expect, it, vi } from 'vitest'
import type { DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { DashboardRuntimeGridCollection } from './mapGisDashboardRuntimeModel'

const sdk = vi.hoisted(() => {
  class FakeValueObject {
    constructor(public readonly options: Record<string, unknown>) {}
  }

  class FakeGeoJSONLayer extends FakeValueObject {
    static instances: FakeGeoJSONLayer[] = []
    url: object | string
    renderer: unknown
    visible = true
    loaded = true
    loadStatus = 'loaded'
    loadError: unknown = null
    extent: unknown = null
    static loads: Array<Promise<unknown>> = []
    load = vi.fn(() => FakeGeoJSONLayer.loads.shift() ?? Promise.resolve(this))
    refresh = vi.fn(() => undefined)

    constructor(options: Record<string, unknown>) {
      super(options)
      this.url = options.url as object | string
      this.renderer = options.renderer
      this.visible = options.visible as boolean ?? true
      FakeGeoJSONLayer.instances.push(this)
    }
  }

  class FakeGraphicsLayer extends FakeValueObject {
    graphics: unknown[]
    visible = true
    add = vi.fn((graphic: unknown) => this.graphics.push(graphic))
    addMany = vi.fn((graphics: unknown[]) => this.graphics.push(...graphics))
    removeAll = vi.fn(() => { this.graphics = [] })

    constructor(options: Record<string, unknown> = {}) {
      super(options)
      this.graphics = [...(options.graphics as unknown[] ?? [])]
      this.visible = options.visible as boolean ?? true
    }
  }

  return {
    FakeGeoJSONLayer,
    FakeGraphicsLayer,
    FakeFeature: class extends FakeValueObject {},
    FakePoint: class extends FakeValueObject {},
    FakePolygon: class extends FakeValueObject {},
    FakeSpatialReference: class extends FakeValueObject {},
    FakeColor: class extends FakeValueObject {},
    FakeSimpleFillSymbol: class extends FakeValueObject {},
    FakeSimpleLineSymbol: class extends FakeValueObject {},
    FakeSimpleMarkerSymbol: class extends FakeValueObject {},
    FakeSimpleRenderer: class extends FakeValueObject {},
    FakeUniqueValueRenderer: class extends FakeValueObject {},
    FakeClassBreakRenderer: class extends FakeValueObject {},
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  ClassBreakRenderer: sdk.FakeClassBreakRenderer,
  Color: sdk.FakeColor,
  Feature: sdk.FakeFeature,
  GeoJSONLayer: sdk.FakeGeoJSONLayer,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  Point: sdk.FakePoint,
  Polygon: sdk.FakePolygon,
  SimpleFillSymbol: sdk.FakeSimpleFillSymbol,
  SimpleLineSymbol: sdk.FakeSimpleLineSymbol,
  SimpleMarkerSymbol: sdk.FakeSimpleMarkerSymbol,
  SimpleRenderer: sdk.FakeSimpleRenderer,
  SpatialReference: sdk.FakeSpatialReference,
  UniqueValueRenderer: sdk.FakeUniqueValueRenderer,
}))

import {
  createDashboardLayerAdapter,
  updateDashboardRiskLayer,
  updateDashboardSelectedGrid,
  updateDashboardSelectedPoi,
} from './mapGisDashboardLayerAdapter'

const collection = (suffix = ''): DashboardRuntimeGridCollection => ({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: `grid-a${suffix}`,
      geometry: { type: 'Polygon', coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] },
      properties: {
        gridId: `grid-a${suffix}`,
        districtId: 'district-440106',
        districtName: '天河区',
        riskValue: 1.2,
        riskLevel: 2,
        gistarClass: 'hotspot_95',
        formalHotspot: false,
      },
    },
    {
      type: 'Feature',
      id: `grid-b${suffix}`,
      geometry: { type: 'Polygon', coordinates: [[[113.02, 23], [113.03, 23], [113.03, 23.01], [113.02, 23.01], [113.02, 23]]] },
      properties: {
        gridId: `grid-b${suffix}`,
        districtId: 'district-440106',
        districtName: '天河区',
        riskValue: 2.5,
        riskLevel: 3,
        gistarClass: 'hotspot_99',
        formalHotspot: true,
      },
    },
  ],
})

const poi: DashboardPoiVM = {
  poiId: 'poi-1',
  name: '天河医院',
  poiType: 'hospital',
  longitude: 113.02,
  latitude: 23.02,
  districtId: 'district-440106',
  districtName: '天河区',
  gridId: 'grid-a',
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

describe('mapGisDashboardLayerAdapter', () => {
  it('creates exactly one risk GeoJSONLayer and two selected GraphicsLayers', () => {
    const adapter = createDashboardLayerAdapter(collection(), 'risk-level', { sourceMode: 'inline' })

    expect(adapter.riskLayer).toBeInstanceOf(sdk.FakeGeoJSONLayer)
    expect(adapter.selectedGridLayer).toBeInstanceOf(sdk.FakeGraphicsLayer)
    expect(adapter.selectedPoiLayer).toBeInstanceOf(sdk.FakeGraphicsLayer)
    expect(adapter.selectedGridFeatureCount).toBe(0)
    expect(adapter.selectedPoiFeatureCount).toBe(0)
    expect(sdk.FakeGeoJSONLayer.instances).toHaveLength(1)
  })

  it('updates the same risk layer asynchronously and refreshes after loading', async () => {
    const adapter = createDashboardLayerAdapter(collection(), 'risk-level', { sourceMode: 'inline' })
    const layer = adapter.riskLayer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const initialRenderer = layer.renderer

    await updateDashboardRiskLayer(adapter, collection('-next'), 'rmax')

    expect(adapter.riskLayer).toBe(layer)
    expect(layer.url).toEqual(collection('-next'))
    expect(layer.renderer).not.toBe(initialRenderer)
    expect(layer.load).toHaveBeenCalledOnce()
    expect(layer.refresh).toHaveBeenCalledOnce()
  })

  it('keeps only the latest serial update and does not write after destroy', async () => {
    const adapter = createDashboardLayerAdapter(collection(), 'risk-level', { sourceMode: 'inline' })
    const layer = adapter.riskLayer as unknown as InstanceType<typeof sdk.FakeGeoJSONLayer>
    const first = deferred<unknown>()
    const second = deferred<unknown>()
    sdk.FakeGeoJSONLayer.loads.push(first.promise, second.promise)

    const firstUpdate = updateDashboardRiskLayer(adapter, collection('-a'), 'risk-level')
    const secondUpdate = updateDashboardRiskLayer(adapter, collection('-b'), 'hotspot')
    first.resolve(layer)
    await firstUpdate
    second.resolve(layer)
    await secondUpdate

    expect(layer.url).toEqual(collection('-b'))
    expect(layer.refresh).toHaveBeenCalledOnce()

    const late = deferred<unknown>()
    sdk.FakeGeoJSONLayer.loads.push(late.promise)
    const lateUpdate = updateDashboardRiskLayer(adapter, collection('-late'), 'rmax')
    adapter.destroy()
    late.resolve(layer)
    await lateUpdate
    expect(layer.refresh).toHaveBeenCalledOnce()
    expect(adapter.selectedGridFeatureCount).toBe(0)
    expect(adapter.selectedPoiFeatureCount).toBe(0)
  })

  it('keeps selected layers at zero or one feature and performs no URL allocation in inline mode', () => {
    const adapter = createDashboardLayerAdapter(collection(), 'risk-level', { sourceMode: 'inline' })
    updateDashboardSelectedGrid(adapter, collection(), 'grid-a')
    updateDashboardSelectedPoi(adapter, poi)

    expect(adapter.selectedGridFeatureCount).toBe(1)
    expect(adapter.selectedPoiFeatureCount).toBe(1)
    expect(adapter.selectedGridLayer.add).toHaveBeenCalledOnce()
    expect(adapter.selectedPoiLayer.add).toHaveBeenCalledOnce()

    updateDashboardSelectedGrid(adapter, collection(), null)
    updateDashboardSelectedPoi(adapter, null)
    expect(adapter.selectedGridFeatureCount).toBe(0)
    expect(adapter.selectedPoiFeatureCount).toBe(0)
  })
})
