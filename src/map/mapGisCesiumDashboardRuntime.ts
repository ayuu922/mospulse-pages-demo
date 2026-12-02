import type { DashboardPoiVM, DashboardMapMode } from '@/types/viewModels/dashboard'
import type { MapToolAction } from '@/types/viewModels/map'
import type {
  DashboardRuntimeGridCollection,
  DashboardRuntimeGridFeature,
  DashboardRuntimePoiFeature,
} from './mapGisDashboardRuntimeModel'
import {
  createDashboardSelectedGridFeature,
  createDashboardSelectedPoiFeature,
} from './mapGisDashboardRuntimeModel'
import type {
  DashboardRuntimeState,
  MapGisDashboardRuntime,
  MapGisDashboardRuntimeOptions,
  MapGisWebClientExtent,
} from './mapGisDashboardRuntime'
import {
  createMapGisCesiumDashboardLayerAdapter,
} from './mapGisCesiumDashboardLayerAdapter'
import type {
  MapGisCesiumDashboardLayerAdapter,
  MapGisCesiumDashboardSdk,
} from './mapGisCesiumDashboardLayerAdapter'

type CesiumRuntimeConstructor<T> = new (options?: Record<string, unknown>) => T

export interface MapGisCesiumDashboardMapLike {
  add(layer: unknown): unknown
  remove?(layer: unknown): unknown
}

export interface MapGisCesiumDashboardViewLike {
  loaded?: boolean
  on(event: string, handler: (event?: unknown) => void): unknown
  off(event: string, handler: (event?: unknown) => void): unknown
  hitTest(screenPoint: { x: number; y: number }): Promise<unknown[]> | unknown[]
  goTo(target: unknown, options?: unknown): Promise<unknown> | unknown
  takeScreenshot(options: unknown): Promise<{ dataUrl?: string }> | { dataUrl?: string }
  resize?(): void
  destroy(): void
}

export interface MapGisCesiumDashboardWmtsLayerLike {
  load(): Promise<unknown> | unknown
}

export interface MapGisCesiumDashboardRuntimeSdk extends MapGisCesiumDashboardSdk {
  Map: CesiumRuntimeConstructor<MapGisCesiumDashboardMapLike>
  Basemap: CesiumRuntimeConstructor<unknown>
  Collection: new (items?: unknown[]) => unknown
  Extent: CesiumRuntimeConstructor<unknown>
  WMTSLayer: CesiumRuntimeConstructor<MapGisCesiumDashboardWmtsLayerLike>
  SceneView: CesiumRuntimeConstructor<MapGisCesiumDashboardViewLike>
  ViewEventType: {
    loaded: string
    immediateClick: string
    resize: string
  }
  PictureFormat: {
    PNG: unknown
  }
}

export type MapGisCesiumDashboardSdkLoader = (context: {
  assetBaseUrl: string
}) => Promise<MapGisCesiumDashboardRuntimeSdk>

export interface MapGisCesiumDashboardRuntimeFactoryOptions {
  loadSdk?: MapGisCesiumDashboardSdkLoader
  assetBaseUrl?: string
}

export interface MapGisCesiumDashboardRuntime extends MapGisDashboardRuntime {
  readonly runtimeKind: 'cesium'
  resize(): void
}

interface CesiumDashboardRuntimeState {
  map: MapGisCesiumDashboardMapLike | null
  view: MapGisCesiumDashboardViewLike | null
  spatialReference: unknown | null
  layerAdapter: MapGisCesiumDashboardLayerAdapter | null
}

const TOP_DOWN_ORIENTATION = {
  heading: 0,
  pitch: -Math.PI / 2,
  roll: 0,
}

const DEFAULT_CENTER: [number, number] = [113.275, 23.125]
const DEFAULT_ZOOM = 8
const CESIUM_STYLESHEET_ID = 'mospulse-cesium-widgets-css'

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function normalizeAssetBaseUrl(value: string): string {
  return value.endsWith('/') ? value : `${value}/`
}

export function resolveCesiumAssetBaseUrl(): string {
  const baseUrl = typeof import.meta.env?.BASE_URL === 'string' && import.meta.env.BASE_URL.length > 0
    ? import.meta.env.BASE_URL
    : '/'
  return normalizeAssetBaseUrl(`${baseUrl.replace(/\/$/, '')}/cesium`)
}

export function ensureCesiumWidgetStylesheet(assetBaseUrl: string): void {
  if (typeof document === 'undefined') return
  if (document.getElementById(CESIUM_STYLESHEET_ID)) return

  const link = document.createElement('link')
  link.id = CESIUM_STYLESHEET_ID
  link.rel = 'stylesheet'
  link.href = `${normalizeAssetBaseUrl(assetBaseUrl)}Widgets/widgets.css`
  document.head.appendChild(link)
}

function configureCesiumGlobals(cesium: unknown, assetBaseUrl: string): void {
  const globalObject = globalThis as typeof globalThis & {
    CESIUM_BASE_URL?: string
    Cesium?: unknown
  }
  globalObject.CESIUM_BASE_URL = normalizeAssetBaseUrl(assetBaseUrl)
  globalObject.Cesium = cesium
  ensureCesiumWidgetStylesheet(assetBaseUrl)
}

async function loadDefaultCesiumSdk({ assetBaseUrl }: { assetBaseUrl: string }): Promise<MapGisCesiumDashboardRuntimeSdk> {
  const cesiumModule = await import('@mapgis/cesium')
  const cesium = (cesiumModule as { default?: unknown }).default ?? cesiumModule
  configureCesiumGlobals(cesium, assetBaseUrl)

  const common = await import('@mapgis/webclient-common')
  const plugin = await import('@mapgis/webclient-cesium-plugin')

  return {
    Map: common.Map,
    Basemap: common.Basemap,
    Collection: common.Collection,
    Extent: common.Extent,
    Point: common.Point,
    Polygon: common.Polygon,
    MultiPolygon: common.MultiPolygon,
    SpatialReference: common.SpatialReference,
    Feature: common.Feature,
    GraphicsLayer: common.GraphicsLayer,
    Color: common.Color,
    ColorMaterial: common.ColorMaterial,
    ExtrudeSymbol3DLayer: common.ExtrudeSymbol3DLayer,
    PolygonSymbol3D: common.PolygonSymbol3D,
    SimpleMarkerSymbol: common.SimpleMarkerSymbol,
    SimpleLineSymbol: common.SimpleLineSymbol,
    WMTSLayer: common.WMTSLayer,
    SceneView: plugin.SceneView,
    ViewEventType: common.ViewEventType,
    PictureFormat: common.PictureFormat,
  } as unknown as MapGisCesiumDashboardRuntimeSdk
}

function finiteExtent(extent: MapGisWebClientExtent): MapGisWebClientExtent {
  const values = [extent.xmin, extent.ymin, extent.xmax, extent.ymax]
  if (values.every(Number.isFinite) && extent.xmin < extent.xmax && extent.ymin < extent.ymax) return extent
  throw new Error('首页 Cesium 地图范围无效')
}

function collectionExtent(collection: DashboardRuntimeGridCollection): MapGisWebClientExtent | null {
  const coordinates: Array<[number, number]> = []
  collection.features.forEach((feature) => {
    if (feature.geometry.type === 'Polygon') {
      feature.geometry.coordinates.forEach((ring) => ring.forEach((coordinate) => coordinates.push(coordinate)))
      return
    }
    feature.geometry.coordinates.forEach((polygon) => polygon.forEach((ring) => ring.forEach((coordinate) => coordinates.push(coordinate))))
  })

  if (coordinates.length === 0) return null
  const longitudes = coordinates.map(([longitude]) => longitude).filter(Number.isFinite)
  const latitudes = coordinates.map(([, latitude]) => latitude).filter(Number.isFinite)
  if (longitudes.length === 0 || latitudes.length === 0) return null

  return {
    xmin: Math.min(...longitudes),
    ymin: Math.min(...latitudes),
    xmax: Math.max(...longitudes),
    ymax: Math.max(...latitudes),
  }
}

function toExtent(
  sdk: MapGisCesiumDashboardRuntimeSdk,
  extent: MapGisWebClientExtent,
  spatialReference: unknown,
) {
  return new sdk.Extent({ ...finiteExtent(extent), spatialReference })
}

function readStringId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function readHitGridId(hit: unknown): string | null {
  if (!hit || typeof hit !== 'object') return null
  const graphic = (hit as {
    graphic?: {
      id?: unknown
      attributes?: Record<string, unknown>
      properties?: Record<string, unknown>
    }
  }).graphic
  if (!graphic) return null
  return readStringId(graphic.id)
    ?? readStringId(graphic.attributes?.gridId)
    ?? readStringId(graphic.properties?.gridId)
}

function screenPoint(event: unknown): { x: number; y: number } | null {
  if (!event || typeof event !== 'object') return null
  const { x, y } = event as { x?: unknown; y?: unknown }
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}

function createBasemap(
  sdk: MapGisCesiumDashboardRuntimeSdk,
  options: MapGisDashboardRuntimeOptions,
  spatialReference: unknown,
) {
  const wmtsLayers = options.basemap.layers.map((layer) => new sdk.WMTSLayer({
    id: layer.id,
    url: layer.url,
    tokenKey: options.tokenKey,
    tokenValue: options.tokenValue ?? undefined,
    visible: true,
  }))

  const basemap = new sdk.Basemap({
    id: `mospulse-dashboard-cesium-${options.basemap.id}-basemap`,
    baseLayers: new sdk.Collection(wmtsLayers),
    spatialReference,
  })

  return { basemap, wmtsLayers }
}

function selectedGridFeature(
  collection: DashboardRuntimeGridCollection,
  gridId: string | null,
): DashboardRuntimeGridFeature | null {
  return createDashboardSelectedGridFeature(collection, gridId)
}

function selectedPoiFeature(poi: DashboardPoiVM | null): DashboardRuntimePoiFeature | null {
  return createDashboardSelectedPoiFeature(poi)
}

export function createMapGisCesiumDashboardRuntime(
  factoryOptions: MapGisCesiumDashboardRuntimeFactoryOptions = {},
): MapGisCesiumDashboardRuntime {
  const loadSdk = factoryOptions.loadSdk ?? loadDefaultCesiumSdk
  const assetBaseUrl = normalizeAssetBaseUrl(factoryOptions.assetBaseUrl ?? resolveCesiumAssetBaseUrl())
  const runtimeState: CesiumDashboardRuntimeState = {
    map: null,
    view: null,
    spatialReference: null,
    layerAdapter: null,
  }

  let state: DashboardRuntimeState = 'idle'
  let activeOptions: MapGisDashboardRuntimeOptions | null = null
  let currentCollection: DashboardRuntimeGridCollection | null = null
  let currentMode: DashboardMapMode = 'risk-level'
  let currentSelectedGridId: string | null = null
  let currentSelectedPoi: DashboardPoiVM | null = null
  let resetExtent: MapGisWebClientExtent | null = null
  let sdk: MapGisCesiumDashboardRuntimeSdk | null = null
  let wmtsLayers: MapGisCesiumDashboardWmtsLayerLike[] = []
  let pendingLayerUpdate: Promise<void> = Promise.resolve()
  let cameraZoom = DEFAULT_ZOOM
  let loadedHandler: ((event?: unknown) => void) | null = null
  let loadedResolve: (() => void) | null = null
  let immediateClickHandler: ((event?: unknown) => void) | null = null
  let resizeHandler: ((event?: unknown) => void) | null = null
  let epoch = 0

  const emitState = (next: DashboardRuntimeState, message?: string) => {
    state = next
    activeOptions?.onStateChange?.(next, message)
  }

  const isDestroyed = () => state === 'destroyed'

  const assertReady = () => {
    if (!sdk || !runtimeState.view || !runtimeState.spatialReference || !currentCollection
      || (state !== 'ready' && state !== 'degraded')) {
      throw new Error('首页 Cesium 地图运行时尚未就绪')
    }
    return {
      sdk,
      view: runtimeState.view,
      spatialReference: runtimeState.spatialReference,
      collection: currentCollection,
      layerAdapter: runtimeState.layerAdapter!,
    }
  }

  const waitForLoaded = (currentView: MapGisCesiumDashboardViewLike, currentSdk: MapGisCesiumDashboardRuntimeSdk) => {
    if (currentView.loaded === true) return Promise.resolve()
    return new Promise<void>((resolve) => {
      loadedResolve = resolve
      loadedHandler = () => {
        if (loadedHandler) currentView.off(currentSdk.ViewEventType.loaded, loadedHandler)
        loadedHandler = null
        loadedResolve = null
        resolve()
      }
      currentView.on(currentSdk.ViewEventType.loaded, loadedHandler)
    })
  }

  const registerViewHandlers = (
    currentView: MapGisCesiumDashboardViewLike,
    currentSdk: MapGisCesiumDashboardRuntimeSdk,
    currentAdapter: MapGisCesiumDashboardLayerAdapter,
  ) => {
    const handleClick = async (event?: unknown) => {
      if (isDestroyed() || runtimeState.view !== currentView || runtimeState.layerAdapter !== currentAdapter) return
      const point = screenPoint(event)
      if (!point || !currentCollection) return

      let hits: unknown[]
      try {
        hits = await Promise.resolve(currentView.hitTest(point))
      } catch {
        return
      }
      if (isDestroyed() || runtimeState.view !== currentView || !currentCollection) return

      const validGridIds = new Set(currentCollection.features.flatMap((feature) => [feature.id, feature.properties.gridId]))
      for (const hit of hits) {
        if (!hit || typeof hit !== 'object') continue
        const hitLayer = (hit as { layer?: unknown }).layer
        if (hitLayer !== currentAdapter.riskLayer) {
          const hitLayerId = hitLayer && typeof hitLayer === 'object' && 'id' in hitLayer
            ? (hitLayer as { id?: unknown }).id
            : undefined
          if (hitLayerId !== currentAdapter.riskLayer.id) continue
        }
        const gridId = readHitGridId(hit)
        if (!gridId || !validGridIds.has(gridId)) continue
        activeOptions?.onGridSelected?.(gridId)
        return
      }
    }

    immediateClickHandler = (event) => { void handleClick(event).catch(() => undefined) }
    currentView.on(currentSdk.ViewEventType.immediateClick, immediateClickHandler)

    resizeHandler = () => undefined
    currentView.on(currentSdk.ViewEventType.resize, resizeHandler)
  }

  const goToInitialView = async (
    currentView: MapGisCesiumDashboardViewLike,
    currentSdk: MapGisCesiumDashboardRuntimeSdk,
    spatialReference: unknown,
  ) => {
    const target = resetExtent ?? (currentCollection ? collectionExtent(currentCollection) : null)
    if (!target || isDestroyed()) return
    await Promise.resolve(currentView.goTo(
      { target: toExtent(currentSdk, target, spatialReference) },
      { animate: false, orientation: TOP_DOWN_ORIENTATION },
    )).catch(() => undefined)
  }

  const loadWmtsLayers = async () => {
    await Promise.all(wmtsLayers.map((layer) => Promise.resolve().then(() => layer.load())))
  }

  const create = async (options: MapGisDashboardRuntimeOptions): Promise<void> => {
    if (state === 'destroyed' || runtimeState.view || runtimeState.map || runtimeState.layerAdapter) {
      throw new Error('首页 Cesium runtime 已创建')
    }

    activeOptions = options
    currentCollection = options.collection
    currentMode = options.mode
    currentSelectedGridId = options.selectedGridId
    currentSelectedPoi = options.selectedPoi
    resetExtent = finiteExtent(options.resetExtent)
    const currentEpoch = ++epoch
    emitState('creating')

    try {
      const loadedSdk = await loadSdk({ assetBaseUrl })
      if (isDestroyed() || currentEpoch !== epoch) return
      sdk = loadedSdk

      const spatialReference = new loadedSdk.SpatialReference({ wkid: options.spatialReferenceWkid })
      runtimeState.spatialReference = spatialReference
      const { basemap, wmtsLayers: nextWmtsLayers } = createBasemap(loadedSdk, options, spatialReference)
      wmtsLayers = nextWmtsLayers
      runtimeState.map = new loadedSdk.Map({ basemap })
      runtimeState.view = new loadedSdk.SceneView({
        viewId: options.viewId,
        map: runtimeState.map,
        center: new loadedSdk.Point({
          coordinates: DEFAULT_CENTER,
          spatialReference,
        }),
        zoom: cameraZoom,
        heading: 0,
        tilt: 0,
        initialGoTo: false,
        logoScale: 1,
      })

      const currentView = runtimeState.view
      await waitForLoaded(currentView, loadedSdk)
      if (isDestroyed() || currentEpoch !== epoch || runtimeState.view !== currentView || !runtimeState.map) return
      const collection = currentCollection
      if (!collection) return

      const adapter = createMapGisCesiumDashboardLayerAdapter({
        sdk: loadedSdk,
        collection,
        mode: currentMode,
      })
      runtimeState.layerAdapter = adapter
      runtimeState.map.add(adapter.riskLayer)
      runtimeState.map.add(adapter.selectedGridLayer)
      runtimeState.map.add(adapter.selectedPoiLayer)
      adapter.updateSelectedGrid(selectedGridFeature(collection, currentSelectedGridId))
      adapter.updateSelectedPoi(selectedPoiFeature(currentSelectedPoi))
      registerViewHandlers(currentView, loadedSdk, adapter)

      pendingLayerUpdate = Promise.resolve()
      await pendingLayerUpdate
      await goToInitialView(currentView, loadedSdk, spatialReference)
      if (isDestroyed() || currentEpoch !== epoch) return

      try {
        await loadWmtsLayers()
        if (!isDestroyed() && currentEpoch === epoch) emitState('ready')
      } catch (error) {
        if (!isDestroyed() && currentEpoch === epoch) emitState('degraded', `天地图 WMTS 加载失败：${errorMessage(error)}`)
      }
    } catch (error) {
      if (!isDestroyed() && currentEpoch === epoch) emitState('error', `首页 Cesium runtime 创建失败：${errorMessage(error)}`)
      if (isDestroyed() || currentEpoch !== epoch) return
      throw error
    }
  }

  const destroy = () => {
    if (state === 'destroyed' && !runtimeState.view && !runtimeState.map && !runtimeState.layerAdapter) return
    ++epoch
    if (runtimeState.view && sdk && loadedHandler) runtimeState.view.off(sdk.ViewEventType.loaded, loadedHandler)
    if (runtimeState.view && sdk && immediateClickHandler) runtimeState.view.off(sdk.ViewEventType.immediateClick, immediateClickHandler)
    if (runtimeState.view && sdk && resizeHandler) runtimeState.view.off(sdk.ViewEventType.resize, resizeHandler)
    loadedHandler = null
    loadedResolve?.()
    loadedResolve = null
    immediateClickHandler = null
    resizeHandler = null
    runtimeState.layerAdapter?.destroy()
    runtimeState.layerAdapter = null
    runtimeState.view?.destroy()
    runtimeState.view = null
    runtimeState.map = null
    runtimeState.spatialReference = null
    wmtsLayers = []
    currentCollection = null
    currentSelectedGridId = null
    currentSelectedPoi = null
    sdk = null
    if (state !== 'destroyed') emitState('destroyed')
    activeOptions = null
  }

  const setSelectedGrid = (gridId: string | null) => {
    currentSelectedGridId = gridId
    if (runtimeState.layerAdapter && currentCollection) {
      runtimeState.layerAdapter.updateSelectedGrid(selectedGridFeature(currentCollection, gridId))
    }
  }

  const setSelectedPoi = (poiValue: DashboardPoiVM | null) => {
    currentSelectedPoi = poiValue
    if (runtimeState.layerAdapter) runtimeState.layerAdapter.updateSelectedPoi(selectedPoiFeature(poiValue))
  }

  const updateGridCollection = async (collection: DashboardRuntimeGridCollection): Promise<void> => {
    const { layerAdapter } = assertReady()
    currentCollection = collection
    layerAdapter.updateRisk(collection)
    layerAdapter.updateSelectedGrid(selectedGridFeature(collection, currentSelectedGridId))
    pendingLayerUpdate = Promise.resolve()
    await pendingLayerUpdate
  }

  const setMode = async (mode: DashboardMapMode): Promise<void> => {
    const { layerAdapter } = assertReady()
    currentMode = mode
    layerAdapter.setMode(mode)
    pendingLayerUpdate = Promise.resolve()
    await pendingLayerUpdate
  }

  const resetView = async (): Promise<void> => {
    const { sdk: currentSdk, view, spatialReference } = assertReady()
    if (!resetExtent) return
    await Promise.resolve(view.goTo(
      { target: toExtent(currentSdk, resetExtent, spatialReference) },
      { animate: false, orientation: TOP_DOWN_ORIENTATION },
    ))
  }

  const locateGrid = async (gridId: string): Promise<boolean> => {
    const { sdk: currentSdk, view, spatialReference, collection } = assertReady()
    const feature = collection.features.find((candidate) => candidate.id === gridId || candidate.properties.gridId === gridId)
    if (!feature) return false
    const extent = collectionExtent({ type: 'FeatureCollection', features: [feature] })
    if (!extent) return false
    const center = new currentSdk.Point({
      coordinates: [(extent.xmin + extent.xmax) / 2, (extent.ymin + extent.ymax) / 2],
      spatialReference,
    })
    const result = await Promise.resolve(view.goTo(
      { center, zoom: 10 },
      { animate: false, orientation: TOP_DOWN_ORIENTATION },
    ))
    if (result !== false) cameraZoom = 10
    return result !== false
  }

  const applyMapTool = async (action: MapToolAction): Promise<void> => {
    const { sdk: currentSdk, view, spatialReference, collection } = assertReady()
    if (action === 'reset') {
      await resetView()
      return
    }
    if (action === 'fit') {
      const extent = collectionExtent(collection)
      if (extent) {
        await Promise.resolve(view.goTo(
          { target: toExtent(currentSdk, extent, spatialReference) },
          { animate: false, orientation: TOP_DOWN_ORIENTATION },
        ))
      }
      return
    }
    cameraZoom = Math.max(1, cameraZoom + (action === 'zoom-in' ? 1 : -1))
    await Promise.resolve(view.goTo(
      { zoom: cameraZoom },
      { animate: false, orientation: TOP_DOWN_ORIENTATION },
    ))
  }

  const capturePng = async (): Promise<Blob> => {
    const { sdk: currentSdk, view } = assertReady()
    await pendingLayerUpdate
    if (isDestroyed()) throw new Error('首页 Cesium runtime 已销毁')
    const result = await Promise.resolve(view.takeScreenshot({
      format: currentSdk.PictureFormat.PNG,
      isDownload: false,
    }))
    if (!result.dataUrl || result.dataUrl.trim() === '') throw new Error('MapGIS Cesium 截图未返回 dataUrl')
    const response = await fetch(result.dataUrl)
    const blob = await response.blob()
    if (blob.size === 0) throw new Error('MapGIS Cesium 截图 PNG Blob 为空')
    return blob
  }

  const resize = () => {
    runtimeState.view?.resize?.()
  }

  return {
    runtimeKind: 'cesium',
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
