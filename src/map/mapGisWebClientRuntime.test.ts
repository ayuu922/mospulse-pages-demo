// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => {
  const maps: FakeMap[] = []
  const views: FakeMapView[] = []
  const basemaps: FakeBasemap[] = []
  const wmtsLayers: FakeWMTSLayer[] = []
  const extents: FakeExtent[] = []
  const events: string[] = []

  function sourceIdOf(layer: unknown): string | undefined {
    if (typeof layer !== 'object' || layer === null || !('id' in layer)) return undefined
    const id = (layer as { id?: unknown }).id
    return typeof id === 'string' ? id : undefined
  }

  class FakeValueObject {
    constructor(public options: Record<string, unknown>) {}
  }

  class FakeWMTSLayer extends FakeValueObject {
    constructor(options: Record<string, unknown>) {
      super(options)
      wmtsLayers.push(this)
    }
  }

  class FakeBasemap extends FakeValueObject {
    constructor(options: Record<string, unknown>) {
      super(options)
      basemaps.push(this)
    }
  }

  class FakeMap extends FakeValueObject {
    basemap: unknown
    layers: unknown[] = []
    registeredSourceIds = new Set<string>()
    add = vi.fn((layer: unknown, index?: number) => {
      const sourceId = sourceIdOf(layer)
      if (sourceId && this.registeredSourceIds.has(sourceId)) {
        throw new Error(`There is already a source with this ID: ${sourceId}`)
      }
      if (sourceId) this.registeredSourceIds.add(sourceId)
      // Map.add 官方支持可选 index；测试仍通过最终层级与 reorder 调用
      // 锁定页面需要的视觉顺序契约，而不是只验证数组插入。
      if (index === undefined) this.layers.push(layer)
      else this.layers.splice(index, 0, layer)
      events.push('add')
    })
    remove = vi.fn((layer: unknown) => {
      const index = this.layers.indexOf(layer)
      if (index >= 0) this.layers.splice(index, 1)
      events.push('remove')
    })
    reorder = vi.fn((layer: unknown, index: number) => {
      const currentIndex = this.layers.indexOf(layer)
      if (currentIndex >= 0) this.layers.splice(currentIndex, 1)
      this.layers.splice(index, 0, layer)
      events.push('reorder')
    })

    constructor(options: Record<string, unknown>) {
      super(options)
      this.basemap = options.basemap
      maps.push(this)
    }
  }

  class FakeExtent extends FakeValueObject {
    constructor(options: Record<string, unknown>) {
      super(options)
      extents.push(this)
    }
  }

  class FakeCollection<T> {
    constructor(public items: T[]) {}
  }

  class FakeMapView {
    flyTo = vi.fn()
    destroy = vi.fn()
    innerView = { resize: vi.fn() }
    on = vi.fn((event: string, handler: () => void) => {
      events.push(`on:${event}`)
      handler()
      return this
    })

    constructor(public options: Record<string, unknown>) {
      events.push('view')
      views.push(this)
    }
  }

  return {
    maps,
    views,
    basemaps,
    wmtsLayers,
    extents,
    events,
    FakeValueObject,
    FakeWMTSLayer,
    FakeBasemap,
    FakeMap,
    FakeExtent,
    FakeCollection,
    FakeMapView,
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  Basemap: sdk.FakeBasemap,
  Collection: sdk.FakeCollection,
  Extent: sdk.FakeExtent,
  Map: sdk.FakeMap,
  Point: sdk.FakeValueObject,
  SpatialReference: sdk.FakeValueObject,
  ViewEventType: { loaded: 'loaded' },
  WMTSLayer: sdk.FakeWMTSLayer,
}))

vi.mock('@mapgis/webclient-mapboxgl-plugin', () => ({ MapView: sdk.FakeMapView }))
vi.mock('@mapgis/mapbox-gl/dist/mapbox-gl.css', () => ({}))

import { createMapGisWebClientRuntime } from './mapGisWebClientRuntime'

const resetExtent = { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }
const basemaps = {
  standard: {
    id: 'standard' as const,
    label: '标准地图',
    layers: [
      { id: 'tianditu-vec-c', url: 'https://example.test/vec_c/wmts' },
      { id: 'tianditu-cva-c', url: 'https://example.test/cva_c/wmts' },
    ],
  },
  imagery: {
    id: 'imagery' as const,
    label: '影像地图',
    layers: [
      { id: 'tianditu-img-c', url: 'https://example.test/img_c/wmts' },
      { id: 'tianditu-cia-c', url: 'https://example.test/cia_c/wmts' },
    ],
  },
}

function createOptions() {
  return {
    viewId: 'risk-map',
    basemaps,
    defaultBasemapId: 'standard' as const,
    tokenKey: 'tk',
    tokenValue: 'test-token',
    spatialReferenceWkid: 4326,
    resetExtent,
  }
}

describe('mapGisWebClientRuntime', () => {
  beforeEach(() => {
    sdk.maps.length = 0
    sdk.views.length = 0
    sdk.basemaps.length = 0
    sdk.wmtsLayers.length = 0
    sdk.extents.length = 0
    sdk.events.length = 0
  })

  it('用四个WMTS图层创建标准与影像Basemap并默认显示标准地图', () => {
    const runtime = createMapGisWebClientRuntime()

    runtime.create(createOptions())

    expect(sdk.wmtsLayers).toHaveLength(4)
    expect(sdk.wmtsLayers.map((layer) => layer.options.url)).toEqual([
      'https://example.test/vec_c/wmts',
      'https://example.test/cva_c/wmts',
      'https://example.test/img_c/wmts',
      'https://example.test/cia_c/wmts',
    ])
    expect(sdk.wmtsLayers.every((layer) => layer.options.tokenKey === 'tk')).toBe(true)
    expect(sdk.wmtsLayers.every((layer) => layer.options.tokenValue === 'test-token')).toBe(true)
    expect(sdk.basemaps).toHaveLength(2)
    expect(sdk.maps).toHaveLength(1)
    expect(sdk.maps[0]?.basemap).toBe(sdk.basemaps[0])
    expect(sdk.views).toHaveLength(1)
    expect(sdk.views[0]?.options).toMatchObject({ viewId: 'risk-map', map: sdk.maps[0] })

    expect(() => runtime.create({ ...createOptions(), viewId: 'second-map' })).toThrow('MapView 已创建')
    expect(sdk.views).toHaveLength(1)
  })

  it('切换底图只替换Map的basemap引用且不重建MapView或改变相机', () => {
    const runtime = createMapGisWebClientRuntime()
    runtime.create(createOptions())

    runtime.switchBasemap('imagery')

    expect(sdk.maps[0]?.basemap).toBe(sdk.basemaps[1])
    expect(sdk.maps).toHaveLength(1)
    expect(sdk.views).toHaveLength(1)
    expect(sdk.views[0]?.flyTo).not.toHaveBeenCalled()

    runtime.switchBasemap('standard')
    expect(sdk.maps[0]?.basemap).toBe(sdk.basemaps[0])
    expect(sdk.views).toHaveLength(1)
  })

  it('MapView loaded事件栈结束后创建业务图层并加入同一Map', async () => {
    const runtime = createMapGisWebClientRuntime()
    const districtLayer = { id: 'district-layer' }
    const riskLayer = { id: 'risk-grid-layer' }
    const selectedLayer = { id: 'selected-risk-grid-layer' }
    const createOperationalLayers = vi.fn(() => [riskLayer, selectedLayer, districtLayer] as never[])

    runtime.create({
      ...createOptions(),
      createOperationalLayers,
    })

    expect(createOperationalLayers).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(createOperationalLayers).not.toHaveBeenCalled()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(createOperationalLayers).toHaveBeenCalledOnce()
    expect(sdk.maps[0]?.add).toHaveBeenCalledTimes(3)
    expect(sdk.maps[0]?.add).toHaveBeenNthCalledWith(1, riskLayer)
    expect(sdk.maps[0]?.add).toHaveBeenNthCalledWith(2, selectedLayer)
    expect(sdk.maps[0]?.add).toHaveBeenNthCalledWith(3, districtLayer)
    expect(sdk.events).toEqual(['view', 'on:loaded', 'add', 'add', 'add'])
    expect(sdk.maps).toHaveLength(1)
    expect(sdk.views).toHaveLength(1)
  })

  it('风险业务层准备完成后可在同一Map和MapView中按原索引原子替换并销毁旧层', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldRiskLayer = { id: 'risk-grid-layer-1', destroy: vi.fn() }
    const districtLayer = { id: 'district-layer' }
    const nextRiskLayer = { id: 'risk-grid-layer-2', destroy: vi.fn() }

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    const view = sdk.views[0]!
    const replaceOperationalLayer = (runtime as unknown as {
      replaceOperationalLayer(currentLayer: object, nextLayer: object): void
    }).replaceOperationalLayer

    expect(replaceOperationalLayer).toBeTypeOf('function')
    replaceOperationalLayer(oldRiskLayer, nextRiskLayer)

    expect(sdk.maps[0]).toBe(map)
    expect(sdk.views[0]).toBe(view)
    expect(map.layers).toEqual([nextRiskLayer, districtLayer])
    expect(map.layers.filter(layer => (layer as { id?: string }).id?.startsWith('risk-grid-layer-'))).toHaveLength(1)
    expect(map.remove).toHaveBeenCalledWith(oldRiskLayer)
    expect(map.add).toHaveBeenLastCalledWith(nextRiskLayer, 0)
    expect(map.reorder).toHaveBeenCalledWith(nextRiskLayer, 0)
    expect(oldRiskLayer.destroy).toHaveBeenCalledOnce()
    expect(view.flyTo).not.toHaveBeenCalled()
  })

  it('风险格网显式置于最低业务层，后续辅助层替换不改变其底层位置', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldRiskLayer = { id: 'mosquito-risk-grids-order-1', destroy: vi.fn() }
    const hotspotLayer = { id: 'mosquito-risk-hotspots-order-1', destroy: vi.fn() }
    const districtLayer = { id: 'mosquito-risk-district-boundaries-order-1', destroy: vi.fn() }
    const nextRiskLayer = { id: 'mosquito-risk-grids-order-2', destroy: vi.fn() }
    const nextHotspotLayer = { id: 'mosquito-risk-hotspots-order-2', destroy: vi.fn() }
    const nextDistrictLayer = { id: 'mosquito-risk-district-boundaries-order-2', destroy: vi.fn() }

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, hotspotLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    const runtimeApi = runtime as unknown as {
      replaceOperationalLayer(
        currentLayer: object,
        nextLayer: object,
        options?: { placement?: 'preserve' | 'business-bottom' },
      ): void
      replaceOperationalLayers(currentLayers: object[], nextLayers: object[]): void
    }

    runtimeApi.replaceOperationalLayer(oldRiskLayer, nextRiskLayer, { placement: 'business-bottom' })
    expect(map.layers).toEqual([nextRiskLayer, hotspotLayer, districtLayer])
    expect(map.reorder).toHaveBeenCalledWith(nextRiskLayer, 0)

    runtimeApi.replaceOperationalLayers([hotspotLayer], [nextHotspotLayer])
    expect(map.layers).toEqual([nextRiskLayer, nextHotspotLayer, districtLayer])

    runtimeApi.replaceOperationalLayers([districtLayer], [nextDistrictLayer])
    expect(map.layers).toEqual([nextRiskLayer, nextHotspotLayer, nextDistrictLayer])
    expect(map.layers[0]).toBe(nextRiskLayer)
  })

  it('新风险source唯一时先加入新层再移除旧层，避免旧source尚未释放时撞ID', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldRiskLayer = { id: 'mosquito-risk-grids-1', destroy: vi.fn() }
    const districtLayer = { id: 'district-layer' }
    const nextRiskLayer = { id: 'mosquito-risk-grids-2', destroy: vi.fn() }

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    expect(() => map.add({ id: oldRiskLayer.id })).toThrow('There is already a source with this ID')
    sdk.events.length = 0
    map.add.mockClear()
    map.remove.mockClear()

    runtime.replaceOperationalLayer(oldRiskLayer as never, nextRiskLayer as never)

    expect(sdk.events).toEqual(['add', 'reorder', 'remove'])
    expect(map.layers).toEqual([nextRiskLayer, districtLayer])
    expect(map.add).toHaveBeenCalledWith(nextRiskLayer, 0)
    expect(map.reorder).toHaveBeenCalledWith(nextRiskLayer, 0)
    expect(map.remove).toHaveBeenCalledWith(oldRiskLayer)
    expect(oldRiskLayer.destroy).toHaveBeenCalledOnce()
  })

  it('风险业务层加入失败时恢复旧图层并保留原索引', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldRiskLayer = { id: 'risk-grid-layer', destroy: vi.fn() }
    const districtLayer = { id: 'district-layer' }
    const nextRiskLayer = { id: 'risk-grid-layer-next', destroy: vi.fn() }

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    map.add.mockImplementation((layer: unknown, index?: number) => {
      if (layer === nextRiskLayer) throw new Error('Map add failed')
      if (index === undefined) map.layers.push(layer)
      else map.layers.splice(index, 0, layer)
    })
    const replaceOperationalLayer = (runtime as unknown as {
      replaceOperationalLayer(currentLayer: object, nextLayer: object): void
    }).replaceOperationalLayer

    expect(() => replaceOperationalLayer(oldRiskLayer, nextRiskLayer)).toThrow('Map add failed')
    expect(map.layers).toEqual([oldRiskLayer, districtLayer])
    expect(oldRiskLayer.destroy).not.toHaveBeenCalled()
    expect(nextRiskLayer.destroy).not.toHaveBeenCalled()
  })

  it('风险层显式落位失败时移除新层并保留旧图层', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldRiskLayer = { id: 'risk-grid-layer-reorder-old', destroy: vi.fn() }
    const districtLayer = { id: 'district-layer' }
    const nextRiskLayer = { id: 'risk-grid-layer-reorder-next', destroy: vi.fn() }

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    map.reorder.mockImplementation((layer: unknown) => {
      if (layer === nextRiskLayer) throw new Error('Map reorder failed')
    })

    expect(() => runtime.replaceOperationalLayer(oldRiskLayer as never, nextRiskLayer as never, {
      placement: 'business-bottom',
    })).toThrow('Map reorder failed')
    expect(map.layers).toEqual([oldRiskLayer, districtLayer])
    expect(oldRiskLayer.destroy).not.toHaveBeenCalled()
    expect(nextRiskLayer.destroy).not.toHaveBeenCalled()
  })

  it('按目标索引加入，并在LayerView入列后通过相邻索引提交真实视觉顺序', async () => {
    let layerViewInserted = false
    let createdHandler: (() => void) | undefined
    const nextRiskLayer = {
      id: 'mosquito-risk-grids-layer-view-next',
      destroy: vi.fn(),
      on: vi.fn((event: string, handler: () => void) => {
        if (event === 'layerview-created') createdHandler = handler
        return { remove: vi.fn() }
      }),
    }
    const oldRiskLayer = { id: 'mosquito-risk-grids-layer-view-old', destroy: vi.fn() }
    const districtLayer = { id: 'district-layer-view', destroy: vi.fn() }
    const runtime = createMapGisWebClientRuntime()

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    map.reorder.mockImplementation((layer: unknown, index: number) => {
      if (layer === nextRiskLayer && !layerViewInserted) throw new Error('LayerView 尚未入列')
      const currentIndex = map.layers.indexOf(layer)
      if (currentIndex >= 0) map.layers.splice(currentIndex, 1)
      map.layers.splice(index, 0, layer)
    })

    expect(() => runtime.replaceOperationalLayer(oldRiskLayer as never, nextRiskLayer as never, {
      placement: 'business-bottom',
    })).not.toThrow()
    expect(map.add).toHaveBeenCalledWith(nextRiskLayer, 0)
    expect(map.layers).toEqual([nextRiskLayer, districtLayer])
    expect(map.reorder).not.toHaveBeenCalledWith(nextRiskLayer, 0)

    createdHandler?.()
    expect(map.reorder).not.toHaveBeenCalledWith(nextRiskLayer, 0)

    // MapGIS 的真实时序是在 created 事件回调返回后才把 LayerView 插入集合。
    layerViewInserted = true
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(map.reorder).toHaveBeenNthCalledWith(1, nextRiskLayer, 1)
    expect(map.reorder).toHaveBeenNthCalledWith(2, nextRiskLayer, 0)
    expect(map.layers).toEqual([nextRiskLayer, districtLayer])
    expect(oldRiskLayer.destroy).toHaveBeenCalledOnce()
  })

  it('旧风险层移除失败时回滚新层并保留旧图层', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldRiskLayer = { id: 'risk-grid-layer-old', destroy: vi.fn() }
    const districtLayer = { id: 'district-layer' }
    const nextRiskLayer = { id: 'risk-grid-layer-new', destroy: vi.fn() }

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [oldRiskLayer, districtLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    map.remove.mockImplementation((layer: unknown) => {
      if (layer === oldRiskLayer) throw new Error('Map remove failed')
      const index = map.layers.indexOf(layer)
      if (index >= 0) map.layers.splice(index, 1)
    })

    expect(() => runtime.replaceOperationalLayer(oldRiskLayer as never, nextRiskLayer as never)).toThrow('Map remove failed')
    expect(map.layers).toEqual([oldRiskLayer, districtLayer])
    expect(map.add).toHaveBeenCalledWith(nextRiskLayer, 0)
    expect(map.remove).toHaveBeenCalledWith(nextRiskLayer)
    expect(oldRiskLayer.destroy).not.toHaveBeenCalled()
  })

  it('辅助图层组按原顺序先加入新组再移除旧组，并保持同一MapView', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldDistrictLayers = [
      { id: 'mosquito-risk-district-boundaries-polygons-1', destroy: vi.fn() },
      { id: 'mosquito-risk-district-boundaries-multipart-polygons-1', destroy: vi.fn() },
      { id: 'mosquito-risk-district-labels-1', destroy: vi.fn() },
    ]
    const selectedLayer = { id: 'mosquito-selected-risk-grid' }
    const nextDistrictLayers = [
      { id: 'mosquito-risk-district-boundaries-polygons-2', destroy: vi.fn() },
      { id: 'mosquito-risk-district-boundaries-multipart-polygons-2', destroy: vi.fn() },
      { id: 'mosquito-risk-district-labels-2', destroy: vi.fn() },
    ]

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [...oldDistrictLayers, selectedLayer] as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    const view = sdk.views[0]!
    sdk.events.length = 0
    map.add.mockClear()
    map.remove.mockClear()

    runtime.replaceOperationalLayers(oldDistrictLayers as never[], nextDistrictLayers as never[])

    expect(sdk.maps[0]).toBe(map)
    expect(sdk.views[0]).toBe(view)
    expect(map.layers).toEqual([...nextDistrictLayers, selectedLayer])
    expect(sdk.events).toEqual([
      'add', 'reorder', 'add', 'reorder', 'add', 'reorder',
      'remove', 'remove', 'remove',
    ])
    expect(oldDistrictLayers.every(layer => layer.destroy.mock.calls.length === 1)).toBe(true)
  })

  it('辅助图层组加入或移除失败时回滚新组并保留旧组', async () => {
    const runtime = createMapGisWebClientRuntime()
    const oldLayers = [
      { id: 'mosquito-risk-hotspots-1', destroy: vi.fn() },
      { id: 'mosquito-risk-pois-1', destroy: vi.fn() },
    ]
    const nextLayers = [
      { id: 'mosquito-risk-hotspots-2', destroy: vi.fn() },
      { id: 'mosquito-risk-pois-2', destroy: vi.fn() },
    ]

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => oldLayers as never[],
    })
    await new Promise(resolve => setTimeout(resolve, 0))

    const map = sdk.maps[0]!
    map.add.mockImplementation((layer: unknown, index?: number) => {
      if (layer === nextLayers[1]) throw new Error('Group map add failed')
      if (index === undefined) map.layers.push(layer)
      else map.layers.splice(index, 0, layer)
    })
    expect(() => runtime.replaceOperationalLayers(oldLayers as never[], nextLayers as never[])).toThrow('Group map add failed')
    expect(map.layers).toEqual(oldLayers)
    expect(oldLayers.every(layer => layer.destroy.mock.calls.length === 0)).toBe(true)

    map.add.mockImplementation((layer: unknown, index?: number) => {
      if (index === undefined) map.layers.push(layer)
      else map.layers.splice(index, 0, layer)
    })
    map.remove.mockImplementation((layer: unknown) => {
      if (layer === oldLayers[0]) throw new Error('Group map remove failed')
      const index = map.layers.indexOf(layer)
      if (index >= 0) map.layers.splice(index, 1)
    })

    expect(() => runtime.replaceOperationalLayers(oldLayers as never[], nextLayers as never[])).toThrow('Group map remove failed')
    expect(map.layers).toEqual(oldLayers)
    expect(oldLayers.every(layer => layer.destroy.mock.calls.length === 0)).toBe(true)
  })

  it('operational layers ready后只向同一个 MapView 注册一次回调并在销毁时清理', async () => {
    const runtime = createMapGisWebClientRuntime()
    const onMapViewReady = vi.fn(() => vi.fn())

    runtime.create({
      ...createOptions(),
      createOperationalLayers: () => [{ id: 'risk-grid-layer' }] as never[],
      onMapViewReady,
    })

    await new Promise(resolve => setTimeout(resolve, 0))

    expect(onMapViewReady).toHaveBeenCalledOnce()
    expect(onMapViewReady).toHaveBeenCalledWith(sdk.views[0])

    const cleanup = onMapViewReady.mock.results[0]?.value
    runtime.destroy()

    expect(cleanup).toHaveBeenCalledOnce()
    expect(sdk.maps).toHaveLength(1)
    expect(sdk.views).toHaveLength(1)
  })

  it('所有相机、尺寸和销毁操作都作用于同一个MapView', () => {
    const runtime = createMapGisWebClientRuntime()
    runtime.create(createOptions())

    runtime.flyTo({ center: [113.3, 23.1], zoom: 10 })
    runtime.resetView()
    runtime.resize()
    runtime.destroy()

    expect(sdk.views[0]?.flyTo).toHaveBeenNthCalledWith(1, { center: [113.3, 23.1], zoom: 10 })
    expect(sdk.extents[0]?.options).toEqual({ ...resetExtent, spatialReference: expect.anything() })
    expect(sdk.views[0]?.flyTo).toHaveBeenNthCalledWith(2, { extent: sdk.extents[0] })
    expect(sdk.views[0]?.innerView.resize).toHaveBeenCalledOnce()
    expect(sdk.views[0]?.destroy).toHaveBeenCalledOnce()
  })

  it('缺少底图密钥时拒绝创建空密钥请求', () => {
    const runtime = createMapGisWebClientRuntime()

    expect(() => runtime.create({ ...createOptions(), tokenValue: null })).toThrow('VITE_MAPGIS_BASEMAP_TOKEN')
    expect(sdk.views).toHaveLength(0)
  })
})
