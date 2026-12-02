import {
  Color,
  Feature,
  GeoJSONLayer,
  GraphicsLayer,
  Point,
  Polygon,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SimpleMarkerSymbol,
  SpatialReference,
} from '@mapgis/webclient-common'
import type { DashboardMapMode, DashboardPoiVM } from '@/types/viewModels/dashboard'
import {
  createDashboardRiskRenderer,
  createDashboardRuntimeGridCollection,
  createDashboardSelectedGridFeature,
  createDashboardSelectedPoiFeature,
} from './mapGisDashboardRuntimeModel'
import type {
  DashboardRuntimeGridCollection,
  DashboardRuntimePoiFeature,
} from './mapGisDashboardRuntimeModel'

const DASHBOARD_RISK_LAYER_ID = 'mosquito-dashboard-risk-grids'
const DASHBOARD_SELECTED_GRID_LAYER_ID = 'mosquito-dashboard-selected-grid'
const DASHBOARD_SELECTED_POI_LAYER_ID = 'mosquito-dashboard-selected-poi'

export interface DashboardLayerAdapter {
  riskLayer: GeoJSONLayer
  selectedGridLayer: GraphicsLayer
  selectedPoiLayer: GraphicsLayer
  selectedGridFeatureCount: number
  selectedPoiFeatureCount: number
  destroy(): void
}

export type DashboardGeoJsonSourceMode = 'inline' | 'object-url'

export interface DashboardObjectUrlPort {
  createObjectURL(blob: Blob): string
  revokeObjectURL(url: string): void
}

export interface DashboardLayerAdapterOptions {
  sourceMode: DashboardGeoJsonSourceMode
  objectUrlPort?: DashboardObjectUrlPort
}

interface DashboardLayerAdapterState {
  epoch: number
  queue: Promise<void>
  destroyed: boolean
  sourceMode: DashboardGeoJsonSourceMode
}

const states = new WeakMap<DashboardLayerAdapter, DashboardLayerAdapterState>()

function createSelectedGridSymbol(): SimpleFillSymbol {
  return new SimpleFillSymbol({
    color: new Color(255, 235, 59, 0.72),
    outline: new SimpleLineSymbol({ color: new Color(15, 23, 42, 1), width: 3.5 }),
  })
}

function createSelectedPoiSymbol(): SimpleMarkerSymbol {
  return new SimpleMarkerSymbol({
    color: new Color(239, 106, 98, 1),
    size: 12,
    outline: new SimpleLineSymbol({ color: new Color(255, 255, 255, 1), width: 2 }),
  })
}

function polygonCoordinates(feature: ReturnType<typeof createDashboardSelectedGridFeature>): number[][][] | null {
  if (!feature) return null
  if (feature.geometry.type === 'Polygon') return feature.geometry.coordinates
  return feature.geometry.coordinates[0] ?? null
}

function createMapGisGridFeature(feature: ReturnType<typeof createDashboardSelectedGridFeature>): Feature | null {
  const coordinates = polygonCoordinates(feature)
  if (!feature || !coordinates) return null
  return new Feature({
    id: feature.id,
    geometry: new Polygon({ coordinates, spatialReference: new SpatialReference({ wkid: 4326 }) }),
    attributes: { ...feature.properties },
    symbol: createSelectedGridSymbol(),
  })
}

function createMapGisPoiFeature(feature: DashboardRuntimePoiFeature | null): Feature | null {
  if (!feature) return null
  return new Feature({
    id: feature.id,
    geometry: new Point({ coordinates: feature.geometry.coordinates, spatialReference: new SpatialReference({ wkid: 4326 }) }),
    attributes: feature.properties,
    symbol: createSelectedPoiSymbol(),
  })
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object'
    && value !== null
    && 'then' in value
    && typeof value.then === 'function'
}

async function settleRiskLayerUpdate(layer: GeoJSONLayer, isCurrent: () => boolean): Promise<void> {
  await layer.load()
  if (!isCurrent()) return
  const refreshResult = layer.refresh()
  if (isPromiseLike(refreshResult)) await refreshResult
}

function assertSourceMode(options: DashboardLayerAdapterOptions): void {
  if (options.sourceMode === 'object-url') {
    throw new Error('Dashboard MapGIS adapter requires the Task 0-proven inline GeoJSON source')
  }
}

export function createDashboardLayerAdapter(
  collection: DashboardRuntimeGridCollection,
  mode: DashboardMapMode,
  options: DashboardLayerAdapterOptions,
): DashboardLayerAdapter {
  assertSourceMode(options)
  const adapter: DashboardLayerAdapter = {
    riskLayer: new GeoJSONLayer({
      id: DASHBOARD_RISK_LAYER_ID,
      url: collection,
      renderer: createDashboardRiskRenderer(mode, collection),
      visible: true,
    }),
    selectedGridLayer: new GraphicsLayer({ id: DASHBOARD_SELECTED_GRID_LAYER_ID, visible: true }),
    selectedPoiLayer: new GraphicsLayer({ id: DASHBOARD_SELECTED_POI_LAYER_ID, visible: true }),
    selectedGridFeatureCount: 0,
    selectedPoiFeatureCount: 0,
    destroy() {
      const state = states.get(adapter)
      if (!state || state.destroyed) return
      state.destroyed = true
      state.epoch += 1
      adapter.selectedGridLayer.removeAll()
      adapter.selectedPoiLayer.removeAll()
      adapter.selectedGridFeatureCount = 0
      adapter.selectedPoiFeatureCount = 0
    },
  }
  states.set(adapter, { epoch: 0, queue: Promise.resolve(), destroyed: false, sourceMode: options.sourceMode })
  return adapter
}

export function updateDashboardRiskLayer(
  adapter: DashboardLayerAdapter,
  collection: DashboardRuntimeGridCollection,
  mode: DashboardMapMode,
): Promise<void> {
  const state = states.get(adapter)
  if (!state) return Promise.reject(new Error('Unknown Dashboard layer adapter'))
  if (state.sourceMode !== 'inline') return Promise.reject(new Error('Unproven Dashboard GeoJSON source mode'))
  const epoch = ++state.epoch
  const operation = state.queue.then(async () => {
    if (state.destroyed) return
    const previousUrl = adapter.riskLayer.url
    const previousRenderer = adapter.riskLayer.renderer
    adapter.riskLayer.url = collection
    adapter.riskLayer.renderer = createDashboardRiskRenderer(mode, collection)
    adapter.riskLayer.loaded = false
    adapter.riskLayer.loadStatus = 'not-loaded'
    try {
      await settleRiskLayerUpdate(adapter.riskLayer, () => !state.destroyed && epoch === state.epoch)
      if (state.destroyed || epoch !== state.epoch) return
    } catch (error) {
      if (!state.destroyed && epoch === state.epoch) {
        adapter.riskLayer.url = previousUrl
        adapter.riskLayer.renderer = previousRenderer
      }
      throw error
    }
  })
  state.queue = operation.catch(() => undefined)
  return operation
}

export function updateDashboardSelectedGrid(
  adapter: DashboardLayerAdapter,
  collection: DashboardRuntimeGridCollection,
  gridId: string | null,
): void {
  if (!states.has(adapter) || states.get(adapter)?.destroyed) return
  adapter.selectedGridLayer.removeAll()
  const feature = createMapGisGridFeature(createDashboardSelectedGridFeature(collection, gridId))
  if (feature) adapter.selectedGridLayer.add(feature)
  adapter.selectedGridFeatureCount = feature ? 1 : 0
}

export function updateDashboardSelectedPoi(
  adapter: DashboardLayerAdapter,
  poi: DashboardPoiVM | null,
): void {
  if (!states.has(adapter) || states.get(adapter)?.destroyed) return
  adapter.selectedPoiLayer.removeAll()
  const feature = createMapGisPoiFeature(createDashboardSelectedPoiFeature(poi))
  if (feature) adapter.selectedPoiLayer.add(feature)
  adapter.selectedPoiFeatureCount = feature ? 1 : 0
}

export function dashboardCollectionToGeoJson(
  map: Parameters<typeof createDashboardRuntimeGridCollection>[0],
): DashboardRuntimeGridCollection {
  return createDashboardRuntimeGridCollection(map)
}
