import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapGisRuntimeGridCollection } from '@/map/mapGisRiskRuntimeModel'
import type {
  ScenePreparationState,
  SceneRuntimeFailure,
} from '@/map/mapGisWebClientSceneRuntime'

const runtimeFactory = vi.hoisted(() => ({
  instances: [] as Array<Record<string, any>>,
  create: vi.fn(),
}))

vi.mock('@/map/mapGisWebClientSceneRuntime', () => ({
  createMapGisWebClientSceneRuntime: vi.fn(() => {
    const runtime: Record<string, any> = {
      create: vi.fn(),
      updateGridCollection: vi.fn(),
      updateDistrictBoundaries: vi.fn(),
      setRiskMode: vi.fn(),
      setSelectedGrid: vi.fn(),
      setDistrictVisible: vi.fn(),
      resetView: vi.fn(),
      resize: vi.fn(),
      destroy: vi.fn(),
      ready: Promise.resolve(),
    }
    runtimeFactory.instances.push(runtime)
    runtimeFactory.create()
    return runtime
  }),
}))

const resizeObserver = vi.hoisted(() => ({
  instances: [] as Array<{ callback: ResizeObserverCallback; observe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }>,
}))

import MapGisWebClientSceneRuntime from './MapGisWebClientSceneRuntime.vue'

const collection: MapGisRuntimeGridCollection = {
  type: 'FeatureCollection',
  features: [],
}

const districtBoundaries = {
  type: 'FeatureCollection' as const,
  features: [],
}

describe('MapGIS WebClient Scene Runtime Vue wrapper', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    runtimeFactory.instances.length = 0
    resizeObserver.instances.length = 0
    vi.stubGlobal('ResizeObserver', class {
      readonly callback: ResizeObserverCallback
      readonly observe = vi.fn()
      readonly disconnect = vi.fn()

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
        resizeObserver.instances.push(this)
      }
    })
  })

  it('creates one Runtime with mode-aware props and forwards updates to that Runtime', async () => {
    const wrapper = mount(MapGisWebClientSceneRuntime, {
      props: {
        gridCollection: collection,
        districtBoundaries,
        selectedGridId: 'grid-1',
        riskMode: 'columns',
        districtVisible: true,
        ariaLabel: '三维风险场景',
      },
    })
    await nextTick()

    const runtime = runtimeFactory.instances[0]!
    expect(runtimeFactory.instances).toHaveLength(1)
    expect(runtime.create).toHaveBeenCalledWith(expect.objectContaining({
      gridCollection: collection,
      districtBoundaries,
      selectedGridId: 'grid-1',
      riskMode: 'columns',
      districtVisible: true,
    }))
    expect(wrapper.find('[data-mapgis-webclient-scene-runtime]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="三维风险场景"]').exists()).toBe(true)

    const nextCollection: MapGisRuntimeGridCollection = { type: 'FeatureCollection', features: [] }
    const nextBoundaries = { type: 'FeatureCollection' as const, features: [] }
    await wrapper.setProps({
      gridCollection: nextCollection,
      districtBoundaries: nextBoundaries,
      selectedGridId: 'grid-2',
      riskMode: 'grid',
      districtVisible: false,
    })

    expect(runtimeFactory.instances).toHaveLength(1)
    expect(runtime.updateGridCollection).toHaveBeenCalledWith(nextCollection)
    expect(runtime.updateDistrictBoundaries).toHaveBeenCalledWith(nextBoundaries)
    expect(runtime.setSelectedGrid).toHaveBeenCalledWith('grid-2')
    expect(runtime.setRiskMode).toHaveBeenCalledWith('grid')
    expect(runtime.setDistrictVisible).toHaveBeenCalledWith(false)
  })

  it('forwards switching state and suppresses grid selection while switching', async () => {
    const wrapper = mount(MapGisWebClientSceneRuntime, {
      props: {
        gridCollection: collection,
        districtBoundaries,
        selectedGridId: null,
        riskMode: 'columns',
        districtVisible: true,
      },
    })
    await nextTick()

    const runtime = runtimeFactory.instances[0]!
    const createOptions = runtime.create.mock.calls[0]?.[0] as {
      onGridSelect: (gridId: string) => void
      onSwitchingChange: (switching: boolean) => void
    }
    createOptions.onSwitchingChange(true)
    createOptions.onGridSelect('grid-1')
    expect(wrapper.emitted('select-grid')).toBeUndefined()
    expect(wrapper.emitted('switching-change')).toEqual([[true]])

    createOptions.onSwitchingChange(false)
    createOptions.onGridSelect('grid-2')
    expect(wrapper.emitted('select-grid')).toEqual([['grid-2']])
    expect(wrapper.emitted('switching-change')).toEqual([[true], [false]])
  })

  it('shows preparation state and forwards it without creating another Runtime', async () => {
    const wrapper = mount(MapGisWebClientSceneRuntime, {
      props: {
        gridCollection: collection,
        districtBoundaries,
        selectedGridId: null,
        riskMode: 'columns',
        districtVisible: true,
      },
    })
    await nextTick()

    const runtime = runtimeFactory.instances[0]!
    const createOptions = runtime.create.mock.calls[0]?.[0] as {
      onPreparationStateChange: (state: ScenePreparationState, elapsedMs?: number) => void
    }
    createOptions.onPreparationStateChange('preparing')
    await nextTick()

    expect(wrapper.get('[data-scene-preparation-overlay]').text()).toContain('正在准备三维风险场景')
    expect(wrapper.emitted('preparation-change')).toEqual([['preparing', undefined]])

    createOptions.onPreparationStateChange('ready', 123)
    await nextTick()

    expect(wrapper.find('[data-scene-preparation-overlay]').exists()).toBe(false)
    expect(wrapper.emitted('preparation-change')).toEqual([['preparing', undefined], ['ready', 123]])
    expect(runtimeFactory.instances).toHaveLength(1)
  })

  it('forwards structured Runtime failures without exposing a stack and owns one ResizeObserver', async () => {
    const wrapper = mount(MapGisWebClientSceneRuntime, {
      props: {
        gridCollection: collection,
        districtBoundaries,
        selectedGridId: null,
        riskMode: 'columns',
        districtVisible: true,
      },
    })
    await nextTick()

    const runtime = runtimeFactory.instances[0]!
    const failure: SceneRuntimeFailure = {
      kind: 'initialization',
      message: 'WebGL 初始化失败',
    }
    const createOptions = runtime.create.mock.calls[0]?.[0] as {
      onRuntimeError: (value: SceneRuntimeFailure) => void
    }
    createOptions.onRuntimeError(failure)

    expect(wrapper.emitted('runtime-error')).toEqual([[failure]])
    expect(wrapper.text()).not.toContain('Cesium')
    expect(resizeObserver.instances).toHaveLength(1)
    resizeObserver.instances[0]!.callback([], {} as ResizeObserver)
    expect(runtime.resize).toHaveBeenCalledOnce()

    wrapper.unmount()
    expect(runtime.destroy).toHaveBeenCalledOnce()
    expect(resizeObserver.instances[0]!.disconnect).toHaveBeenCalledOnce()
  })

  it('recreates the Runtime only after a user-provided retry token changes', async () => {
    const wrapper = mount(MapGisWebClientSceneRuntime, {
      props: {
        gridCollection: collection,
        districtBoundaries,
        selectedGridId: null,
        riskMode: 'columns',
        districtVisible: true,
        retryToken: 0,
      },
    })
    await nextTick()

    const firstRuntime = runtimeFactory.instances[0]!
    await wrapper.setProps({ retryToken: 1 })
    expect(runtimeFactory.instances).toHaveLength(1)
    expect(firstRuntime.create).toHaveBeenCalledOnce()

    const failure: SceneRuntimeFailure = {
      kind: 'context-lost',
      message: '地图上下文已丢失',
    }
    const createOptions = firstRuntime.create.mock.calls[0]?.[0] as {
      onRuntimeError: (value: SceneRuntimeFailure) => void
    }
    createOptions.onRuntimeError(failure)
    await wrapper.setProps({ retryToken: 2 })

    expect(firstRuntime.destroy).toHaveBeenCalledOnce()
    expect(runtimeFactory.instances).toHaveLength(2)
    expect(runtimeFactory.instances[1]!.create).toHaveBeenCalledOnce()
  })
})
