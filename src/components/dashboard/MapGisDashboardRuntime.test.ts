// @vitest-environment jsdom
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { MapToolAction } from '@/types/viewModels/map'
import type { DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { DashboardRuntimeGridCollection } from '@/map/mapGisDashboardRuntimeModel'

const runtimeSdk = vi.hoisted(() => {
  const handles: Array<Record<string, unknown>> = []
  const createMapGisHomepageRuntime = vi.fn(() => {
    const handle: Record<string, unknown> = {
      runtimeKind: 'cesium',
      create: vi.fn(async (options: { onStateChange?: (state: string, message?: string) => void }) => {
        handle.options = options
        options.onStateChange?.('ready')
      }),
      destroy: vi.fn(),
      updateGridCollection: vi.fn(async () => undefined),
      setMode: vi.fn(async () => undefined),
      setSelectedGrid: vi.fn(),
      setSelectedPoi: vi.fn(),
      applyMapTool: vi.fn(async (_action: MapToolAction) => undefined),
      resetView: vi.fn(async () => undefined),
      locateGrid: vi.fn(async () => true),
      capturePng: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
      resize: vi.fn(),
      options: null,
    }
    handles.push(handle)
    return handle
  })
  return { handles, createMapGisHomepageRuntime }
})

vi.mock('@/map/mapGisHomepageRuntime', () => ({
  createMapGisHomepageRuntime: runtimeSdk.createMapGisHomepageRuntime,
}))

import MapGisDashboardRuntime from './MapGisDashboardRuntime.vue'

const collection: DashboardRuntimeGridCollection = { type: 'FeatureCollection', features: [] }
const poi: DashboardPoiVM = {
  poiId: 'poi-1', name: '医院', poiType: 'hospital', longitude: 113, latitude: 23,
  districtId: 'district-440106', districtName: '天河区', gridId: 'grid-1',
}

describe('MapGisDashboardRuntime', () => {
  it('keeps one stable non-zero map container and exposes public runtime methods', async () => {
    const wrapper = mount(MapGisDashboardRuntime, {
      props: { resetExtent: { xmin: 112, ymin: 22, xmax: 114, ymax: 24 }, collection, mode: 'risk-level', selectedGridId: null, selectedPoi: poi },
    })
    await nextTick()
    await Promise.resolve()
    await new Promise((resolve) => setTimeout(resolve, 0))
    const container = wrapper.get('[data-dashboard-map-container]')
    expect(container.attributes('id')).toMatch(/^mosquito-dashboard-map-/)
    expect(container.attributes('data-map-runtime')).toBe('cesium')
    expect(container.attributes('style')).toContain('min-height: 455px')
    expect(runtimeSdk.createMapGisHomepageRuntime).toHaveBeenCalledOnce()
    const handle = runtimeSdk.handles[0]
    expect(handle?.create).toHaveBeenCalledOnce()
    expect(wrapper.emitted('runtime-ready')).toHaveLength(1)
    await (wrapper.vm as unknown as { capturePng: () => Promise<Blob> }).capturePng()
    await (wrapper.vm as unknown as { locateGrid: (id: string) => Promise<boolean> }).locateGrid('grid-1')
    expect(handle?.capturePng).toHaveBeenCalledOnce()
    expect(handle?.locateGrid).toHaveBeenCalledWith('grid-1')
  })

  it('forwards prop updates through caught async watcher calls without window resize commands', async () => {
    const wrapper = mount(MapGisDashboardRuntime, {
      props: { resetExtent: { xmin: 112, ymin: 22, xmax: 114, ymax: 24 }, collection, mode: 'risk-level', selectedGridId: null, selectedPoi: null },
    })
    await nextTick()
    const handle = runtimeSdk.handles[1]
    await wrapper.setProps({ mode: 'hotspot', selectedGridId: 'grid-1', selectedPoi: poi, collection: { ...collection, features: [] } })
    await nextTick()
    expect(handle?.setMode).toHaveBeenCalledWith('hotspot')
    expect(handle?.setSelectedGrid).toHaveBeenCalledWith('grid-1')
    expect(handle?.setSelectedPoi).toHaveBeenCalledWith(poi)
    expect(handle?.updateGridCollection).toHaveBeenCalled()
    await wrapper.unmount()
    expect(handle?.destroy).toHaveBeenCalledOnce()
  })

  it('forwards runtime degraded status and ResizeObserver notifications', async () => {
    const observers: Array<{ callback: ResizeObserverCallback; observe: ReturnType<typeof vi.fn> }> = []
    vi.stubGlobal('ResizeObserver', class {
      readonly observe = vi.fn()
      readonly disconnect = vi.fn()
      constructor(readonly callback: ResizeObserverCallback) {
        observers.push({ callback, observe: this.observe })
      }
    })

    const wrapper = mount(MapGisDashboardRuntime, {
      props: { resetExtent: { xmin: 112, ymin: 22, xmax: 114, ymax: 24 }, collection, mode: 'risk-level', selectedGridId: null, selectedPoi: null },
    })
    await nextTick()
    await Promise.resolve()
    const handle = runtimeSdk.handles[2]
    const options = handle?.options as { onStateChange?: (state: string, message?: string) => void } | undefined
    options?.onStateChange?.('degraded', '首页 Cesium 初始化失败，已切换为二维风险地图')
    await nextTick()
    expect(wrapper.get('[data-basemap-missing]').text()).toContain('首页 Cesium 初始化失败')
    observers[0]?.callback([{ contentRect: { width: 900, height: 500 } } as ResizeObserverEntry], {} as ResizeObserver)
    expect(handle?.resize).toHaveBeenCalledOnce()
    await wrapper.unmount()
    vi.unstubAllGlobals()
  })
})
