import {
  createMapGisDashboardRuntime,
} from './mapGisDashboardRuntime'
import type {
  DashboardRuntimeState,
  MapGisDashboardRuntime,
  MapGisDashboardRuntimeOptions,
} from './mapGisDashboardRuntime'
import {
  createMapGisCesiumDashboardRuntime,
} from './mapGisCesiumDashboardRuntime'
import type { MapGisCesiumDashboardRuntime } from './mapGisCesiumDashboardRuntime'
import type { DashboardRuntimeGridCollection } from './mapGisDashboardRuntimeModel'
import type { DashboardMapMode, DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { MapToolAction } from '@/types/viewModels/map'

export type HomepageRuntimeKind = 'cesium' | 'webclient-2d'

export interface MapGisHomepageRuntimeFactoryOptions {
  createCesiumRuntime?: () => MapGisCesiumDashboardRuntime
  createFallbackRuntime?: () => MapGisDashboardRuntime
}

export interface MapGisHomepageRuntime extends MapGisDashboardRuntime {
  readonly runtimeKind: HomepageRuntimeKind
  resize(): void
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function createMapGisHomepageRuntime(
  factoryOptions: MapGisHomepageRuntimeFactoryOptions = {},
): MapGisHomepageRuntime {
  const createCesium = factoryOptions.createCesiumRuntime ?? createMapGisCesiumDashboardRuntime
  const createFallback = factoryOptions.createFallbackRuntime ?? createMapGisDashboardRuntime

  let activeRuntime: MapGisDashboardRuntime | null = null
  let activeKind: HomepageRuntimeKind | null = null
  let generation = 0
  let activeOptions: MapGisDashboardRuntimeOptions | null = null
  let fallbackNotice: string | null = null
  let primaryError: string | null = null

  const isActive = (
    runtime: MapGisDashboardRuntime,
    runtimeGeneration: number,
  ) => activeRuntime === runtime && generation === runtimeGeneration

  const notifyState = (
    runtime: MapGisDashboardRuntime,
    runtimeKind: HomepageRuntimeKind,
    runtimeGeneration: number,
    next: DashboardRuntimeState,
    message?: string,
  ) => {
    if (!isActive(runtime, runtimeGeneration) || !activeOptions) return

    if (runtimeKind === 'cesium' && next === 'error') {
      primaryError = message ?? '首页 Cesium runtime 创建失败'
      return
    }

    if (runtimeKind === 'webclient-2d' && fallbackNotice && (next === 'ready' || next === 'degraded')) {
      const notice = fallbackNotice
      fallbackNotice = null
      const suffix = next === 'degraded' && message ? `；二维底图提示：${message}` : ''
      activeOptions.onStateChange?.('degraded', `${notice}${suffix}`)
      return
    }

    activeOptions.onStateChange?.(next, message)
  }

  const notifyGrid = (
    runtime: MapGisDashboardRuntime,
    runtimeGeneration: number,
    gridId: string,
  ) => {
    if (!isActive(runtime, runtimeGeneration)) return
    activeOptions?.onGridSelected?.(gridId)
  }

  const optionsFor = (
    runtime: MapGisDashboardRuntime,
    runtimeKind: HomepageRuntimeKind,
    runtimeGeneration: number,
    options: MapGisDashboardRuntimeOptions,
  ): MapGisDashboardRuntimeOptions => ({
    ...options,
    onStateChange: (next, message) => notifyState(runtime, runtimeKind, runtimeGeneration, next, message),
    onGridSelected: (gridId) => notifyGrid(runtime, runtimeGeneration, gridId),
  })

  const destroyActive = () => {
    const runtime = activeRuntime
    activeRuntime = null
    activeKind = null
    ++generation
    if (!runtime) return
    try {
      runtime.destroy()
    } catch {
      // 销毁失败不能阻止二维安全降级或组件卸载。
    }
  }

  const createFallbackRuntime = async (notice: string): Promise<void> => {
    if (!activeOptions) throw new Error('首页 runtime 尚未创建')
    destroyActive()

    let runtime: MapGisDashboardRuntime
    try {
      runtime = createFallback()
    } catch (error) {
      fallbackNotice = null
      activeOptions.onStateChange?.('error', `首页二维降级运行时创建失败：${errorMessage(error)}`)
      throw error
    }
    const runtimeGeneration = ++generation
    activeRuntime = runtime
    activeKind = 'webclient-2d'
    fallbackNotice = notice

    try {
      await runtime.create(optionsFor(runtime, 'webclient-2d', runtimeGeneration, activeOptions))
      if (!isActive(runtime, runtimeGeneration)) return
      if (fallbackNotice) {
        const remainingNotice = fallbackNotice
        fallbackNotice = null
        activeOptions.onStateChange?.('degraded', remainingNotice)
      }
    } catch (error) {
      if (isActive(runtime, runtimeGeneration)) {
        fallbackNotice = null
        activeOptions.onStateChange?.('error', `首页二维降级运行时创建失败：${errorMessage(error)}`)
      }
      throw error
    }
  }

  const recoverFromCesiumFailure = async (notice: string): Promise<void> => {
    await createFallbackRuntime(notice)
  }

  const create = async (options: MapGisDashboardRuntimeOptions): Promise<void> => {
    if (activeRuntime || activeOptions) throw new Error('首页 runtime 已创建')
    activeOptions = { ...options }
    primaryError = null

    let runtime: MapGisCesiumDashboardRuntime
    try {
      runtime = createCesium()
    } catch (error) {
      const notice = `首页 Cesium 初始化失败，已切换为二维风险地图：${errorMessage(error)}`
      await recoverFromCesiumFailure(notice)
      return
    }
    const runtimeGeneration = ++generation
    activeRuntime = runtime
    activeKind = 'cesium'

    try {
      await runtime.create(optionsFor(runtime, 'cesium', runtimeGeneration, activeOptions))
      if (!isActive(runtime, runtimeGeneration)) return
      if (primaryError) {
        const notice = `首页 Cesium 初始化失败，已切换为二维风险地图：${primaryError}`
        primaryError = null
        await recoverFromCesiumFailure(notice)
      }
    } catch (error) {
      if (!isActive(runtime, runtimeGeneration)) return
      const notice = `首页 Cesium 初始化失败，已切换为二维风险地图：${errorMessage(error)}`
      primaryError = null
      await recoverFromCesiumFailure(notice)
    }
  }

  const runWithRecovery = async <T>(
    label: string,
    operation: (runtime: MapGisDashboardRuntime) => Promise<T>,
  ): Promise<T> => {
    const runtime = activeRuntime
    if (!runtime) throw new Error('首页地图尚未就绪')
    try {
      return await operation(runtime)
    } catch (error) {
      if (runtime !== activeRuntime || activeKind !== 'cesium') throw error
      const notice = `首页 Cesium ${label}失败，已切换为二维风险地图：${errorMessage(error)}`
      await recoverFromCesiumFailure(notice)
      if (!activeRuntime) throw error
      const fallbackRuntime = activeRuntime
      try {
        return await operation(fallbackRuntime)
      } catch (fallbackError) {
        if (activeRuntime === fallbackRuntime) {
          activeOptions?.onStateChange?.('error', `首页二维降级运行时${label}失败：${errorMessage(fallbackError)}`)
        }
        throw fallbackError
      }
    }
  }

  const destroy = () => {
    fallbackNotice = null
    activeOptions = null
    destroyActive()
  }

  const updateGridCollection = async (collection: DashboardRuntimeGridCollection): Promise<void> => {
    if (!activeOptions) throw new Error('首页地图尚未就绪')
    activeOptions = { ...activeOptions, collection }
    await runWithRecovery('网格更新', (runtime) => runtime.updateGridCollection(collection))
  }

  const setMode = async (mode: DashboardMapMode): Promise<void> => {
    if (!activeOptions) throw new Error('首页地图尚未就绪')
    activeOptions = { ...activeOptions, mode }
    await runWithRecovery('图层切换', (runtime) => runtime.setMode(mode))
  }

  const setSelectedGrid = (gridId: string | null) => {
    if (activeOptions) activeOptions = { ...activeOptions, selectedGridId: gridId }
    activeRuntime?.setSelectedGrid(gridId)
  }

  const setSelectedPoi = (poi: DashboardPoiVM | null) => {
    if (activeOptions) activeOptions = { ...activeOptions, selectedPoi: poi }
    activeRuntime?.setSelectedPoi(poi)
  }

  const applyMapTool = (action: MapToolAction): Promise<void> => (
    runWithRecovery('地图工具操作', (runtime) => runtime.applyMapTool(action))
  )

  const resetView = (): Promise<void> => runWithRecovery('复位', (runtime) => runtime.resetView())

  const locateGrid = (gridId: string): Promise<boolean> => (
    runWithRecovery('网格定位', (runtime) => runtime.locateGrid(gridId))
  )

  const capturePng = (): Promise<Blob> => (
    runWithRecovery('PNG 导出', (runtime) => runtime.capturePng())
  )

  const resize = () => {
    const runtime = activeRuntime as (MapGisDashboardRuntime & { resize?: () => void }) | null
    runtime?.resize?.()
  }

  return {
    get runtimeKind() {
      return activeKind ?? 'cesium'
    },
    create,
    destroy,
    updateGridCollection,
    setMode,
    setSelectedGrid,
    setSelectedPoi,
    applyMapTool,
    resetView,
    locateGrid,
    capturePng,
    resize,
  }
}
