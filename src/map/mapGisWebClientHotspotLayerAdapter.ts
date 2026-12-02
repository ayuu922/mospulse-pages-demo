import {
  Color,
  Extent,
  Feature,
  GeoJSONLayer,
  GraphicsLayer,
  Polygon,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SpatialReference,
  UniqueValueRenderer,
} from '@mapgis/webclient-common'
import type { MapGisHotspotGridCollection } from '@/map/mapGisHotspotRuntimeModel'

const HOTSPOT_GRID_LAYER_PREFIX = 'mosquito-hotspot-analysis-grids'
const SELECTED_HOTSPOT_GRID_LAYER_ID = 'mosquito-selected-hotspot-grid'
const DEFAULT_LAYER_EXTENT = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.9,
}
let layerSequence = 0

export interface HotspotGridLayerAdapter {
  layer: GeoJSONLayer
}

export interface SelectedHotspotGridLayerAdapter {
  layer: GraphicsLayer
  hasFeature: boolean
}

function nextLayerSequence() {
  layerSequence += 1
  return layerSequence
}

function colorFromHex(hex: string, alpha: number): Color {
  const normalized = hex.replace(/^#/, '')
  const red = Number.parseInt(normalized.slice(0, 2), 16)
  const green = Number.parseInt(normalized.slice(2, 4), 16)
  const blue = Number.parseInt(normalized.slice(4, 6), 16)
  return new Color(
    Number.isFinite(red) ? red : 223,
    Number.isFinite(green) ? green : 231,
    Number.isFinite(blue) ? blue : 228,
    alpha,
  )
}

function createHotspotFillSymbol(fillColor: string, alpha: number): SimpleFillSymbol {
  return new SimpleFillSymbol({
    color: colorFromHex(fillColor, alpha),
    outline: new SimpleLineSymbol({
      color: new Color(255, 255, 255, 0.72),
      width: 0.9,
    }),
  })
}

function createHotspotRenderer(collection: MapGisHotspotGridCollection): UniqueValueRenderer {
  const colors = [...new Set(collection.features.map((feature) => feature.properties.fillColor))]
  return new UniqueValueRenderer({
    field: 'fillColor',
    defaultSymbol: createHotspotFillSymbol('#dfe7e4', 0.72),
    uniqueValueInfos: colors.map((fillColor) => ({
      value: fillColor,
      label: fillColor,
      symbol: createHotspotFillSymbol(fillColor, 0.82),
    })),
  })
}

function getInitialLayerExtent(collection: { features: readonly unknown[] }): Extent | undefined {
  if (collection.features.length > 0) return undefined
  return new Extent({
    ...DEFAULT_LAYER_EXTENT,
    spatialReference: new SpatialReference({ wkid: 4326 }),
  })
}

function createSelectedHotspotGridSymbol(): SimpleFillSymbol {
  return new SimpleFillSymbol({
    color: new Color(255, 235, 59, 0.86),
    outline: new SimpleLineSymbol({
      color: new Color(7, 63, 58, 1),
      width: 3.2,
    }),
  })
}

function findSelectedFeature(
  collection: MapGisHotspotGridCollection,
  selectedGridId: string | null,
) {
  return selectedGridId === null
    ? undefined
    : collection.features.find((feature) => (
      feature.id === selectedGridId || feature.properties.gridId === selectedGridId
    ))
}

function createSelectedFeature(
  collection: MapGisHotspotGridCollection,
  selectedGridId: string | null,
): Feature | null {
  const selectedFeature = findSelectedFeature(collection, selectedGridId)
  if (!selectedFeature || selectedFeature.geometry.type !== 'Polygon') return null

  return new Feature({
    id: selectedFeature.properties.gridId,
    geometry: new Polygon({
      coordinates: selectedFeature.geometry.coordinates,
      spatialReference: new SpatialReference({ wkid: 4326 }),
    }),
    attributes: { ...selectedFeature.properties, gridId: selectedFeature.properties.gridId },
    symbol: createSelectedHotspotGridSymbol(),
  })
}

function replaceSelectedFeature(
  adapter: SelectedHotspotGridLayerAdapter,
  collection: MapGisHotspotGridCollection,
  selectedGridId: string | null,
): void {
  adapter.layer.removeAll()
  const selectedFeature = createSelectedFeature(collection, selectedGridId)
  adapter.hasFeature = selectedFeature !== null
  if (selectedFeature) adapter.layer.add(selectedFeature)
}

export function createHotspotGridLayer(
  collection: MapGisHotspotGridCollection,
  visible: boolean,
): HotspotGridLayerAdapter {
  const sequence = nextLayerSequence()
  return {
    layer: new GeoJSONLayer({
      id: `${HOTSPOT_GRID_LAYER_PREFIX}-${sequence}`,
      url: collection,
      renderer: createHotspotRenderer(collection),
      visible: visible && collection.features.length > 0,
      extent: getInitialLayerExtent(collection),
    }),
  }
}

export function createSelectedHotspotGridLayer(
  collection: MapGisHotspotGridCollection,
  selectedGridId: string | null,
  gridVisible: boolean,
): SelectedHotspotGridLayerAdapter {
  const adapter: SelectedHotspotGridLayerAdapter = {
    layer: new GraphicsLayer({
      id: SELECTED_HOTSPOT_GRID_LAYER_ID,
      visible: false,
    }),
    hasFeature: false,
  }
  replaceSelectedFeature(adapter, collection, selectedGridId)
  adapter.layer.visible = gridVisible && adapter.hasFeature
  return adapter
}

export function setHotspotGridVisibility(
  adapter: HotspotGridLayerAdapter,
  visible: boolean,
): void {
  adapter.layer.visible = visible
}

export function setSelectedHotspotGridVisibility(
  adapter: SelectedHotspotGridLayerAdapter,
  gridVisible: boolean,
): void {
  adapter.layer.visible = gridVisible && adapter.hasFeature
}

export function updateSelectedHotspotGridLayer(
  adapter: SelectedHotspotGridLayerAdapter,
  collection: MapGisHotspotGridCollection,
  selectedGridId: string | null,
  gridVisible: boolean,
): void {
  replaceSelectedFeature(adapter, collection, selectedGridId)
  adapter.layer.visible = gridVisible && adapter.hasFeature
}
