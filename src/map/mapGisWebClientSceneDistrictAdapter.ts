import {
  Color,
  Feature,
  Font,
  GeometryEngine,
  GraphicsLayer,
  MultiPolygon,
  Polygon,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SpatialReference,
  TextSymbol,
} from '@mapgis/webclient-common'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

const DISTRICT_BOUNDARY_LAYER_ID = 'mosquito-risk-scene-district-boundaries'
const DISTRICT_LABEL_LAYER_ID = 'mosquito-risk-scene-district-labels'
const SPATIAL_REFERENCE_WKID = 4326

type SceneDistrictFeature = SceneDistrictBoundaryCollectionVM['features'][number]
type SceneGraphicsLayer = InstanceType<typeof GraphicsLayer>
type SceneFeature = InstanceType<typeof Feature>

export interface SceneDistrictLayersAdapter {
  boundaryLayer: SceneGraphicsLayer
  labelLayer: SceneGraphicsLayer
  boundaryCount: number
  labelCount: number
  rejectedBoundaryCount: number
  rejectedLabelCount: number
}

function isFiniteCoordinate(value: unknown): value is [number, number] {
  return Array.isArray(value)
    && value.length >= 2
    && typeof value[0] === 'number'
    && Number.isFinite(value[0])
    && typeof value[1] === 'number'
    && Number.isFinite(value[1])
}

function hasFiniteCoordinates(value: unknown): boolean {
  if (!Array.isArray(value) || value.length === 0) return false
  if (value.every(isFiniteCoordinate)) return true
  return value.every(hasFiniteCoordinates)
}

function ringArea(ring: readonly [number, number][]): number {
  if (ring.length < 3) return 0

  return Math.abs(ring.reduce((area, point, index) => {
    const nextPoint = ring[(index + 1) % ring.length]
    if (!nextPoint) return area
    return area + point[0] * nextPoint[1] - nextPoint[0] * point[1]
  }, 0) / 2)
}

function largestPolygonCoordinates(feature: SceneDistrictFeature): number[][][] | null {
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

function isValidBoundary(feature: SceneDistrictFeature): boolean {
  if (!feature.properties.districtId || !hasFiniteCoordinates(feature.geometry.coordinates)) return false
  const polygon = largestPolygonCoordinates(feature)
  return polygon !== null && polygon[0] !== undefined && polygon[0].length >= 3
}

function spatialReference() {
  return new SpatialReference({ wkid: SPATIAL_REFERENCE_WKID })
}

function createBoundaryGeometry(feature: SceneDistrictFeature) {
  const reference = spatialReference()
  if (feature.geometry.type === 'Polygon') {
    return new Polygon({ coordinates: feature.geometry.coordinates, spatialReference: reference })
  }
  return new MultiPolygon({ coordinates: feature.geometry.coordinates, spatialReference: reference })
}

function createBoundarySymbol() {
  return new SimpleFillSymbol({
    color: new Color(31, 125, 113, 0),
    style: 'solid',
    outline: new SimpleLineSymbol({
      color: new Color(0, 60, 50, 1),
      width: 2,
    }),
  })
}

function createBoundaryFeature(feature: SceneDistrictFeature): SceneFeature {
  return new Feature({
    id: feature.properties.districtId,
    geometry: createBoundaryGeometry(feature),
    attributes: {
      districtId: feature.properties.districtId,
      districtName: feature.properties.districtName,
    },
    symbol: createBoundarySymbol(),
  })
}

function createLabelFeature(feature: SceneDistrictFeature): SceneFeature | null {
  if (feature.properties.districtName.trim().length === 0) return null
  const coordinates = largestPolygonCoordinates(feature)
  if (!coordinates || !coordinates[0] || coordinates[0].length < 3) return null

  const polygon = new Polygon({
    coordinates,
    spatialReference: spatialReference(),
  })
  const labelPoint = GeometryEngine.getLabelPoint(polygon)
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

function replaceGraphics(layer: SceneGraphicsLayer, features: SceneFeature[]) {
  layer.removeAll()
  layer.addMany(features)
}

export function updateSceneDistrictLayers(
  adapter: SceneDistrictLayersAdapter,
  boundaries: SceneDistrictBoundaryCollectionVM,
): void {
  const validFeatures = boundaries.features.filter(isValidBoundary)
  const labels = validFeatures.flatMap((feature) => {
    const label = createLabelFeature(feature)
    return label ? [label] : []
  })

  replaceGraphics(adapter.boundaryLayer, validFeatures.map(createBoundaryFeature))
  replaceGraphics(adapter.labelLayer, labels)
  adapter.boundaryCount = validFeatures.length
  adapter.labelCount = labels.length
  adapter.rejectedBoundaryCount = boundaries.features.length - validFeatures.length
  adapter.rejectedLabelCount = validFeatures.length - labels.length
}

export function createSceneDistrictLayers(
  boundaries: SceneDistrictBoundaryCollectionVM,
  visible: boolean,
): SceneDistrictLayersAdapter {
  const adapter: SceneDistrictLayersAdapter = {
    boundaryLayer: new GraphicsLayer({ id: DISTRICT_BOUNDARY_LAYER_ID, visible }),
    labelLayer: new GraphicsLayer({ id: DISTRICT_LABEL_LAYER_ID, visible }),
    boundaryCount: 0,
    labelCount: 0,
    rejectedBoundaryCount: 0,
    rejectedLabelCount: 0,
  }
  updateSceneDistrictLayers(adapter, boundaries)
  return adapter
}

export function setSceneDistrictVisibility(
  adapter: SceneDistrictLayersAdapter,
  visible: boolean,
): void {
  adapter.boundaryLayer.visible = visible
  adapter.labelLayer.visible = visible
}

export function clearSceneDistrictLayers(adapter: SceneDistrictLayersAdapter): void {
  adapter.boundaryLayer.removeAll()
  adapter.labelLayer.removeAll()
  adapter.boundaryLayer.visible = false
  adapter.labelLayer.visible = false
  adapter.boundaryCount = 0
  adapter.labelCount = 0
}
