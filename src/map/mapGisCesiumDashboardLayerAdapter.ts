import { formalHotspotPresentation, riskLevelPresentation } from '@/config/mapPresentation'
import type { DashboardMapMode, DashboardPoiTypeVM } from '@/types/viewModels/dashboard'
import type {
  DashboardRuntimeGridCollection,
  DashboardRuntimeGridFeature,
  DashboardRuntimePoiFeature,
} from './mapGisDashboardRuntimeModel'

type CesiumConstructor<T> = new (options?: Record<string, unknown>) => T

export interface MapGisCesiumDashboardFeatureLike {
  id: string
  attributes: Record<string, unknown>
  geometry: unknown
  symbol?: unknown
}

export interface MapGisCesiumDashboardGraphicsLayerLike {
  id?: string
  visible?: boolean
  graphics: unknown[]
  add(graphic: unknown): unknown
  addMany?(graphics: unknown[]): unknown
  removeAll(): unknown
}

export interface MapGisCesiumDashboardSdk {
  Feature: CesiumConstructor<MapGisCesiumDashboardFeatureLike>
  GraphicsLayer: CesiumConstructor<MapGisCesiumDashboardGraphicsLayerLike>
  Point: CesiumConstructor<unknown>
  Polygon: CesiumConstructor<unknown>
  MultiPolygon: CesiumConstructor<unknown>
  SpatialReference: CesiumConstructor<unknown>
  Color: new (red: number, green: number, blue: number, alpha?: number) => unknown
  ColorMaterial: CesiumConstructor<unknown>
  PolygonSymbol3D: CesiumConstructor<unknown>
  SimpleMarkerSymbol: CesiumConstructor<unknown>
  SimpleLineSymbol: CesiumConstructor<unknown>
}

export interface MapGisCesiumDashboardLayerAdapter {
  riskLayer: MapGisCesiumDashboardGraphicsLayerLike
  selectedGridLayer: MapGisCesiumDashboardGraphicsLayerLike
  selectedPoiLayer: MapGisCesiumDashboardGraphicsLayerLike
  selectedGridFeatureCount: number
  selectedPoiFeatureCount: number
  updateRisk(collection: DashboardRuntimeGridCollection): void
  updateSelectedGrid(feature: DashboardRuntimeGridFeature | null): void
  updateSelectedPoi(feature: DashboardRuntimePoiFeature | null): void
  setMode(mode: DashboardMapMode): void
  destroy(): void
}

interface RgbColor {
  red: number
  green: number
  blue: number
}

const RISK_LAYER_ID = 'mospulse-dashboard-risk-grids'
const SELECTED_GRID_LAYER_ID = 'mospulse-dashboard-selected-grid'
const SELECTED_POI_LAYER_ID = 'mospulse-dashboard-selected-poi'
const SPATIAL_REFERENCE_WKID = 4326
const SELECTED_GRID_COLOR = '#00FF55'
const SELECTED_GRID_ALPHA = 0.92
const SELECTED_GRID_OUTLINE_COLOR = '#0f172a'
const SELECTED_GRID_OUTLINE_SIZE = 3.5
const SELECTED_POI_COLOR = '#ef6a62'

function parseHexColor(hex: string): RgbColor {
  const value = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(value)) {
    return { red: 223, green: 231, blue: 228 }
  }
  return {
    red: Number.parseInt(value.slice(0, 2), 16),
    green: Number.parseInt(value.slice(2, 4), 16),
    blue: Number.parseInt(value.slice(4, 6), 16),
  }
}

function createColor(sdk: MapGisCesiumDashboardSdk, hex: string, alpha = 0.84) {
  const { red, green, blue } = parseHexColor(hex)
  return new sdk.Color(red, green, blue, alpha)
}

function createSpatialReference(sdk: MapGisCesiumDashboardSdk) {
  return new sdk.SpatialReference({ wkid: SPATIAL_REFERENCE_WKID })
}

function createGeometry(
  feature: DashboardRuntimeGridFeature,
  sdk: MapGisCesiumDashboardSdk,
) {
  const spatialReference = createSpatialReference(sdk)
  if (feature.geometry.type === 'Polygon') {
    return new sdk.Polygon({
      coordinates: feature.geometry.coordinates,
      spatialReference,
    })
  }

  return new sdk.MultiPolygon({
    coordinates: feature.geometry.coordinates,
    spatialReference,
  })
}

function colorForGrid(feature: DashboardRuntimeGridFeature, mode: DashboardMapMode) {
  if (mode === 'hotspot') {
    const hotspotClass = feature.properties.gistarClass
    if (hotspotClass === 'hotspot_99' || hotspotClass === 'hotspot_95') {
      return formalHotspotPresentation[hotspotClass].color
    }
    return '#dfe7e4'
  }

  return riskLevelPresentation[feature.properties.riskLevel].color
}

function replaceGraphics(
  layer: MapGisCesiumDashboardGraphicsLayerLike,
  graphics: unknown[],
) {
  layer.removeAll()
  if (layer.addMany) {
    layer.addMany(graphics)
    return
  }
  graphics.forEach((graphic) => layer.add(graphic))
}

function createGridGraphic(
  feature: DashboardRuntimeGridFeature,
  sdk: MapGisCesiumDashboardSdk,
  mode: DashboardMapMode,
  selected = false,
): MapGisCesiumDashboardFeatureLike {
  const color = createColor(
    sdk,
    selected ? SELECTED_GRID_COLOR : colorForGrid(feature, mode),
    selected ? SELECTED_GRID_ALPHA : 0.84,
  )
  const material = new sdk.ColorMaterial({ color })
  const flatFillLayer = {
    type: 'fill' as const,
    material,
    ...(selected
      ? {
          outline: {
            color: createColor(sdk, SELECTED_GRID_OUTLINE_COLOR, 1),
            size: SELECTED_GRID_OUTLINE_SIZE,
          },
        }
      : {}),
  }
  const symbol = new sdk.PolygonSymbol3D({ symbolLayers: [flatFillLayer] })

  return new sdk.Feature({
    id: selected ? `${SELECTED_GRID_LAYER_ID}:${feature.id}` : feature.id,
    attributes: { ...feature.properties, gridId: feature.id },
    geometry: createGeometry(feature, sdk),
    symbol,
  })
}

function createPoiGraphic(
  feature: DashboardRuntimePoiFeature,
  sdk: MapGisCesiumDashboardSdk,
): MapGisCesiumDashboardFeatureLike {
  const point = new sdk.Point({
    coordinates: feature.geometry.coordinates,
    spatialReference: createSpatialReference(sdk),
  })
  const outline = new sdk.SimpleLineSymbol({
    color: createColor(sdk, '#ffffff', 1),
    width: 2,
  })
  const symbol = new sdk.SimpleMarkerSymbol({
    color: createColor(sdk, SELECTED_POI_COLOR, 1),
    size: 14,
    outline,
  })

  return new sdk.Feature({
    id: feature.id,
    attributes: {
      ...feature.properties,
      poiType: feature.properties.poiType as DashboardPoiTypeVM,
    },
    geometry: point,
    symbol,
  })
}

function createGraphicsLayer(
  sdk: MapGisCesiumDashboardSdk,
  id: string,
) {
  const layer = new sdk.GraphicsLayer({ id })
  layer.visible = true
  return layer
}

export function createMapGisCesiumDashboardLayerAdapter(options: {
  sdk: MapGisCesiumDashboardSdk
  collection: DashboardRuntimeGridCollection
  mode: DashboardMapMode
}): MapGisCesiumDashboardLayerAdapter {
  const { sdk } = options
  const riskLayer = createGraphicsLayer(sdk, RISK_LAYER_ID)
  const selectedGridLayer = createGraphicsLayer(sdk, SELECTED_GRID_LAYER_ID)
  const selectedPoiLayer = createGraphicsLayer(sdk, SELECTED_POI_LAYER_ID)

  let currentCollection = options.collection
  let currentMode = options.mode
  let currentSelectedGrid: DashboardRuntimeGridFeature | null = null
  let currentSelectedPoi: DashboardRuntimePoiFeature | null = null
  let destroyed = false

  const updateRisk = (collection: DashboardRuntimeGridCollection) => {
    if (destroyed) return
    currentCollection = collection
    replaceGraphics(
      riskLayer,
      collection.features.map((feature) => createGridGraphic(feature, sdk, currentMode)),
    )
  }

  const updateSelectedGrid = (feature: DashboardRuntimeGridFeature | null) => {
    if (destroyed) return
    currentSelectedGrid = feature
    replaceGraphics(
      selectedGridLayer,
      feature ? [createGridGraphic(feature, sdk, currentMode, true)] : [],
    )
  }

  const updateSelectedPoi = (feature: DashboardRuntimePoiFeature | null) => {
    if (destroyed) return
    currentSelectedPoi = feature
    replaceGraphics(selectedPoiLayer, feature ? [createPoiGraphic(feature, sdk)] : [])
  }

  updateRisk(options.collection)

  return {
    riskLayer,
    selectedGridLayer,
    selectedPoiLayer,
    get selectedGridFeatureCount() {
      return currentSelectedGrid ? 1 : 0
    },
    get selectedPoiFeatureCount() {
      return currentSelectedPoi ? 1 : 0
    },
    updateRisk,
    updateSelectedGrid,
    updateSelectedPoi,
    setMode(mode) {
      if (destroyed) return
      currentMode = mode
      updateRisk(currentCollection)
      updateSelectedGrid(currentSelectedGrid)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      riskLayer.removeAll()
      selectedGridLayer.removeAll()
      selectedPoiLayer.removeAll()
    },
  }
}
