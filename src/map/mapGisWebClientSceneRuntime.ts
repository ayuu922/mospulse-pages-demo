import '@mapgis/cesium/Build/Cesium/Widgets/widgets.css'
import * as Cesium from '@mapgis/cesium'
import {
  Basemap,
  Collection,
  Map as MapGisMap,
  Point,
  SpatialReference,
  ViewEventType,
  WMTSLayer,
} from '@mapgis/webclient-common'
import { SceneView } from '@mapgis/webclient-cesium-plugin'
import { resolveMapGisWebClientConfig } from '@/config/mapGisWebClient'
import type { SceneRiskMode } from '@/config/mapGisWebClientScene'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'
import type { MapGisRuntimeGridCollection } from './mapGisRiskRuntimeModel'
import { getSceneInitialView } from './mapGisWebClientScenePresentation'
import {
  createRiskSceneLayers,
  createSelectedRiskSceneLayer,
  setRiskSceneMode,
  updateRiskSceneLayers,
  updateSelectedRiskSceneLayer,
} from './mapGisWebClientSceneLayerAdapter'
import type {
  SceneRiskLayersAdapter,
  SelectedRiskSceneLayerAdapter,
} from './mapGisWebClientSceneLayerAdapter'
import {
  createSceneDistrictLayers,
  setSceneDistrictVisibility,
  updateSceneDistrictLayers,
} from './mapGisWebClientSceneDistrictAdapter'
import type { SceneDistrictLayersAdapter } from './mapGisWebClientSceneDistrictAdapter'

export type SceneRuntimeFailure =
  | { kind: 'initialization'; message: string }
  | { kind: 'preparation'; message: string }
  | { kind: 'context-lost'; message: string }

export type ScenePreparationState = 'idle' | 'preparing' | 'ready' | 'failed'

export interface MapGisWebClientSceneRuntimeOptions {
  container: HTMLElement | string
  viewId: string
  gridCollection: MapGisRuntimeGridCollection
  districtBoundaries: SceneDistrictBoundaryCollectionVM
  selectedGridId: string | null
  riskMode: SceneRiskMode
  districtVisible: boolean
  onGridSelect?: (gridId: string) => void
  onRuntimeError?: (failure: SceneRuntimeFailure) => void
  onSwitchingChange?: (switching: boolean) => void
  onPreparationStateChange?: (state: ScenePreparationState, elapsedMs?: number) => void
}

export interface MapGisWebClientSceneRuntime {
  readonly map: MapGisMap | null
  readonly view: SceneView | null
  readonly riskLayers: SceneRiskLayersAdapter | null
  readonly selectedLayer: SelectedRiskSceneLayerAdapter | null
  readonly districtLayers: SceneDistrictLayersAdapter | null
  readonly ready: Promise<void>
  create(options: MapGisWebClientSceneRuntimeOptions): void
  updateGridCollection(collection: MapGisRuntimeGridCollection): void
  updateDistrictBoundaries(boundaries: SceneDistrictBoundaryCollectionVM): void
  setRiskMode(mode: SceneRiskMode): void
  setSelectedGrid(gridId: string | null): void
  setDistrictVisible(visible: boolean): void
  resetView(): void
  resize(): void
  destroy(): void
}

type RuntimeEventTarget = {
  addEventListener: (type: string, listener: EventListener, options?: boolean) => void
  removeEventListener: (type: string, listener: EventListener, options?: boolean) => void
}

function configureCesium() {
  const globalObject = globalThis as typeof globalThis & {
    CESIUM_BASE_URL?: string
    Cesium?: unknown
  }
  globalObject.CESIUM_BASE_URL = '/cesium/'
  globalObject.Cesium = Cesium
}

function createSceneBasemap() {
  const config = resolveMapGisWebClientConfig(import.meta.env)
  const spatialReference = new SpatialReference({ wkid: config.spatialReferenceWkid })
  return new Basemap({
    id: 'mosquito-risk-scene-webclient-basemap',
    baseLayers: new Collection(config.basemaps.standard.layers.map((layer) => new WMTSLayer({
      id: layer.id,
      url: layer.url,
      tokenKey: config.tokenKey,
      tokenValue: config.tokenValue ?? undefined,
      visible: true,
    }))),
    spatialReference,
  })
}

function resolveContainerTarget(container: HTMLElement | string): RuntimeEventTarget | null {
  if (typeof container !== 'string' && container && typeof container.addEventListener === 'function') {
    return container
  }
  if (typeof document === 'undefined' || typeof container !== 'string') return null
  const element = document.getElementById(container)
  return element && typeof element.addEventListener === 'function' ? element : null
}

function readGridId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function readHitGridId(hit: unknown): string | null {
  if (!hit || typeof hit !== 'object') return null
  const graphic = (hit as {
    graphic?: { id?: unknown; attributes?: Record<string, unknown> }
  }).graphic
  if (!graphic) return null
  return readGridId(graphic.id) ?? readGridId(graphic.attributes?.gridId)
}

function isFiniteScreenPoint(event: { x?: unknown; y?: unknown } | undefined): event is { x: number; y: number } {
  return typeof event?.x === 'number'
    && typeof event.y === 'number'
    && Number.isFinite(event.x)
    && Number.isFinite(event.y)
}

function currentGridIds(collection: MapGisRuntimeGridCollection) {
  return new Set(collection.features.flatMap((feature) => [feature.id, feature.properties.gridId]))
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function createMapGisWebClientSceneRuntime(): MapGisWebClientSceneRuntime {
  let map: MapGisMap | null = null
  let view: SceneView | null = null
  let riskLayers: SceneRiskLayersAdapter | null = null
  let selectedLayer: SelectedRiskSceneLayerAdapter | null = null
  let districtLayers: SceneDistrictLayersAdapter | null = null
  let options: MapGisWebClientSceneRuntimeOptions | null = null
  let currentCollection: MapGisRuntimeGridCollection = { type: 'FeatureCollection', features: [] }
  let currentDistrictBoundaries: SceneDistrictBoundaryCollectionVM = { type: 'FeatureCollection', features: [] }
  let selectedGridId: string | null = null
  let riskMode: SceneRiskMode = 'columns'
  let districtVisible = true
  let collectionPrepared = false
  let collectionVersion = 0
  let preparationState: ScenePreparationState = 'idle'
  let preparationRun = 0
  let mounted = false
  let switching = false
  let initialViewPositioned = false
  let disposed = false
  let failureReported = false
  let resolveReady: (() => void) | null = null
  let ready = Promise.resolve()
  let readyResolved = false
  let loadedHandler: (() => void | Promise<void>) | null = null
  let clickHandler: ((event?: { x?: number; y?: number }) => void) | null = null
  let contextLostTarget: RuntimeEventTarget | null = null
  let contextLostHandler: EventListener | null = null

  const resolveCurrentReady = () => {
    if (readyResolved) return
    readyResolved = true
    resolveReady?.()
    resolveReady = null
  }

  const reportFailure = (failure: SceneRuntimeFailure) => {
    if (failureReported) return
    failureReported = true
    options?.onRuntimeError?.(failure)
    resolveCurrentReady()
  }

  const setSwitching = (value: boolean) => {
    if (switching === value) return
    switching = value
    options?.onSwitchingChange?.(value)
  }

  const setPreparationState = (state: ScenePreparationState, elapsedMs?: number) => {
    preparationState = state
    options?.onPreparationStateChange?.(state, elapsedMs)
  }

  const waitForAnimationFrame = () => new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve())
      return
    }
    resolve()
  })

  const goToInitialView = () => {
    if (disposed || initialViewPositioned || !view || !collectionPrepared) return
    const initialView = getSceneInitialView(currentCollection, selectedGridId)
    if (!initialView) return
    const config = resolveMapGisWebClientConfig(import.meta.env)
    initialViewPositioned = true
    void view.goTo({
      center: new Point({
        coordinates: [...initialView.center] as [number, number],
        spatialReference: new SpatialReference({ wkid: config.spatialReferenceWkid }),
      }),
      zoom: initialView.zoom,
    }, { animate: false, orientation: initialView.orientation })
  }

  const updateDistrictMode = () => {
    if (!districtLayers) return
    setSceneDistrictVisibility(districtLayers, riskMode === 'grid' && districtVisible)
  }

  const prepareRiskLayers = async (): Promise<boolean> => {
    if (disposed || !riskLayers) return false
    const run = ++preparationRun
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
    setPreparationState('preparing')

    riskLayers.flatLayer.visible = true
    riskLayers.extrusionLayer.visible = false
    await waitForAnimationFrame()
    await waitForAnimationFrame()

    if (disposed || run !== preparationRun) return false
    riskLayers.flatLayer.visible = false
    riskLayers.extrusionLayer.visible = true
    await waitForAnimationFrame()
    await waitForAnimationFrame()

    if (disposed || run !== preparationRun) return false
    riskLayers.flatLayer.visible = riskMode === 'grid'
    riskLayers.extrusionLayer.visible = riskMode === 'columns'
    const finishedAt = typeof performance !== 'undefined' ? performance.now() : Date.now()
    setPreparationState('ready', finishedAt - startedAt)
    return true
  }

  const mountLayers = async () => {
    if (disposed || mounted || !map) return
    mounted = true
    try {
      riskLayers = createRiskSceneLayers(currentCollection, riskMode)
      selectedLayer = createSelectedRiskSceneLayer(currentCollection, selectedGridId, true, riskMode)
      districtLayers = createSceneDistrictLayers(currentDistrictBoundaries, riskMode === 'grid' && districtVisible)
      updateDistrictMode()

      map.add(riskLayers.flatLayer)
      map.add(riskLayers.extrusionLayer)
      map.add(selectedLayer.layer)
      map.add(districtLayers.boundaryLayer)
      map.add(districtLayers.labelLayer)
      const prepared = await prepareRiskLayers()
      if (prepared && preparationState === 'ready') {
        goToInitialView()
        resolveCurrentReady()
      }
    } catch (error: unknown) {
      setPreparationState('failed')
      reportFailure({ kind: 'preparation', message: errorMessage(error) })
    }
  }

  const handleImmediateClick = async (event?: { x?: number; y?: number }) => {
    if (disposed || switching || preparationState !== 'ready' || !mounted || !view || !riskLayers || !isFiniteScreenPoint(event)) return
    const activeRiskLayer = riskMode === 'grid' ? riskLayers.flatLayer : riskLayers.extrusionLayer
    if (!activeRiskLayer.visible) return

    const versionAtClick = collectionVersion
    const activeView = view
    const hits = await Promise.resolve(activeView.hitTest({ x: event.x, y: event.y }))
    if (disposed || switching || !mounted || versionAtClick !== collectionVersion) return
    if (!activeRiskLayer.visible) return

    const ids = currentGridIds(currentCollection)
    const selectedId = hits
      .filter((hit) => hit && typeof hit === 'object' && (hit as { layer?: unknown }).layer === activeRiskLayer)
      .map(readHitGridId)
      .find((gridId): gridId is string => gridId !== null && ids.has(gridId))
    if (selectedId) options?.onGridSelect?.(selectedId)
  }

  const bindContextLost = () => {
    if (!options) return
    contextLostTarget = resolveContainerTarget(options.container)
    if (!contextLostTarget) return
    contextLostHandler = (event) => {
      if (typeof event.preventDefault === 'function') event.preventDefault()
      reportFailure({
        kind: 'context-lost',
        message: '三维地图 WebGL 上下文已丢失，请重试或返回二维风险页面。',
      })
    }
    contextLostTarget.addEventListener('webglcontextlost', contextLostHandler, true)
  }

  const unbindContextLost = () => {
    if (contextLostTarget && contextLostHandler) {
      contextLostTarget.removeEventListener('webglcontextlost', contextLostHandler, true)
    }
    contextLostTarget = null
    contextLostHandler = null
  }

  return {
    get map() {
      return map
    },
    get view() {
      return view
    },
    get riskLayers() {
      return riskLayers
    },
    get selectedLayer() {
      return selectedLayer
    },
    get districtLayers() {
      return districtLayers
    },
    get ready() {
      return ready
    },

    create(runtimeOptions) {
      if (map || view) throw new Error('MapGIS 三维 Runtime 已创建')
      options = runtimeOptions
      currentCollection = runtimeOptions.gridCollection
      currentDistrictBoundaries = runtimeOptions.districtBoundaries
      selectedGridId = runtimeOptions.selectedGridId
      riskMode = runtimeOptions.riskMode
      districtVisible = runtimeOptions.districtVisible
      collectionPrepared = currentCollection.features.length > 0
      collectionVersion = 0
      mounted = false
      switching = false
      initialViewPositioned = false
      disposed = false
      failureReported = false
      preparationState = 'idle'
      preparationRun = 0
      readyResolved = false
      ready = new Promise<void>((resolve) => {
        resolveReady = resolve
      })

      try {
        configureCesium()
        map = new MapGisMap({ basemap: createSceneBasemap() })
        view = new SceneView({
          viewId: runtimeOptions.viewId,
          container: runtimeOptions.container,
          map,
          initialGoTo: false,
        })
        bindContextLost()
        loadedHandler = () => mountLayers()
        clickHandler = (event) => { void handleImmediateClick(event) }
        view.on(ViewEventType.loaded, loadedHandler)
        view.on(ViewEventType.immediateClick, clickHandler)
        if ((view as SceneView & { loaded?: boolean }).loaded === true) void mountLayers()
      } catch (error) {
        reportFailure({
          kind: 'initialization',
          message: '三维地图初始化失败：' + errorMessage(error),
        })
        this.destroy()
      }
    },

    updateGridCollection(collection) {
      currentCollection = collection
      collectionVersion += 1
      collectionPrepared = collection.features.length > 0
      if (!mounted || !riskLayers || !selectedLayer) {
        return
      }
      updateRiskSceneLayers(riskLayers, collection)
      updateSelectedRiskSceneLayer(selectedLayer, currentCollection, selectedGridId, true, riskMode)
      updateDistrictMode()
      void prepareRiskLayers().then((prepared) => {
        if (prepared && preparationState === 'ready') {
          goToInitialView()
          resolveCurrentReady()
        }
      }).catch((error: unknown) => {
        setPreparationState('failed')
        reportFailure({ kind: 'preparation', message: errorMessage(error) })
      })
    },

    updateDistrictBoundaries(boundaries) {
      currentDistrictBoundaries = boundaries
      if (mounted && districtLayers) {
        updateSceneDistrictLayers(districtLayers, boundaries)
        updateDistrictMode()
      }
    },

    setRiskMode(mode) {
      if (riskMode === mode) return
      riskMode = mode
      if (!mounted || !riskLayers || !selectedLayer || !districtLayers) return
      if (preparationState !== 'ready') return
      setSwitching(true)
      try {
        setRiskSceneMode(riskLayers, mode)
        updateSelectedRiskSceneLayer(selectedLayer, currentCollection, selectedGridId, true, mode)
        updateDistrictMode()
      } finally {
        setSwitching(false)
      }
    },

    setSelectedGrid(gridId) {
      selectedGridId = gridId
      if (mounted && selectedLayer) {
        updateSelectedRiskSceneLayer(selectedLayer, currentCollection, selectedGridId, true, riskMode)
      }
    },

    setDistrictVisible(visible) {
      districtVisible = visible
      if (mounted && riskMode === 'grid' && districtLayers) {
        setSceneDistrictVisibility(districtLayers, visible)
      }
    },

    resetView() {
      if (!view) return
      const initialView = getSceneInitialView(currentCollection, selectedGridId)
      if (!initialView) return
      const config = resolveMapGisWebClientConfig(import.meta.env)
      void view.goTo({
        center: new Point({
          coordinates: [...initialView.center] as [number, number],
          spatialReference: new SpatialReference({ wkid: config.spatialReferenceWkid }),
        }),
        zoom: initialView.zoom,
      }, { animate: false, orientation: initialView.orientation })
    },

    resize() {
      ;(view as (SceneView & { resize?: () => void }) | null)?.resize?.()
    },

    destroy() {
      if (!view && !map) return
      disposed = true
      collectionVersion += 1
      preparationRun += 1
      if (view && loadedHandler) view.off(ViewEventType.loaded, loadedHandler)
      if (view && clickHandler) view.off(ViewEventType.immediateClick, clickHandler)
      unbindContextLost()
      riskLayers?.flatLayer.removeAll()
      riskLayers?.extrusionLayer.removeAll()
      selectedLayer?.layer.removeAll()
      districtLayers?.boundaryLayer.removeAll()
      districtLayers?.labelLayer.removeAll()
      resolveCurrentReady()
      view?.destroy()
      view = null
      map = null
      riskLayers = null
      selectedLayer = null
      districtLayers = null
      loadedHandler = null
      clickHandler = null
      options = null
      mounted = false
      preparationState = 'idle'
    },
  }
}
