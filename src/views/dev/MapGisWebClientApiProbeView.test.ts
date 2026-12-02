// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => {
  const createdMaps: FakeMap[] = []
  const createdViews: FakeMapView[] = []
  const createdGeoJsonLayers: FakeGeoJSONLayer[] = []
  const createdGraphicsLayers: FakeGraphicsLayer[] = []
  const createdBasemaps: FakeBasemap[] = []
  const createdWebTileLayers: FakeWebTileLayer[] = []
  const createdCollections: FakeCollection[] = []
  const createdUniqueValueRenderers: FakeUniqueValueRenderer[] = []
  const createdExtents: FakeExtent[] = []

  class FakeMap {
    add = vi.fn<(layer: unknown) => void>()

    constructor(public readonly options: Record<string, unknown> = {}) {
      createdMaps.push(this)
    }
  }

  class FakeBasemap {
    constructor(public readonly options: Record<string, unknown>) {
      createdBasemaps.push(this)
    }
  }

  class FakeWebTileLayer {
    visible: boolean

    constructor(public readonly options: Record<string, unknown>) {
      this.visible = options.visible !== false
      createdWebTileLayers.push(this)
    }
  }

  class FakeCollection {
    constructor(public readonly items: unknown[] = []) {
      createdCollections.push(this)
    }
  }

  class FakeGeoJSONLayer {
    visible: boolean
    loaded = true
    loadStatus = 'loaded'
    loadError: unknown = null
    extent = { xmin: 113.269, ymin: 23.121, xmax: 113.281, ymax: 23.129 }

    constructor(public readonly options: Record<string, unknown>) {
      this.visible = options.visible !== false
      createdGeoJsonLayers.push(this)
    }
  }

  class FakeGraphicsLayer {
    visible: boolean

    constructor(public readonly options: Record<string, unknown> = {}) {
      this.visible = options.visible !== false
      createdGraphicsLayers.push(this)
    }
  }

  class FakeMapView {
    flyTo = vi.fn<(options: Record<string, unknown>) => void>()
    goTo = vi.fn<(target: Record<string, unknown>, options?: Record<string, unknown>) => Promise<boolean>>(
      async () => true,
    )
    hitTest = vi.fn<(screenPoint: { x: number; y: number }) => Array<Record<string, unknown>>>(() => [])
    destroy = vi.fn<() => void>()
    private handlers = new Map<string, Array<(event?: unknown) => void>>()

    constructor(public readonly options: Record<string, unknown>) {
      createdViews.push(this)
    }

    on(event: string, handler: (event?: unknown) => void) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler])
      if (event === 'loaded') queueMicrotask(handler)
      return this
    }

    emit(event: string, payload?: unknown) {
      this.handlers.get(event)?.forEach((handler) => handler(payload))
    }
  }

  class FakePoint {
    constructor(public readonly options: Record<string, unknown>) {}
  }

  class FakeValueObject {
    constructor(public readonly options: unknown) {}
  }

  class FakeUniqueValueRenderer {
    constructor(public readonly options: Record<string, unknown>) {
      createdUniqueValueRenderers.push(this)
    }
  }

  class FakeExtent {
    constructor(public readonly options: Record<string, unknown>) {
      createdExtents.push(this)
    }
  }

  class FakeColor {
    constructor(
      public readonly red: number,
      public readonly green: number,
      public readonly blue: number,
      public readonly alpha = 1,
    ) {}
  }

  return {
    createdMaps,
    createdViews,
    createdGeoJsonLayers,
    createdGraphicsLayers,
    createdBasemaps,
    createdWebTileLayers,
    createdCollections,
    createdUniqueValueRenderers,
    createdExtents,
    FakeMap,
    FakeBasemap,
    FakeWebTileLayer,
    FakeCollection,
    FakeGeoJSONLayer,
    FakeGraphicsLayer,
    FakeMapView,
    FakePoint,
    FakeValueObject,
    FakeUniqueValueRenderer,
    FakeExtent,
    FakeColor,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Basemap: sdk.FakeBasemap,
  Color: sdk.FakeColor,
  Collection: sdk.FakeCollection,
  Extent: sdk.FakeExtent,
  GeoJSONLayer: sdk.FakeGeoJSONLayer,
  GraphicsLayer: sdk.FakeGraphicsLayer,
  Map: sdk.FakeMap,
  Point: sdk.FakePoint,
  SimpleFillSymbol: sdk.FakeValueObject,
  SimpleLineSymbol: sdk.FakeValueObject,
  SimpleRenderer: sdk.FakeValueObject,
  SpatialReference: sdk.FakeValueObject,
  UniqueValueRenderer: sdk.FakeUniqueValueRenderer,
  ViewEventType: { loaded: 'loaded', immediateClick: 'immediate-click' },
  WebTileLayer: sdk.FakeWebTileLayer,
}))

vi.mock('@mapgis/webclient-mapboxgl-plugin', () => ({
  MapView: sdk.FakeMapView,
}))

import MapGisWebClientApiProbeView from './MapGisWebClientApiProbeView.vue'

beforeEach(() => {
  sdk.createdMaps.length = 0
  sdk.createdViews.length = 0
  sdk.createdGeoJsonLayers.length = 0
  sdk.createdGraphicsLayers.length = 0
  sdk.createdBasemaps.length = 0
  sdk.createdWebTileLayers.length = 0
  sdk.createdCollections.length = 0
  sdk.createdUniqueValueRenderers.length = 0
  sdk.createdExtents.length = 0
})

afterEach(() => vi.restoreAllMocks())

describe('MapGisWebClientApiProbeView', () => {
  it('通过WebClient Map和MapView加载GeoJSON polygon，并创建GraphicsLayer能力探针', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()

    expect(sdk.createdMaps).toHaveLength(1)
    expect(sdk.createdViews).toHaveLength(1)
    expect(sdk.createdGeoJsonLayers).toHaveLength(1)
    expect(sdk.createdGraphicsLayers).toHaveLength(1)
    expect(sdk.createdMaps[0]?.add.mock.calls.map(([layer]) => layer)).toEqual([
      sdk.createdGeoJsonLayers[0],
      sdk.createdGraphicsLayers[0],
    ])
    const geoJson = sdk.createdGeoJsonLayers[0]?.options.url as {
      type: string
      features: Array<{ geometry: { type: string } }>
    }
    expect(geoJson.type).toBe('FeatureCollection')
    expect(geoJson.features).toHaveLength(4)
    expect(geoJson.features[0]?.geometry.type).toBe('Polygon')
    expect(wrapper.text()).toContain('GeoJSON risk grids 已加载')
    expect(wrapper.text()).toContain('GeoJSONLayer loaded=true / loaded')
    expect(wrapper.text()).toContain('GraphicsLayer 已创建')
    expect(sdk.createdViews[0]?.goTo).toHaveBeenCalledOnce()
    const [goToTarget, goToOptions] = sdk.createdViews[0]?.goTo.mock.calls[0] ?? []
    expect(goToTarget).toEqual({ target: sdk.createdExtents[0] })
    expect(goToOptions).toEqual({ animate: false })

    wrapper.unmount()
    expect(sdk.createdViews[0]?.destroy).toHaveBeenCalledOnce()
  })

  it('通过GeoJSONLayer.visible切换测试面可见性', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()

    await wrapper.get('[data-probe-action="toggle-layer"]').trigger('click')

    expect(sdk.createdGeoJsonLayers[0]?.visible).toBe(false)
    expect(wrapper.text()).toContain('测试面当前隐藏')
    wrapper.unmount()
  })

  it('使用MapView.flyTo执行视图定位', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()

    await wrapper.get('[data-probe-action="fly-to"]').trigger('click')

    expect(sdk.createdViews[0]?.flyTo).toHaveBeenCalledWith({
      center: [113.315, 23.135],
      zoom: 12,
    })
    expect(wrapper.text()).toContain('flyTo 已执行')
    wrapper.unmount()
  })

  it('通过Basemap和WebTileLayer创建WebClient底图对象模型', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()

    expect(sdk.createdWebTileLayers).toHaveLength(1)
    expect(sdk.createdWebTileLayers[0]?.options).toMatchObject({
      url: expect.stringContaining('/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'),
      visible: true,
    })
    expect(sdk.createdCollections[0]?.items).toEqual([sdk.createdWebTileLayers[0]])
    expect(sdk.createdBasemaps[0]?.options).toEqual({ baseLayers: sdk.createdCollections[0] })
    expect(sdk.createdMaps[0]?.options).toEqual({ basemap: sdk.createdBasemaps[0] })
    expect(wrapper.text()).toContain('Basemap + WebTileLayer 已创建')
    wrapper.unmount()
  })

  it('通过riskLevel字段创建四级UniqueValueRenderer', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()

    expect(sdk.createdUniqueValueRenderers).toHaveLength(1)
    expect(sdk.createdUniqueValueRenderers[0]?.options).toMatchObject({
      field: 'riskLevel',
      uniqueValueInfos: [
        { value: 1 },
        { value: 2 },
        { value: 3 },
        { value: 4 },
      ],
    })
    expect(sdk.createdGeoJsonLayers[0]?.options.renderer).toBe(sdk.createdUniqueValueRenderers[0])
    expect(wrapper.text()).toContain('riskLevel 1 / 2 / 3 / 4')
    wrapper.unmount()
  })

  it('使用Extent作为goTo target并作为flyTo extent执行范围定位', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()

    expect(sdk.createdExtents).toHaveLength(1)
    expect(sdk.createdExtents[0]?.options).toMatchObject({
      xmin: 113.268,
      ymin: 23.118,
      xmax: 113.282,
      ymax: 23.132,
    })
    expect(sdk.createdViews[0]?.goTo).toHaveBeenCalledWith(
      { target: sdk.createdExtents[0] },
      { animate: false },
    )
    expect(sdk.createdViews[0]?.flyTo).toHaveBeenCalledWith({ extent: sdk.createdExtents[0] })
    expect(wrapper.text()).toContain('goTo(target: Extent)=true；flyTo(extent) 已执行')
    wrapper.unmount()
  })

  it('通过MapView.hitTest读取GeoJSON Feature的attributes', async () => {
    const wrapper = mount(MapGisWebClientApiProbeView)
    await flushPromises()
    const view = sdk.createdViews[0]!
    view.hitTest.mockReturnValue([{
      type: 'graphic',
      layer: sdk.createdGeoJsonLayers[0],
      graphic: {
        id: 'probe-risk-4',
        attributes: { gridId: 'probe-risk-4', riskLevel: 4 },
      },
    }])

    view.emit('immediate-click', { x: 240, y: 180 })
    await flushPromises()

    expect(view.hitTest).toHaveBeenCalledWith({ x: 240, y: 180 })
    expect(wrapper.text()).toContain('type=graphic')
    expect(wrapper.text()).toContain('gridId=probe-risk-4')
    expect(wrapper.text()).toContain('riskLevel=4')
    wrapper.unmount()
  })
})
