import {
  Color,
  Extent,
  Feature,
  Font,
  GeometryEngine,
  GeoJSONLayer,
  GraphicsLayer,
  Point,
  Polygon,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SimpleMarkerSymbol,
  SimpleRenderer,
  SpatialReference,
  TextSymbol,
  UniqueValueRenderer,
} from '@mapgis/webclient-common'
import { formalHotspotPresentation, riskLevelPresentation, scenePoiPresentation } from '@/config/mapPresentation'
import type { MapGisRuntimeGridCollection, ScenePoiPointCollection } from '@/map/mapGisRiskRuntimeModel'
import type { RiskLevelVM } from '@/types/viewModels/map'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

const DISTRICT_LAYER_PREFIX = 'mosquito-risk-district-boundaries'
const DISTRICT_LABEL_LAYER_PREFIX = 'mosquito-risk-district-labels'
const RISK_GRID_LAYER_PREFIX = 'mosquito-risk-grids'
const HOTSPOT_LAYER_PREFIX = 'mosquito-risk-hotspots'
const POI_LAYER_PREFIX = 'mosquito-risk-pois'
const SELECTED_RISK_GRID_LAYER_ID = 'mosquito-selected-risk-grid'
let riskGridLayerSequence = 0
let auxiliaryLayerSequence = 0
const RISK_LEVELS: RiskLevelVM[] = [1, 2, 3, 4]
const FORMAL_HOTSPOT_CLASSES = ['hotspot_95', 'hotspot_99'] as const
const FORMAL_POI_TYPES = ['school', 'hospital', 'market'] as const
const GEOJSON_NOT_LOADED_STATUS = 'not-loaded'
const DEFAULT_LAYER_EXTENT = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.9,
}

interface GeoJsonReloadState {
  generation: number
  collection: { features: readonly unknown[] }
  keepFiniteExtentWhenEmpty: boolean
  loading: boolean
}

const geoJsonReloadStates = new WeakMap<GeoJSONLayer, GeoJsonReloadState>()

function nextAuxiliaryLayerSequence(): number {
  auxiliaryLayerSequence += 1
  return auxiliaryLayerSequence
}

export interface DistrictLayerAdapter {
  layers: [GeoJSONLayer, GeoJSONLayer]
  labelLayer: GraphicsLayer
}

export interface RiskGridLayerAdapter {
  layer: GeoJSONLayer
}

export interface HotspotLayerAdapter {
  layer: GeoJSONLayer
}

export interface PoiLayerAdapter {
  layer: GeoJSONLayer
}

export interface SelectedRiskGridLayerAdapter {
  layer: GraphicsLayer
  hasFeature: boolean
}

function partitionDistrictPolygons(
  boundaries: SceneDistrictBoundaryCollectionVM,
): [SceneDistrictBoundaryCollectionVM, SceneDistrictBoundaryCollectionVM] {
  const polygonFeatures = boundaries.features.filter(feature => feature.geometry.type === 'Polygon')
  const multipartFeatures = boundaries.features.flatMap((feature) => {
    if (feature.geometry.type === 'Polygon') return []

    return feature.geometry.coordinates.map(coordinates => ({
      ...feature,
      geometry: { type: 'Polygon' as const, coordinates },
    }))
  })

  const polygons = polygonFeatures.length === boundaries.features.length
    ? boundaries
    : { type: 'FeatureCollection' as const, features: polygonFeatures }

  return [polygons, { type: 'FeatureCollection', features: multipartFeatures }]
}

function createDistrictRenderer(): SimpleRenderer {
  return new SimpleRenderer({
    symbol: new SimpleFillSymbol({
      color: new Color(31, 125, 113, 0),
      outline: new SimpleLineSymbol({
        color: new Color(0,60,50,1),
        width: 2,
      }),
    }),
  })
}

function colorFromHex(hex: string, alpha: number): Color {
  const normalized = hex.replace(/^#/, '')
  return new Color(
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
    alpha,
  )
}

function createRiskGridRenderer(): UniqueValueRenderer {
  const outline = new SimpleLineSymbol({
    color: new Color(255, 255, 255, 0.9),
    width: 1,
  })

  return new UniqueValueRenderer({
    field: 'riskLevel',
    defaultSymbol: new SimpleFillSymbol({
      color: colorFromHex('#d7e0dd', 0.55),
      outline,
    }),
    uniqueValueInfos: RISK_LEVELS.map((level) => ({
      value: level,
      label: riskLevelPresentation[level].label,
      symbol: new SimpleFillSymbol({
        color: colorFromHex(riskLevelPresentation[level].color, 0.76),
        outline,
      }),
    })),
  })
}

function createHotspotRenderer(): UniqueValueRenderer {
  const defaultSymbol = new SimpleFillSymbol({
    color: new Color(255, 255, 255, 0),
    outline: new SimpleLineSymbol({
      color: new Color(255, 255, 255, 0),
      width: 0,
    }),
  })

  return new UniqueValueRenderer({
    field: 'gistarClass',
    defaultSymbol,
    uniqueValueInfos: FORMAL_HOTSPOT_CLASSES.map((hotspotClass) => {
      const presentation = formalHotspotPresentation[hotspotClass]
      return {
        value: hotspotClass,
        label: presentation.label,
        symbol: new SimpleFillSymbol({
          color: colorFromHex(presentation.color, 0.08),
          outline: new SimpleLineSymbol({
            color: colorFromHex(presentation.color, 1),
            width: hotspotClass === 'hotspot_99' ? 3.1 : 2.2,
          }),
        }),
      }
    }),
  })
}

function createPoiRenderer(): UniqueValueRenderer {
  const defaultSymbol = new SimpleMarkerSymbol({
    color: new Color(255, 255, 255, 0),
    size: 1,
    outline: new SimpleLineSymbol({
      color: new Color(255, 255, 255, 0),
      width: 0,
    }),
  })

  return new UniqueValueRenderer({
    field: 'poiType',
    defaultSymbol,
    uniqueValueInfos: FORMAL_POI_TYPES.map((poiType) => ({
      value: poiType,
      label: scenePoiPresentation[poiType].label,
      symbol: new SimpleMarkerSymbol({
        color: colorFromHex(scenePoiPresentation[poiType].color, 0.9),
        size: 8,
        outline: new SimpleLineSymbol({
          color: new Color(255, 255, 255, 0.95),
          width: 1,
        }),
      }),
    })),
  })
}

function applyGeoJsonCollection(
  layer: GeoJSONLayer,
  collection: { features: readonly unknown[] },
  keepFiniteExtentWhenEmpty: boolean,
): void {
  layer.url = collection
  layer.loaded = false
  layer.loadStatus = GEOJSON_NOT_LOADED_STATUS
  layer.extent = keepFiniteExtentWhenEmpty
    ? getInitialLayerExtent(collection) ?? null
    : null
}

async function drainGeoJsonLayerLoad(
  layer: GeoJSONLayer,
  state: GeoJsonReloadState,
): Promise<void> {
  state.loading = true
  try {
    while (true) {
      const generation = state.generation
      applyGeoJsonCollection(layer, state.collection, state.keepFiniteExtentWhenEmpty)
      await layer.load()

      if (state.generation !== generation) continue
      layer.refresh()
      return
    }
  } finally {
    state.loading = false
  }
}

function reloadGeoJsonLayer<T extends { features: readonly unknown[] }>(
  layer: GeoJSONLayer,
  collection: T,
  keepFiniteExtentWhenEmpty = false,
): void {
  const state = geoJsonReloadStates.get(layer) ?? {
    generation: 0,
    collection,
    keepFiniteExtentWhenEmpty,
    loading: false,
  }
  state.generation += 1
  state.collection = collection
  state.keepFiniteExtentWhenEmpty = keepFiniteExtentWhenEmpty
  geoJsonReloadStates.set(layer, state)
  applyGeoJsonCollection(layer, collection, keepFiniteExtentWhenEmpty)

  // 同一图层的 load 进行中时只保留最新集合；当前 load 结束后再串行读取最新数据，
  // 避免 SDK 复用 pending Promise 时把空集合作为最终可见内容。
  if (!state.loading) void drainGeoJsonLayerLoad(layer, state)
}

function getInitialLayerExtent(collection: { features: readonly unknown[] }): Extent | undefined {
  if (collection.features.length > 0) return undefined

  return new Extent({
    ...DEFAULT_LAYER_EXTENT,
    spatialReference: new SpatialReference({ wkid: 4326 }),
  })
}

function createSelectedRiskGridSymbol(): SimpleFillSymbol {
  return new SimpleFillSymbol({
    color: new Color(255, 235, 59, 0.8),
    outline: new SimpleLineSymbol({
      color: new Color(15, 23, 42, 1),
      width: 3.5,
    }),
  })
}

function ringArea(ring: readonly [number, number][]): number {
  if (ring.length < 3) return 0

  return Math.abs(ring.reduce((area, point, index) => {
    const nextPoint = ring[(index + 1) % ring.length]
    if (!nextPoint) return area
    return area + point[0] * nextPoint[1] - nextPoint[0] * point[1]
  }, 0) / 2)
}

function largestPolygonCoordinates(
  feature: SceneDistrictBoundaryCollectionVM['features'][number],
): number[][][] | null {
  if (feature.geometry.type === 'Polygon') {
    return feature.geometry.coordinates
  }

  let largest: number[][][] | null = null
  let largestArea = -1
  for (const coordinates of feature.geometry.coordinates) {
    const area = ringArea(coordinates[0] ?? [])
    if (area > largestArea) {
      largest = coordinates
      largestArea = area
    }
  }
  return largest
}

function createDistrictLabel(feature: SceneDistrictBoundaryCollectionVM['features'][number]): Feature | null {
  const coordinates = largestPolygonCoordinates(feature)
  if (!coordinates || !coordinates[0] || coordinates[0].length < 3) return null

  const polygon = new Polygon({
    coordinates,
    spatialReference: new SpatialReference({ wkid: 4326 }),
  })
  const labelPoint: Point | null = GeometryEngine.getLabelPoint(polygon)
  if (!labelPoint) return null

  return new Feature({
    id: `${feature.properties.districtId}-label`,
    geometry: labelPoint,
    attributes: {
      districtId: feature.properties.districtId,
      districtName: feature.properties.districtName,
    },
    symbol: new TextSymbol({
      text: feature.properties.districtName,
      color: new Color(15, 61, 57, 1),
      font: new Font({ size: 14, weight: 'bold' }),
      haloColor: new Color(255, 255, 255, 1),
      haloSize: 2,
    }),
  })
}

function updateDistrictLabelLayer(
  labelLayer: GraphicsLayer,
  boundaries: SceneDistrictBoundaryCollectionVM,
): void {
  const labels = boundaries.features.flatMap((feature) => {
    const label = createDistrictLabel(feature)
    return label ? [label] : []
  })
  labelLayer.removeAll()
  labelLayer.addMany(labels)
}

function findSelectedRiskGridFeature(
  gridCollection: MapGisRuntimeGridCollection,
  selectedGridId: string | null,
): MapGisRuntimeGridCollection['features'][number] | undefined {
  return selectedGridId === null
    ? undefined
    : gridCollection.features.find((feature) => (
      feature.id === selectedGridId || feature.properties.gridId === selectedGridId
    ))
}

function createSelectedRiskGridFeature(
  selectedFeature: MapGisRuntimeGridCollection['features'][number] | undefined,
): Feature | null {
  if (!selectedFeature || selectedFeature.geometry.type !== 'Polygon') return null

  const gridId = selectedFeature.properties.gridId
  return new Feature({
    id: gridId,
    geometry: new Polygon({
      coordinates: selectedFeature.geometry.coordinates,
      spatialReference: new SpatialReference({ wkid: 4326 }),
    }),
    attributes: {
      ...selectedFeature.properties,
      gridId,
    },
    symbol: createSelectedRiskGridSymbol(),
  })
}

function replaceSelectedRiskGridFeature(
  selectedRiskGridLayer: SelectedRiskGridLayerAdapter,
  gridCollection: MapGisRuntimeGridCollection,
  selectedGridId: string | null,
): void {
  selectedRiskGridLayer.layer.removeAll()
  const selectedFeature = createSelectedRiskGridFeature(
    findSelectedRiskGridFeature(gridCollection, selectedGridId),
  )
  selectedRiskGridLayer.hasFeature = selectedFeature !== null
  if (selectedFeature) {
    selectedRiskGridLayer.layer.add(selectedFeature)
  }
}

/**
 * 区县边界 Adapter 只把现有 GeoJSON VM 映射为 MapGIS 图层，不裁剪、不投影、
 * 不重新计算几何，也不读取任何 Risk 或 Route Context 状态。
 */
export function createDistrictLayer(
  boundaries: SceneDistrictBoundaryCollectionVM,
  visible: boolean,
): DistrictLayerAdapter {
  const [polygons, multipartPolygons] = partitionDistrictPolygons(boundaries)
  const sequence = nextAuxiliaryLayerSequence()
  const labelLayer = new GraphicsLayer({
    id: `${DISTRICT_LABEL_LAYER_PREFIX}-${sequence}`,
    visible,
  })
  updateDistrictLabelLayer(labelLayer, boundaries)
  return {
    layers: [
      new GeoJSONLayer({
        id: `${DISTRICT_LAYER_PREFIX}-polygons-${sequence}`,
        url: polygons,
        renderer: createDistrictRenderer(),
        visible,
        extent: getInitialLayerExtent(polygons),
      }),
      new GeoJSONLayer({
        id: `${DISTRICT_LAYER_PREFIX}-multipart-polygons-${sequence}`,
        url: multipartPolygons,
        renderer: createDistrictRenderer(),
        visible,
        extent: getInitialLayerExtent(multipartPolygons),
      }),
    ],
    labelLayer,
  }
}

export function updateDistrictLayer(
  districtLayer: DistrictLayerAdapter,
  boundaries: SceneDistrictBoundaryCollectionVM,
): DistrictLayerAdapter {
  const [polygons, multipartPolygons] = partitionDistrictPolygons(boundaries)
  const [polygonLayer, multipartPolygonLayer] = districtLayer.layers
  reloadGeoJsonLayer(polygonLayer, polygons)
  reloadGeoJsonLayer(multipartPolygonLayer, multipartPolygons)
  updateDistrictLabelLayer(districtLayer.labelLayer, boundaries)
  return districtLayer
}

export function setDistrictVisibility(districtLayer: DistrictLayerAdapter, visible: boolean): void {
  districtLayer.layers.forEach((layer) => {
    layer.visible = visible
  })
  districtLayer.labelLayer.visible = visible
}

export function createRiskGridLayer(
  gridCollection: MapGisRuntimeGridCollection,
  visible: boolean,
): RiskGridLayerAdapter {
  riskGridLayerSequence += 1
  return {
    layer: new GeoJSONLayer({
      // MapGIS WebClient derives the internal Mapbox source ID from layer.id;
      // keep the business prefix while making every replacement source unique.
      id: `${RISK_GRID_LAYER_PREFIX}-${riskGridLayerSequence}`,
      url: gridCollection,
      renderer: createRiskGridRenderer(),
      visible,
      extent: getInitialLayerExtent(gridCollection),
    }),
  }
}

export function updateRiskGridLayer(
  riskGridLayer: RiskGridLayerAdapter,
  gridCollection: MapGisRuntimeGridCollection,
): RiskGridLayerAdapter {
  reloadGeoJsonLayer(riskGridLayer.layer, gridCollection)
  return riskGridLayer
}

export function setRiskGridVisibility(
  riskGridLayer: RiskGridLayerAdapter,
  visible: boolean,
): void {
  riskGridLayer.layer.visible = visible
}

export function createHotspotLayer(
  collection: MapGisRuntimeGridCollection,
  visible: boolean,
): HotspotLayerAdapter {
  const sequence = nextAuxiliaryLayerSequence()
  return {
    layer: new GeoJSONLayer({
      id: `${HOTSPOT_LAYER_PREFIX}-${sequence}`,
      url: collection,
      renderer: createHotspotRenderer(),
      visible: visible && collection.features.length > 0,
      extent: getInitialLayerExtent(collection),
    }),
  }
}

export function updateHotspotLayer(
  hotspotLayer: HotspotLayerAdapter,
  collection: MapGisRuntimeGridCollection,
): HotspotLayerAdapter {
  const wasVisible = hotspotLayer.layer.visible
  reloadGeoJsonLayer(hotspotLayer.layer, collection, true)
  hotspotLayer.layer.visible = wasVisible && collection.features.length > 0
  return hotspotLayer
}

export function setHotspotVisibility(
  hotspotLayer: HotspotLayerAdapter,
  visible: boolean,
): void {
  hotspotLayer.layer.visible = visible && hasGeoJsonFeatures(hotspotLayer.layer)
}

export function createPoiLayer(
  collection: ScenePoiPointCollection,
  visible: boolean,
): PoiLayerAdapter {
  const sequence = nextAuxiliaryLayerSequence()
  return {
    layer: new GeoJSONLayer({
      id: `${POI_LAYER_PREFIX}-${sequence}`,
      url: collection,
      renderer: createPoiRenderer(),
      visible: visible && collection.features.length > 0,
      extent: getInitialLayerExtent(collection),
    }),
  }
}

export function updatePoiLayer(
  poiLayer: PoiLayerAdapter,
  collection: ScenePoiPointCollection,
  poiVisible: boolean,
): PoiLayerAdapter {
  reloadGeoJsonLayer(poiLayer.layer, collection, true)
  poiLayer.layer.visible = poiVisible && collection.features.length > 0
  return poiLayer
}

export function setPoiVisibility(
  poiLayer: PoiLayerAdapter,
  visible: boolean,
): void {
  poiLayer.layer.visible = visible && hasGeoJsonFeatures(poiLayer.layer)
}

export function createSelectedRiskGridLayer(
  gridCollection: MapGisRuntimeGridCollection,
  selectedGridId: string | null,
  riskGridVisible: boolean,
): SelectedRiskGridLayerAdapter {
  const selectedRiskGridLayer: SelectedRiskGridLayerAdapter = {
    layer: new GraphicsLayer({
      id: SELECTED_RISK_GRID_LAYER_ID,
      visible: false,
    }),
    hasFeature: false,
  }
  replaceSelectedRiskGridFeature(selectedRiskGridLayer, gridCollection, selectedGridId)
  selectedRiskGridLayer.layer.visible = riskGridVisible && selectedRiskGridLayer.hasFeature
  return selectedRiskGridLayer
}

export function updateSelectedRiskGridLayer(
  selectedRiskGridLayer: SelectedRiskGridLayerAdapter,
  gridCollection: MapGisRuntimeGridCollection,
  selectedGridId: string | null,
  riskGridVisible: boolean,
): SelectedRiskGridLayerAdapter {
  replaceSelectedRiskGridFeature(selectedRiskGridLayer, gridCollection, selectedGridId)
  selectedRiskGridLayer.layer.visible = riskGridVisible && selectedRiskGridLayer.hasFeature
  return selectedRiskGridLayer
}

function hasGeoJsonFeatures(layer: GeoJSONLayer): boolean {
  const source = layer.url
  return typeof source === 'object'
    && source !== null
    && 'features' in source
    && Array.isArray(source.features)
    && source.features.length > 0
}

export function setSelectedRiskGridVisibility(
  selectedRiskGridLayer: SelectedRiskGridLayerAdapter,
  riskGridVisible: boolean,
): void {
  selectedRiskGridLayer.layer.visible = riskGridVisible && selectedRiskGridLayer.hasFeature
}
