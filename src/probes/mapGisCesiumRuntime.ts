import type { MapGisRuntimeGridCollection, MapGisRuntimeGridFeature } from '@/map/mapGisRiskRuntimeModel'

type Constructor<T> = new (options?: Record<string, unknown>) => T

export interface MapGisCesiumMapLike {
  add(layer: unknown): unknown
}

export interface MapGisCesiumViewLike {
  on(eventType: string, handler: (event: MapGisCesiumClickEvent) => void): unknown
  off(eventType: string, handler: (event: MapGisCesiumClickEvent) => void): unknown
  hitTest(screenPoint: { x: number; y: number }): Promise<unknown[]> | unknown[]
  goTo?(target: unknown, options?: unknown): Promise<unknown> | unknown
  destroy(): void
}

export interface MapGisCesiumFeatureLike {
  id: string
  attributes: Record<string, unknown>
  geometry: unknown
  symbol: unknown
}

export interface MapGisCesiumGraphicsLayerLike {
  graphics: MapGisCesiumFeatureLike[]
  add(feature: MapGisCesiumFeatureLike): unknown
  addMany?(features: MapGisCesiumFeatureLike[]): unknown
  removeAll(): unknown
}

export interface MapGisCesiumProbeSdk {
  Map: Constructor<MapGisCesiumMapLike>
  SceneView: Constructor<MapGisCesiumViewLike>
  Feature: Constructor<MapGisCesiumFeatureLike>
  GraphicsLayer: Constructor<MapGisCesiumGraphicsLayerLike>
  Point: Constructor<unknown>
  Polygon: Constructor<unknown>
  MultiPolygon?: Constructor<unknown>
  SpatialReference: Constructor<unknown>
  Color: new (red: number, green: number, blue: number, alpha?: number) => unknown
  ColorMaterial: Constructor<unknown>
  ExtrudeSymbol3DLayer: Constructor<unknown>
  PolygonSymbol3D: Constructor<unknown>
  ViewEventType: { loaded: string; immediateClick: string }
}

export interface MapGisCesiumClickEvent {
  x: number
  y: number
}

export interface MapGisCesiumProbeRuntimeOptions {
  sdk: MapGisCesiumProbeSdk
  viewId: string
  gridCollection: MapGisRuntimeGridCollection
  mapOptions?: Record<string, unknown>
  viewOptions?: Record<string, unknown>
  mountWhenLoaded?: boolean
  onGridSelect?: (gridId: string) => void
}

export interface MapGisCesiumProbeRuntime {
  map: MapGisCesiumMapLike
  view: MapGisCesiumViewLike
  gridLayer: MapGisCesiumGraphicsLayerLike
  ready: Promise<void>
  update(gridCollection: MapGisRuntimeGridCollection): void
  destroy(): void
}

const PROBE_SPATIAL_REFERENCE_WKID = 4326
const PROBE_GRID_LAYER_ID = 'mapgis-cesium-probe-risk-grids'

function createGeometry(
  grid: MapGisRuntimeGridFeature,
  sdk: MapGisCesiumProbeSdk,
) {
  const spatialReference = new sdk.SpatialReference({ wkid: PROBE_SPATIAL_REFERENCE_WKID })
  if (grid.geometry.type === 'Polygon') {
    return new sdk.Polygon({
      coordinates: grid.geometry.coordinates,
      spatialReference,
    })
  }

  if (!sdk.MultiPolygon) {
    throw new Error('MapGIS Cesium 探针需要 MultiPolygon 正式构造器')
  }

  return new sdk.MultiPolygon({
    coordinates: grid.geometry.coordinates,
    spatialReference,
  })
}

export function createRiskExtrudedFeature(
  grid: MapGisRuntimeGridFeature,
  sdk: MapGisCesiumProbeSdk,
): MapGisCesiumFeatureLike {
  const geometry = createGeometry(grid, sdk)
  const color = new sdk.Color(26, 132, 116, 0.58)
  const material = new sdk.ColorMaterial({ color })
  const extrudeLayer = new sdk.ExtrudeSymbol3DLayer({
    material,
    size: grid.properties.extrusionHeight,
  })
  const symbol = new sdk.PolygonSymbol3D({ symbolLayers: [extrudeLayer] })

  return new sdk.Feature({
    id: grid.id,
    attributes: { ...grid.properties },
    geometry,
    symbol,
  })
}

function readGridId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function readHitGraphicId(hit: unknown): string | null {
  if (!hit || typeof hit !== 'object') return null
  const graphic = (hit as { graphic?: { id?: unknown; attributes?: Record<string, unknown> } }).graphic
  if (!graphic) return null
  return readGridId(graphic.id) ?? readGridId(graphic.attributes?.gridId)
}

function replaceGraphics(
  layer: MapGisCesiumGraphicsLayerLike,
  features: MapGisCesiumFeatureLike[],
) {
  layer.removeAll()
  if (layer.addMany) {
    layer.addMany(features)
    return
  }
  features.forEach((feature) => layer.add(feature))
}

export function createMapGisCesiumProbeRuntime(
  options: MapGisCesiumProbeRuntimeOptions,
): MapGisCesiumProbeRuntime {
  const spatialReference = new options.sdk.SpatialReference({ wkid: PROBE_SPATIAL_REFERENCE_WKID })
  const map = new options.sdk.Map(options.mapOptions)
  const view = new options.sdk.SceneView({
    ...options.viewOptions,
    viewId: options.viewId,
    map,
    center: new options.sdk.Point({
      coordinates: [113.275, 23.125],
      spatialReference,
    }),
    zoom: 9,
  })
  const gridLayer = new options.sdk.GraphicsLayer({ id: PROBE_GRID_LAYER_ID })

  let currentCollection = options.gridCollection
  let destroyed = false
  let mounted = false
  let resolveReady: (() => void) | null = null
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve
  })

  const mount = () => {
    if (destroyed || mounted) return
    mounted = true
    map.add(gridLayer)
    replaceGraphics(
      gridLayer,
      currentCollection.features.map((grid) => createRiskExtrudedFeature(grid, options.sdk)),
    )
    resolveReady?.()
    resolveReady = null
  }

  const update = (gridCollection: MapGisRuntimeGridCollection) => {
    currentCollection = gridCollection
    if (mounted) {
      const features = gridCollection.features.map((grid) => createRiskExtrudedFeature(grid, options.sdk))
      replaceGraphics(gridLayer, features)
    }
  }

  const clickHandler = async (event: MapGisCesiumClickEvent) => {
    if (destroyed || !mounted || !options.onGridSelect) return
    const rawHits = await Promise.resolve(view.hitTest({ x: event.x, y: event.y }))
    if (destroyed) return
    const hit = rawHits.find((item) => (
      item && typeof item === 'object'
      && (item as { layer?: unknown }).layer === gridLayer
      && readHitGraphicId(item) !== null
    ))
    if (!hit) return
    const gridId = readHitGraphicId(hit)
    if (!gridId || !currentCollection.features.some((feature) => feature.id === gridId)) return
    options.onGridSelect(gridId)
  }

  const loadedHandler = () => mount()
  if (options.mountWhenLoaded) {
    view.on(options.sdk.ViewEventType.loaded, loadedHandler)
    if ((view as MapGisCesiumViewLike & { loaded?: boolean }).loaded === true) mount()
  } else {
    mount()
  }
  view.on(options.sdk.ViewEventType.immediateClick, clickHandler)

  return {
    map,
    view,
    gridLayer,
    ready,
    update,
    destroy() {
      if (destroyed) return
      destroyed = true
      if (options.mountWhenLoaded) view.off(options.sdk.ViewEventType.loaded, loadedHandler)
      view.off(options.sdk.ViewEventType.immediateClick, clickHandler)
      if (mounted) gridLayer.removeAll()
      resolveReady?.()
      resolveReady = null
      view.destroy()
    },
  }
}
