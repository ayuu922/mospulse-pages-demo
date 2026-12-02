import {
  Basemap,
  Collection,
  Extent,
  Map as MapGisMap,
  PictureFormat,
  Point,
  SpatialReference,
  ViewEventType,
  WMTSLayer,
} from '@mapgis/webclient-common'
import { MapView } from '@mapgis/webclient-mapboxgl-plugin'
import type { MapViewHitTestResult, MapViewPointerEvent } from '@mapgis/webclient-mapboxgl-plugin'
import type { MapGisWebClientBasemapConfig } from '@/config/mapGisWebClient'
import type { MapToolAction } from '@/types/viewModels/map'
import type { DashboardMapMode, DashboardPoiVM } from '@/types/viewModels/dashboard'
import {
  createDashboardLayerAdapter,
  updateDashboardRiskLayer,
  updateDashboardSelectedGrid,
  updateDashboardSelectedPoi,
} from './mapGisDashboardLayerAdapter'
import type { DashboardLayerAdapter } from './mapGisDashboardLayerAdapter'
import type { DashboardRuntimeGridCollection } from './mapGisDashboardRuntimeModel'

export type DashboardRuntimeState = 'idle' | 'creating' | 'ready' | 'degraded' | 'error' | 'destroyed'

export interface MapGisWebClientExtent {
  xmin: number
  ymin: number
  xmax: number
  ymax: number
}

export interface MapGisDashboardRuntimeOptions {
  viewId: string
  basemap: MapGisWebClientBasemapConfig
  tokenKey: string
  tokenValue: string | null
  spatialReferenceWkid: number
  resetExtent: MapGisWebClientExtent
  collection: DashboardRuntimeGridCollection
  mode: DashboardMapMode
  selectedGridId: string | null
  selectedPoi: DashboardPoiVM | null
  onStateChange?: (state: DashboardRuntimeState, message?: string) => void
  onGridSelected?: (gridId: string) => void
}

export interface MapGisDashboardRuntime {
  create(options: MapGisDashboardRuntimeOptions): Promise<void>
  destroy(): void
  updateGridCollection(collection: DashboardRuntimeGridCollection): Promise<void>
  setMode(mode: DashboardMapMode): Promise<void>
  setSelectedGrid(gridId: string | null): void
  setSelectedPoi(poi: DashboardPoiVM | null): void
  applyMapTool(action: MapToolAction): Promise<void>
  resetView(): Promise<void>
  locateGrid(gridId: string): Promise<boolean>
  capturePng(): Promise<Blob>
}

function finiteExtent(extent: MapGisWebClientExtent): MapGisWebClientExtent {
  const values = [extent.xmin, extent.ymin, extent.xmax, extent.ymax]
  if (values.every(Number.isFinite) && extent.xmin < extent.xmax && extent.ymin < extent.ymax) return extent
  throw new Error('Dashboard MapGIS extent 无效')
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

function toExtent(extent: MapGisWebClientExtent, spatialReference: SpatialReference): Extent {
  return new Extent({ ...finiteExtent(extent), spatialReference })
}

function isValidGridId(value: unknown, validGridIds: Set<string>): value is string {
  return typeof value === 'string' && validGridIds.has(value)
}

export function createMapGisDashboardRuntime(): MapGisDashboardRuntime {
  let state: DashboardRuntimeState = 'idle'
  let map: MapGisMap | null = null
  let view: MapView | null = null
  let spatialReference: SpatialReference | null = null
  let layerAdapter: DashboardLayerAdapter | null = null
  let currentCollection: DashboardRuntimeGridCollection | null = null
  let currentMode: DashboardMapMode = 'risk-level'
  let currentSelectedGridId: string | null = null
  let currentSelectedPoi: DashboardPoiVM | null = null
  let resetExtent: MapGisWebClientExtent | null = null
  let activeOptions: MapGisDashboardRuntimeOptions | null = null
  let pendingLayerUpdate: Promise<void> = Promise.resolve()
  let updateEpoch = 0
  let cameraZoom = 8
  let immediateClickHandler: ((event?: MapViewPointerEvent) => void) | null = null
  let resizeHandler: ((event?: MapViewPointerEvent) => void) | null = null
  let loadedHandler: (() => void) | null = null
  let loadedReject: ((reason?: unknown) => void) | null = null
  let wmtsLayers: WMTSLayer[] = []

  function emitState(next: DashboardRuntimeState, message?: string): void {
    state = next
    activeOptions?.onStateChange?.(next, message)
  }

  function isDestroyed(): boolean {
    return state === 'destroyed'
  }

  function assertReady(): { view: MapView; spatialReference: SpatialReference; collection: DashboardRuntimeGridCollection } {
    if (!view || !spatialReference || !currentCollection || (state !== 'ready' && state !== 'degraded')) {
      throw new Error('Dashboard MapGIS runtime 尚未就绪')
    }
    return { view, spatialReference, collection: currentCollection }
  }

  function validGridIds(): Set<string> {
    return new Set(currentCollection?.features.flatMap((feature) => [feature.id, feature.properties.gridId]) ?? [])
  }

  function registerClickHandlers(currentView: MapView, currentAdapter: DashboardLayerAdapter): void {
    const handleImmediateClick = async (event?: MapViewPointerEvent): Promise<void> => {
      if (!view || view !== currentView || !layerAdapter || layerAdapter !== currentAdapter || state === 'destroyed') return
      const x = event?.x
      const y = event?.y
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      let results: MapViewHitTestResult[]
      try {
        results = await Promise.resolve(currentView.hitTest({ x: x as number, y: y as number }))
      } catch {
        return
      }
      if (!view || view !== currentView || isDestroyed()) return
      const ids = validGridIds()
      for (const result of results) {
        if (result.layer !== currentAdapter.riskLayer) {
          const resultLayerId = typeof result.layer === 'object' && result.layer !== null && 'id' in result.layer
            ? (result.layer as { id?: unknown }).id
            : undefined
          if (resultLayerId !== currentAdapter.riskLayer.id) continue
        }
        const graphic = result.graphic
        const gridId = [graphic?.id, graphic?.attributes?.gridId, graphic?.properties?.gridId]
          .find((candidate) => isValidGridId(candidate, ids))
        if (gridId) {
          activeOptions?.onGridSelected?.(gridId)
          return
        }
      }
    }
    immediateClickHandler = (event) => { void handleImmediateClick(event).catch(() => undefined) }
    currentView.on(ViewEventType.immediateClick, immediateClickHandler)
    resizeHandler = () => undefined
    currentView.on(ViewEventType.resize, resizeHandler)
  }

  function waitForLoaded(currentView: MapView): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      loadedReject = reject
      loadedHandler = () => {
        currentView.off(ViewEventType.loaded, loadedHandler as (event?: MapViewPointerEvent) => void)
        loadedHandler = null
        loadedReject = null
        resolve()
      }
      currentView.on(ViewEventType.loaded, loadedHandler)
    })
  }

  function updatePendingLayer(next: Promise<void>): Promise<void> {
    pendingLayerUpdate = next
    return next
  }

  async function loadWmtsLayers(): Promise<boolean> {
    if (wmtsLayers.length === 0) return true
    const settled = await Promise.all(wmtsLayers.map((layer) => Promise.resolve().then(() => layer.load())))
    return settled.length === wmtsLayers.length
  }

  function createBasemap(options: MapGisDashboardRuntimeOptions, reference: SpatialReference): Basemap {
    wmtsLayers = options.basemap.layers.map((layer) => new WMTSLayer({
      id: layer.id,
      url: layer.url,
      tokenKey: options.tokenKey,
      tokenValue: options.tokenValue ?? undefined,
      visible: true,
    }))
    return new Basemap({
      id: `mosquito-dashboard-${options.basemap.id}-basemap`,
      baseLayers: new Collection(wmtsLayers),
      spatialReference: reference,
    })
  }

  async function create(options: MapGisDashboardRuntimeOptions): Promise<void> {
    if (view || map || layerAdapter) throw new Error('Dashboard MapGIS runtime 已创建')
    activeOptions = options
    currentCollection = options.collection
    currentMode = options.mode
    currentSelectedGridId = options.selectedGridId
    currentSelectedPoi = options.selectedPoi
    resetExtent = finiteExtent(options.resetExtent)
    updateEpoch += 1
    emitState('creating')
    try {
      const runtimeSpatialReference = new SpatialReference({ wkid: options.spatialReferenceWkid })
      spatialReference = runtimeSpatialReference
      map = new MapGisMap({ basemap: createBasemap(options, runtimeSpatialReference) })
      view = new MapView({
        viewId: options.viewId,
        map,
        center: new Point({ coordinates: [113.275, 23.125], spatialReference: runtimeSpatialReference }),
        zoom: cameraZoom,
      })
      const currentView = view
      await waitForLoaded(currentView)
      if (state === 'destroyed' || !view) return
      layerAdapter = createDashboardLayerAdapter(currentCollection, currentMode, { sourceMode: 'inline' })
      map.add(layerAdapter.riskLayer)
      map.add(layerAdapter.selectedGridLayer)
      map.add(layerAdapter.selectedPoiLayer)
      updateDashboardSelectedGrid(layerAdapter, currentCollection, currentSelectedGridId)
      updateDashboardSelectedPoi(layerAdapter, currentSelectedPoi)
      registerClickHandlers(currentView, layerAdapter)
      const initialEpoch = ++updateEpoch
      const initialUpdate = updateDashboardRiskLayer(layerAdapter, currentCollection, currentMode)
        .then(() => { if (initialEpoch !== updateEpoch || isDestroyed()) return })
      updatePendingLayer(initialUpdate)
      await initialUpdate
      if (isDestroyed()) return
      try {
        await loadWmtsLayers()
        if (!isDestroyed()) emitState('ready')
      } catch (error) {
        if (!isDestroyed()) emitState('degraded', error instanceof Error ? error.message : 'WMTS 加载失败')
      }
    } catch (error) {
      if (!isDestroyed()) emitState('error', error instanceof Error ? error.message : 'Dashboard MapGIS runtime 创建失败')
      throw error
    }
  }

  function destroy(): void {
    if (state === 'destroyed' && !view && !map && !layerAdapter) return
    updateEpoch += 1
    loadedReject?.(new Error('Dashboard MapGIS runtime 已销毁'))
    loadedReject = null
    if (view && immediateClickHandler) view.off(ViewEventType.immediateClick, immediateClickHandler)
    if (view && resizeHandler) view.off(ViewEventType.resize, resizeHandler)
    if (view && loadedHandler) view.off(ViewEventType.loaded, loadedHandler as (event?: MapViewPointerEvent) => void)
    immediateClickHandler = null
    resizeHandler = null
    loadedHandler = null
    layerAdapter?.destroy()
    layerAdapter = null
    view?.destroy()
    view = null
    map = null
    spatialReference = null
    wmtsLayers = []
    currentCollection = null
    currentSelectedGridId = null
    currentSelectedPoi = null
    activeOptions = null
    emitState('destroyed')
  }

  function setSelectedGrid(gridId: string | null): void {
    currentSelectedGridId = gridId
    if (layerAdapter && currentCollection) updateDashboardSelectedGrid(layerAdapter, currentCollection, gridId)
  }

  function setSelectedPoi(poi: DashboardPoiVM | null): void {
    currentSelectedPoi = poi
    if (layerAdapter) updateDashboardSelectedPoi(layerAdapter, poi)
  }

  function updateGridCollection(collection: DashboardRuntimeGridCollection): Promise<void> {
    assertReady()
    if (!layerAdapter) throw new Error('Dashboard layer adapter 尚未创建')
    currentCollection = collection
    const epoch = ++updateEpoch
    updateDashboardSelectedGrid(layerAdapter, collection, currentSelectedGridId)
    const currentAdapter = layerAdapter
    const update = updateDashboardRiskLayer(currentAdapter, collection, currentMode)
      .then(() => { if (epoch === updateEpoch && !isDestroyed()) updateDashboardSelectedGrid(currentAdapter, collection, currentSelectedGridId) })
    updatePendingLayer(update)
    return update
  }

  function setMode(mode: DashboardMapMode): Promise<void> {
    const { collection } = assertReady()
    if (!layerAdapter) throw new Error('Dashboard layer adapter 尚未创建')
    currentMode = mode
    const epoch = ++updateEpoch
    const update = updateDashboardRiskLayer(layerAdapter, collection, mode)
      .then(() => { if (epoch !== updateEpoch || state === 'destroyed') return })
    updatePendingLayer(update)
    return update
  }

  async function resetView(): Promise<void> {
    const { view: currentView, spatialReference: reference } = assertReady()
    if (!resetExtent) return
    await currentView.goTo({ target: toExtent(resetExtent, reference) })
  }

  async function locateGrid(gridId: string): Promise<boolean> {
    const { view: currentView, spatialReference: reference, collection } = assertReady()
    const feature = collection.features.find((candidate) => candidate.id === gridId || candidate.properties.gridId === gridId)
    if (!feature) return false
    const extent = collectionExtent({ type: 'FeatureCollection', features: [feature] })
    if (!extent) return false
    const center = new Point({
      coordinates: [(extent.xmin + extent.xmax) / 2, (extent.ymin + extent.ymax) / 2],
      spatialReference: reference,
    })
    const result = await currentView.goTo({ center, zoom: 10 })
    if (result !== false) cameraZoom = 10
    return result !== false
  }

  async function applyMapTool(action: MapToolAction): Promise<void> {
    const { view: currentView } = assertReady()
    if (action === 'reset') return resetView()
    if (action === 'fit') {
      const extent = currentCollection ? collectionExtent(currentCollection) : null
      if (extent && spatialReference) await currentView.goTo({ target: toExtent(extent, spatialReference) })
      return
    }
    cameraZoom = Math.max(1, cameraZoom + (action === 'zoom-in' ? 1 : -1))
    await currentView.goTo({ zoom: cameraZoom })
  }

  async function capturePng(): Promise<Blob> {
    const { view: currentView } = assertReady()
    await pendingLayerUpdate
    if (state === 'destroyed') throw new Error('Dashboard MapGIS runtime 已销毁')
    const result = await currentView.takeScreenshot({ format: PictureFormat.PNG, isDownload: false })
    if (!result.dataUrl || result.dataUrl.trim() === '') throw new Error('MapGIS 截图未返回 dataUrl')
    const response = await fetch(result.dataUrl)
    const blob = await response.blob()
    if (blob.size === 0) throw new Error('MapGIS 截图 PNG Blob 为空')
    return blob
  }

  return {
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
  }
}
