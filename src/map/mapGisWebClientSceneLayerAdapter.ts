import {
  Color,
  ColorMaterial,
  Edges3D,
  ExtrudeSymbol3DLayer,
  Feature,
  FillSymbol3DLayer,
  GraphicsLayer,
  MultiPolygon,
  Polygon,
  PolygonSymbol3D,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SpatialReference,
} from '@mapgis/webclient-common'
import type { MapGisRuntimeGridCollection, MapGisRuntimeGridFeature } from './mapGisRiskRuntimeModel'
import type { SceneRiskMode } from '@/config/mapGisWebClientScene'
import {
  getSceneRmaxExtrusionHeight,
  SCENE_RISK_EDGE_ALPHA,
  SCENE_RISK_EDGE_WIDTH,
  SCENE_RISK_EXTRUSION_ALPHA,
  SCENE_RISK_FLAT_ALPHA,
  SCENE_RISK_GROUND_ALPHA,
} from './mapGisWebClientScenePresentation'
import { riskLevelPresentation } from '@/config/mapPresentation'
import type { RiskLevelVM } from '@/types/viewModels/map'

const FLAT_SCENE_GRID_LAYER_ID = 'mosquito-risk-scene-flat-grids'
const EXTRUSION_SCENE_GRID_LAYER_ID = 'mosquito-risk-scene-extrusions'
const SELECTED_SCENE_GRID_LAYER_ID = 'mosquito-selected-risk-scene-grid'
const SPATIAL_REFERENCE_WKID = 4326
const SCENE_SELECTED_EXTRUSION_HEIGHT_OFFSET = 5
const SCENE_SELECTED_FLAT_ALPHA = 0.8
const SCENE_SELECTED_OUTLINE = {
  color: [15, 23, 42] as const,
  width: 3.5,
}
const GUANGZHOU_BOUNDS = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.95,
} as const

type SceneFeature = InstanceType<typeof Feature>
type SceneGraphicsLayer = InstanceType<typeof GraphicsLayer>

export interface SceneRiskLayersAdapter {
  flatLayer: SceneGraphicsLayer
  extrusionLayer: SceneGraphicsLayer
  mode: SceneRiskMode
  acceptedCount: number
  rejectedCount: number
}

export interface SelectedRiskSceneLayerAdapter {
  layer: SceneGraphicsLayer
  mode: SceneRiskMode
  hasFeature: boolean
}

function isRiskLevel(value: unknown): value is RiskLevelVM {
  return value === 1 || value === 2 || value === 3 || value === 4
}

function isCoordinate(value: unknown): value is [number, number] {
  if (!Array.isArray(value) || value.length < 2) return false
  const longitude = value[0]
  const latitude = value[1]
  return typeof longitude === 'number'
    && typeof latitude === 'number'
    && Number.isFinite(longitude)
    && Number.isFinite(latitude)
    && longitude >= GUANGZHOU_BOUNDS.xmin
    && longitude <= GUANGZHOU_BOUNDS.xmax
    && latitude >= GUANGZHOU_BOUNDS.ymin
    && latitude <= GUANGZHOU_BOUNDS.ymax
}

function hasValidCoordinates(value: unknown): boolean {
  if (!Array.isArray(value) || value.length === 0) return false
  if (value.every(isCoordinate)) return true
  return value.every(hasValidCoordinates)
}

function isValidGeometry(grid: MapGisRuntimeGridFeature): boolean {
  return (grid.geometry.type === 'Polygon' || grid.geometry.type === 'MultiPolygon')
    && hasValidCoordinates(grid.geometry.coordinates)
}

function isValidGrid(grid: MapGisRuntimeGridFeature): boolean {
  return grid.id.length > 0
    && grid.properties.gridId === grid.id
    && isRiskLevel(grid.properties.riskLevel)
    && isValidGeometry(grid)
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Invalid risk color: ${hex}`)
  }
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ]
}

function createSpatialReference() {
  return new SpatialReference({ wkid: SPATIAL_REFERENCE_WKID })
}

function createGeometry(grid: MapGisRuntimeGridFeature) {
  const spatialReference = createSpatialReference()
  if (grid.geometry.type === 'Polygon') {
    return new Polygon({ coordinates: grid.geometry.coordinates, spatialReference })
  }
  return new MultiPolygon({ coordinates: grid.geometry.coordinates, spatialReference })
}

function createAttributes(grid: MapGisRuntimeGridFeature) {
  return {
    gridId: grid.properties.gridId,
    district: grid.properties.district,
    districtCode: grid.properties.districtCode,
    riskValue: grid.properties.riskValue,
    riskLevel: grid.properties.riskLevel,
    riskSource: grid.properties.riskSource,
    extrusionHeight: getSceneRmaxExtrusionHeight(grid.properties.riskValue),
  }
}

function riskColor(grid: MapGisRuntimeGridFeature, selected: boolean): [number, number, number] {
  if (selected) return [255, 235, 59]
  const riskLevel = grid.properties.riskLevel
  if (!isRiskLevel(riskLevel)) throw new Error(`Invalid risk level: ${String(riskLevel)}`)
  return hexToRgb(riskLevelPresentation[riskLevel].color)
}

function createFlatSymbol(grid: MapGisRuntimeGridFeature, selected = false) {
  const [red, green, blue] = riskColor(grid, selected)
  return new SimpleFillSymbol({
    color: new Color(red, green, blue, selected ? SCENE_SELECTED_FLAT_ALPHA : SCENE_RISK_FLAT_ALPHA),
    style: 'solid',
    outline: selected
      ? new SimpleLineSymbol({
          color: new Color(...SCENE_SELECTED_OUTLINE.color, 1),
          width: SCENE_SELECTED_OUTLINE.width,
        })
      : new SimpleLineSymbol({
          color: new Color(red, green, blue, SCENE_RISK_EDGE_ALPHA),
          width: SCENE_RISK_EDGE_WIDTH,
        }),
  })
}

function createExtrusionSymbol(grid: MapGisRuntimeGridFeature, selected: boolean) {
  const [red, green, blue] = riskColor(grid, selected)
  const extrusionLayer = new ExtrudeSymbol3DLayer({
    material: new ColorMaterial({
      color: new Color(red, green, blue, selected ? 1 : SCENE_RISK_EXTRUSION_ALPHA),
    }),
    size: getSceneRmaxExtrusionHeight(grid.properties.riskValue)
      + (selected ? SCENE_SELECTED_EXTRUSION_HEIGHT_OFFSET : 0),
    ...(!selected ? {
      edges: new Edges3D({
        color: new Color(red, green, blue, SCENE_RISK_EDGE_ALPHA),
        size: SCENE_RISK_EDGE_WIDTH,
      }),
    } : {}),
  })

  if (selected) return new PolygonSymbol3D({ symbolLayers: [extrusionLayer] })
  return new PolygonSymbol3D({
    symbolLayers: [
      new FillSymbol3DLayer({
        material: new ColorMaterial({
          color: new Color(red, green, blue, SCENE_RISK_GROUND_ALPHA),
        }),
      }),
      extrusionLayer,
    ],
  })
}

function createFlatFeature(grid: MapGisRuntimeGridFeature, selected = false): SceneFeature {
  return new Feature({
    id: grid.id,
    attributes: createAttributes(grid),
    geometry: createGeometry(grid),
    symbol: createFlatSymbol(grid, selected),
  })
}

function createExtrusionFeature(grid: MapGisRuntimeGridFeature, selected = false): SceneFeature {
  return new Feature({
    id: grid.id,
    attributes: createAttributes(grid),
    geometry: createGeometry(grid),
    symbol: createExtrusionSymbol(grid, selected),
  })
}

function replaceGraphics(layer: SceneGraphicsLayer, features: SceneFeature[]) {
  layer.removeAll()
  layer.addMany(features)
}

function validGrids(collection: MapGisRuntimeGridCollection) {
  const accepted = collection.features.filter(isValidGrid)
  return {
    accepted,
    rejectedCount: collection.features.length - accepted.length,
  }
}

function selectedGrid(collection: MapGisRuntimeGridCollection, selectedGridId: string | null) {
  if (!selectedGridId) return null
  return collection.features.find((grid) => grid.id === selectedGridId && isValidGrid(grid)) ?? null
}

export function createRiskSceneLayers(
  collection: MapGisRuntimeGridCollection,
  mode: SceneRiskMode = 'columns',
): SceneRiskLayersAdapter {
  const flatLayer = new GraphicsLayer({ id: FLAT_SCENE_GRID_LAYER_ID, visible: mode === 'grid', opacity: 1 })
  const extrusionLayer = new GraphicsLayer({ id: EXTRUSION_SCENE_GRID_LAYER_ID, visible: mode === 'columns', opacity: 1 })
  const adapter: SceneRiskLayersAdapter = {
    flatLayer,
    extrusionLayer,
    mode,
    acceptedCount: 0,
    rejectedCount: 0,
  }
  updateRiskSceneLayers(adapter, collection)
  return adapter
}

export function updateRiskSceneLayers(
  adapter: SceneRiskLayersAdapter,
  collection: MapGisRuntimeGridCollection,
): void {
  const { accepted, rejectedCount } = validGrids(collection)
  replaceGraphics(adapter.flatLayer, accepted.map((grid) => createFlatFeature(grid)))
  replaceGraphics(adapter.extrusionLayer, accepted.map((grid) => createExtrusionFeature(grid)))
  adapter.acceptedCount = accepted.length
  adapter.rejectedCount = rejectedCount
}

export function setRiskSceneMode(
  adapter: SceneRiskLayersAdapter,
  mode: SceneRiskMode,
) {
  if (adapter.mode === mode) return
  adapter.mode = mode
  adapter.flatLayer.visible = mode === 'grid'
  adapter.extrusionLayer.visible = mode === 'columns'
}

export function setFlatRiskSceneLayerVisibility(adapter: SceneRiskLayersAdapter, visible: boolean) {
  adapter.flatLayer.visible = visible && adapter.mode === 'grid'
}

export function setExtrusionRiskSceneLayerVisibility(adapter: SceneRiskLayersAdapter, visible: boolean) {
  adapter.extrusionLayer.visible = visible && adapter.mode === 'columns'
}

export function createSelectedRiskSceneLayer(
  collection: MapGisRuntimeGridCollection,
  selectedGridId: string | null,
  visible: boolean,
  mode: SceneRiskMode = 'columns',
): SelectedRiskSceneLayerAdapter {
  const adapter: SelectedRiskSceneLayerAdapter = {
    layer: new GraphicsLayer({ id: SELECTED_SCENE_GRID_LAYER_ID, visible: false, opacity: 1 }),
    mode,
    hasFeature: false,
  }
  updateSelectedRiskSceneLayer(adapter, collection, selectedGridId, visible, mode)
  return adapter
}

export function updateSelectedRiskSceneLayer(
  adapter: SelectedRiskSceneLayerAdapter,
  collection: MapGisRuntimeGridCollection,
  selectedGridId: string | null,
  visible: boolean,
  mode: SceneRiskMode = adapter.mode,
): void {
  const grid = selectedGrid(collection, selectedGridId)
  adapter.mode = mode
  adapter.layer.removeAll()
  adapter.hasFeature = grid !== null
  if (grid) {
    adapter.layer.add(mode === 'grid'
      ? createFlatFeature(grid, true)
      : createExtrusionFeature(grid, true))
  }
  adapter.layer.visible = visible && adapter.hasFeature
}

export function setSelectedRiskSceneLayerVisibility(
  adapter: SelectedRiskSceneLayerAdapter,
  visible: boolean,
) {
  adapter.layer.visible = visible && adapter.hasFeature
}
