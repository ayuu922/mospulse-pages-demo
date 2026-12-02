// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { MapGisRuntimeGridCollection } from '@/map/mapGisRiskRuntimeModel'

const maps: FakeMap[] = []

class FakeMap {
  handlers = new Map<string, Array<(event?: unknown) => void>>()
  remove = vi.fn<() => void>()
  resize = vi.fn<() => void>()
  setFilter = vi.fn<(layerId: string, filter: unknown[]) => void>()
  setLayoutProperty = vi.fn<(layerId: string, name: string, value: unknown) => void>()
  setPaintProperty = vi.fn<(layerId: string, name: string, value: unknown) => void>()
  fitBounds = vi.fn<(bounds: unknown, options?: unknown) => void>()
  flyTo = vi.fn<(options: Record<string, unknown>) => void>()
  easeTo = vi.fn<(options: Record<string, unknown>) => void>()
  zoomIn = vi.fn<() => void>()
  zoomOut = vi.fn<() => void>()
  addControl = vi.fn<(control: unknown, position?: string) => void>()
  addSource = vi.fn<(id: string, source: Record<string, unknown>) => void>()
  addLayer = vi.fn<(layer: Record<string, unknown>) => void>()
  getSource = vi.fn<(id: string) => { setData: (data: unknown) => void }>(() => ({
    setData: vi.fn<(data: unknown) => void>(),
  }))
  queryRenderedFeatures = vi.fn<() => Array<{ properties?: Record<string, unknown> }>>(() => [])

  on(event: string, layerOrHandler: string | ((event?: unknown) => void), handler?: (event?: unknown) => void) {
    const callback = typeof layerOrHandler === 'function' ? layerOrHandler : handler
    if (callback) this.handlers.set(event, [...(this.handlers.get(event) ?? []), callback])
    if (event === 'load' && callback) queueMicrotask(() => callback())
    return this
  }

  off() { return this }
  emit(event: string, payload?: unknown) { this.handlers.get(event)?.forEach((handler) => handler(payload)) }
}

vi.mock('@/map/mapGisMapboxRuntime', () => ({
  loadMapGisMapboxRuntime: vi.fn(async () => ({
    createMap: () => {
      const map = new FakeMap()
      maps.push(map)
      return map
    },
    createScaleControl: () => ({ kind: 'scale' }),
    createNavigationControl: () => ({ kind: 'navigation' }),
  })),
}))

import MapGisRiskSceneRuntime from './MapGisRiskSceneRuntime.vue'

const collection: MapGisRuntimeGridCollection = {
  type: 'FeatureCollection' as const,
  features: [{
    type: 'Feature' as const,
    id: 'R001_C001',
    geometry: { type: 'Polygon' as const, coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]] },
    properties: { gridId: 'R001_C001', district: '南沙区', districtCode: '440115', riskValue: 3.2, riskLevel: 4 as const, riskSource: 'historical_reconstruction' as const, extrusionHeight: 640 },
  }],
}

beforeEach(() => {
  maps.length = 0
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
})

afterEach(() => vi.unstubAllGlobals())

describe('MapGisRiskSceneRuntime', () => {
  it('mount时创建Runtime，unmount时移除地图实例', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d' } })
    await flushPromises()

    expect(maps).toHaveLength(1)
    expect(maps[0]?.setPaintProperty).toHaveBeenCalledWith(
      'mosquito-runtime-extrusion',
      'fill-extrusion-height',
      ['*', ['coalesce', ['get', 'riskLevelHeight'], ['get', 'extrusionHeight']], 1],
    )
    wrapper.unmount()
    expect(maps[0]?.remove).toHaveBeenCalledOnce()
  })

  it('加载标准与影像底图，并使用MapGIS Runtime比例尺和指北针', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: { gridCollection: collection, viewMode: '2d', basemapId: 'standard' },
    })
    await flushPromises()
    const map = maps[0]!

    expect(map.addSource.mock.calls.map(([id]) => id)).toEqual(expect.arrayContaining([
      'mosquito-basemap-standard', 'mosquito-basemap-imagery',
    ]))
    expect(map.addLayer.mock.calls.map(([layer]) => layer.id)).toEqual(expect.arrayContaining([
      'mosquito-basemap-standard', 'mosquito-basemap-imagery',
    ]))
    expect(map.addControl).toHaveBeenCalledWith({ kind: 'scale' }, 'bottom-left')
    expect(map.addControl).toHaveBeenCalledWith({ kind: 'navigation' }, 'bottom-right')
    expect(map.setLayoutProperty).toHaveBeenCalledWith('mosquito-basemap-standard', 'visibility', 'visible')
    expect(map.setLayoutProperty).toHaveBeenCalledWith('mosquito-basemap-imagery', 'visibility', 'none')
    wrapper.unmount()
  })

  it('切换影像底图只更新两个底图layer，不重建Map或业务source', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: { gridCollection: collection, viewMode: '2d', basemapId: 'standard', selectedGridId: 'R001_C001' },
    })
    await flushPromises()
    const map = maps[0]!
    map.setLayoutProperty.mockClear()
    map.addSource.mockClear()

    await wrapper.setProps({ basemapId: 'imagery' })
    await nextTick()

    expect(maps).toHaveLength(1)
    expect(map.addSource).not.toHaveBeenCalled()
    expect(map.setLayoutProperty.mock.calls).toEqual(expect.arrayContaining([
      ['mosquito-basemap-standard', 'visibility', 'none'],
      ['mosquito-basemap-imagery', 'visibility', 'visible'],
    ]))
    expect(wrapper.emitted('select-grid')).toBeUndefined()
  })

  it('重复进入页面时每个实例都独立销毁，不残留旧Map', async () => {
    const first = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d' } })
    await flushPromises()
    first.unmount()
    const second = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2.5d' } })
    await flushPromises()
    second.unmount()

    expect(maps).toHaveLength(2)
    expect(maps.every((map) => map.remove.mock.calls.length === 1)).toBe(true)
  })

  it('把真实grid_id通过select-grid事件传给外部Store边界', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d' } })
    await flushPromises()
    maps[0]?.emit('click', { features: [{ properties: { gridId: 'R001_C001' } }] })

    expect(wrapper.emitted('select-grid')).toEqual([['R001_C001']])
  })

  it('selectedGrid变化只更新高亮filter，不重建GeoJSON', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d', selectedGridId: null } })
    await flushPromises()
    const map = maps[0]!
    map.setFilter.mockClear()
    map.addSource.mockClear()

    await wrapper.setProps({ selectedGridId: 'R001_C001' })
    await nextTick()

    expect(map.setFilter).toHaveBeenCalledWith('mosquito-runtime-selected', ['==', 'gridId', 'R001_C001'])
    expect(map.addSource).not.toHaveBeenCalled()
  })

  it('清除selectedGrid时取消旧网格高亮', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d', selectedGridId: 'R001_C001' } })
    await flushPromises()
    const map = maps[0]!
    map.setFilter.mockClear()

    await wrapper.setProps({ selectedGridId: null })

    expect(map.setFilter).toHaveBeenCalledWith('mosquito-runtime-selected', ['==', 'gridId', '__no_selected_grid__'])
  })

  it('年份季度或区县变化时替换现有网格source，不重建Map或残留旧source', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: { gridCollection: collection, viewMode: '2d', selectedGridId: 'R001_C001' },
    })
    await flushPromises()
    const map = maps[0]!
    const nextCollection: MapGisRuntimeGridCollection = {
      ...collection,
      features: [{
        ...collection.features[0]!,
        id: 'R002_C002',
        properties: { ...collection.features[0]!.properties, gridId: 'R002_C002' },
      }],
    }
    map.getSource.mockClear()
    map.addSource.mockClear()

    await wrapper.setProps({ gridCollection: nextCollection })
    await nextTick()

    const gridSourceCall = map.getSource.mock.calls.findIndex(([id]) => id === 'mosquito-runtime-grid')
    expect(gridSourceCall).toBeGreaterThanOrEqual(0)
    expect(map.getSource.mock.results[gridSourceCall]?.value.setData).toHaveBeenCalledWith(nextCollection)
    expect(maps).toHaveLength(1)
    expect(map.addSource).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('二维与2.5D切换只修改图层显隐和相机pitch', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d' } })
    await flushPromises()
    const map = maps[0]!
    map.setLayoutProperty.mockClear()
    map.easeTo.mockClear()

    await wrapper.setProps({ viewMode: '2.5d' })

    expect(map.setLayoutProperty).toHaveBeenCalledWith('mosquito-runtime-fill', 'visibility', 'none')
    expect(map.setLayoutProperty).toHaveBeenCalledWith('mosquito-runtime-extrusion', 'visibility', 'visible')
    expect(map.easeTo).toHaveBeenCalledWith({ pitch: 52, bearing: -18, duration: 350 })
  })

  it('风险页可让正式热点作为独立业务图层显示', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: {
        gridCollection: collection,
        viewMode: '2d',
        presentationMode: 'risk-level',
        hotspotsIndependent: true,
        layerVisibility: { grids: true, hotspots: true, districts: true, pois: true, poiTypes: { school: true, hospital: true, market: true } },
      },
    })
    await flushPromises()

    expect(maps[0]?.setLayoutProperty).toHaveBeenCalledWith('mosquito-runtime-hotspot-h95', 'visibility', 'visible')
    expect(maps[0]?.setLayoutProperty).toHaveBeenCalledWith('mosquito-runtime-hotspot-h99', 'visibility', 'visible')
    wrapper.unmount()
  })

  it('视图复位和缩放只改变相机，不触发网格选择', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: { gridCollection: collection, viewMode: '2d', selectedGridId: 'R001_C001' },
    })
    await flushPromises()
    const map = maps[0]!
    map.fitBounds.mockClear()
    map.easeTo.mockClear()

    ;(wrapper.vm as unknown as { resetView: () => void; zoomIn: () => void; zoomOut: () => void }).resetView()
    ;(wrapper.vm as unknown as { zoomIn: () => void }).zoomIn()
    ;(wrapper.vm as unknown as { zoomOut: () => void }).zoomOut()

    expect(map.fitBounds).toHaveBeenCalledOnce()
    expect(map.fitBounds).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ pitch: 0, bearing: 0 }))
    expect(map.easeTo).not.toHaveBeenCalled()
    expect(map.zoomIn).toHaveBeenCalledOnce()
    expect(map.zoomOut).toHaveBeenCalledOnce()
    expect(wrapper.emitted('select-grid')).toBeUndefined()
    wrapper.unmount()
  })

  it('正式场景建立行政区、H95/H99热点和聚合POI图层', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: {
        gridCollection: collection,
        viewMode: '2.5d',
        districtBoundaries: { type: 'FeatureCollection', features: [] },
        pois: [{ poiId: 'school:1', poiType: 'school', name: '学校', longitude: 113, latitude: 23, districtId: 'district-440115', gridId: 'R001_C001' }],
        presentationMode: 'hotspot',
      },
    })
    await flushPromises()
    const map = maps[0]!
    const sourceCalls = map.addSource.mock.calls
    expect(sourceCalls.find(([id]) => id === 'mosquito-scene-poi')?.[1]).toMatchObject({ cluster: true })
    expect(map.addLayer.mock.calls.map(([layer]) => layer.id)).toEqual(expect.arrayContaining([
      'mosquito-scene-district', 'mosquito-runtime-hotspot-h95', 'mosquito-runtime-hotspot-h99',
      'mosquito-scene-poi-cluster', 'mosquito-scene-poi-point',
    ]))
    wrapper.unmount()
  })

  it('模式和高度倍率仅更新paint，不重建Map或修改source数据', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: { gridCollection: collection, viewMode: '2.5d', presentationMode: 'risk-level', heightMultiplier: 1 },
    })
    await flushPromises()
    const map = maps[0]!
    map.setPaintProperty.mockClear()
    map.addSource.mockClear()
    await wrapper.setProps({ presentationMode: 'rmax', heightMultiplier: 2 })
    await nextTick()
    expect(maps).toHaveLength(1)
    expect(map.addSource).not.toHaveBeenCalled()
    expect(map.setPaintProperty).toHaveBeenCalledWith(
      'mosquito-runtime-extrusion', 'fill-extrusion-height', ['*', ['get', 'rmaxVisualHeight'], 2],
    )
  })

  it('图层显隐与POI类型变化只更新已有source/layer', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, {
      props: {
        gridCollection: collection,
        viewMode: '2d',
        pois: [{ poiId: 'school:1', poiType: 'school', name: '学校', longitude: 113, latitude: 23, districtId: 'district-440115', gridId: 'R001_C001' }],
      },
    })
    await flushPromises()
    const map = maps[0]!
    map.addSource.mockClear()
    await wrapper.setProps({
      layerVisibility: { grids: true, hotspots: false, districts: false, pois: true, poiTypes: { school: false, hospital: true, market: true } },
    })
    await nextTick()
    expect(map.addSource).not.toHaveBeenCalled()
    expect(map.setLayoutProperty).toHaveBeenCalledWith('mosquito-scene-district', 'visibility', 'none')
  })

  it('Runtime错误显示用户提示并可在同一组件内重新初始化', async () => {
    const wrapper = mount(MapGisRiskSceneRuntime, { props: { gridCollection: collection, viewMode: '2d' } })
    await flushPromises()
    maps[0]?.emit('error', { error: new Error('WebGL初始化异常') })
    await nextTick()
    expect(wrapper.text()).toContain('WebGL初始化异常')
    await wrapper.get('.mapgis-risk-runtime__error el-button').trigger('click')
    await flushPromises()
    expect(maps).toHaveLength(2)
    expect(maps[0]?.remove).toHaveBeenCalledOnce()
  })
})
