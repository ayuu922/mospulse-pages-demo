export interface SceneRmaxScaleBreakpoint {
  value: number
  height: number
}

/**
 * 固定跨年/季度的 Scene 视觉尺度，分位点来自当前 20 个正式 period 资产的
 * 157,320 个 risk_value 记录：P05、P50、P75、P90、P99。
 */
export const SCENE_RMAX_DOMAIN_MIN = 0
export const SCENE_RMAX_DOMAIN_MAX = 2.6131780982017516
export const SCENE_RMAX_PREVIOUS_MAX_HEIGHT = 1200
export const SCENE_RMAX_MAX_HEIGHT_MULTIPLIER = 2
export const SCENE_RMAX_MAX_HEIGHT = 2400

export const SCENE_BASE_ZOOM = 10
export const SCENE_SELECTED_ZOOM = SCENE_BASE_ZOOM + 2
export const SCENE_INITIAL_TILT_DEGREES = 30
export const SCENE_INITIAL_PITCH = -Math.PI / 6
export const SCENE_TARGET_LATITUDE_COMPENSATION_DEGREES = 0.3537964826125

export const SCENE_RISK_GROUND_ALPHA = 1
export const SCENE_RISK_EXTRUSION_ALPHA = 1
export const SCENE_RISK_FLAT_ALPHA = 0.35
export const SCENE_RISK_EDGE_ALPHA = 0.18
export const SCENE_RISK_EDGE_WIDTH = 0.5

/** MapGIS Cesium SceneView.goTo orientation uses heading/pitch/roll radians. */
export const SCENE_INITIAL_VIEW = {
  center: [113.275, 23.125] as const,
  zoom: SCENE_BASE_ZOOM,
  orientation: {
    heading: 0,
    pitch: SCENE_INITIAL_PITCH,
    roll: 0,
  },
} as const

export const SCENE_SELECTED_VIEW = {
  zoom: SCENE_SELECTED_ZOOM,
  orientation: SCENE_INITIAL_VIEW.orientation,
} as const

type SceneCoordinate = [number, number]

function isCoordinatePair(value: unknown): value is SceneCoordinate {
  return Array.isArray(value)
    && value.length >= 2
    && typeof value[0] === 'number'
    && typeof value[1] === 'number'
    && Number.isFinite(value[0])
    && Number.isFinite(value[1])
}

function coordinatePairs(value: unknown, output: SceneCoordinate[]) {
  if (!Array.isArray(value)) return
  if (isCoordinatePair(value)) {
    output.push([value[0], value[1]])
    return
  }
  for (const child of value) coordinatePairs(child, output)
}

function collectRings(value: unknown, output: SceneCoordinate[][]) {
  if (!Array.isArray(value)) return
  if (value.length >= 3 && value.every(isCoordinatePair)) {
    output.push(value.map((point) => {
      const [longitude, latitude] = point as SceneCoordinate
      return [longitude, latitude]
    }))
    return
  }
  for (const child of value) collectRings(child, output)
}

function collectPolygons(value: unknown, output: SceneCoordinate[][][]) {
  if (!Array.isArray(value)) return
  if (value.length > 0 && value.every((candidate) => (
    Array.isArray(candidate)
      && candidate.length >= 3
      && candidate.every(isCoordinatePair)
  ))) {
    output.push(value.map((ring) => (ring as unknown[]).map((point: unknown) => {
      const [longitude, latitude] = point as SceneCoordinate
      return [longitude, latitude]
    })))
    return
  }
  for (const child of value) collectPolygons(child, output)
}

function getFeatureRings(feature: { geometry: { coordinates: unknown } }) {
  const rings: SceneCoordinate[][] = []
  collectRings(feature.geometry.coordinates, rings)
  return rings
}

function getFeaturePolygons(feature: { geometry: { coordinates: unknown } }) {
  const polygons: SceneCoordinate[][][] = []
  collectPolygons(feature.geometry.coordinates, polygons)
  return polygons
}

export function getSceneGridCenterCoordinates(grid: { geometry: { coordinates: unknown } }): SceneCoordinate | null {
  const pairs: SceneCoordinate[] = []
  coordinatePairs(grid.geometry.coordinates, pairs)
  if (pairs.length === 0) return null
  const longitudes = pairs.map(([longitude]) => longitude)
  const latitudes = pairs.map(([, latitude]) => latitude)
  return [
    (Math.min(...longitudes) + Math.max(...longitudes)) / 2,
    (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
  ]
}

function pointOnSegment(point: SceneCoordinate, start: SceneCoordinate, end: SceneCoordinate) {
  const [x, y] = point
  const [startX, startY] = start
  const [endX, endY] = end
  const cross = (x - startX) * (endY - startY) - (y - startY) * (endX - startX)
  if (Math.abs(cross) > Number.EPSILON) return false
  return x >= Math.min(startX, endX)
    && x <= Math.max(startX, endX)
    && y >= Math.min(startY, endY)
    && y <= Math.max(startY, endY)
}

function ringContainsPoint(ring: SceneCoordinate[], point: SceneCoordinate) {
  if (ring.length < 3) return false
  let inside = false
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const currentPoint = ring[index]!
    const previousPoint = ring[previous]!
    if (pointOnSegment(point, previousPoint, currentPoint)) return true
    const intersects = ((currentPoint[1] > point[1]) !== (previousPoint[1] > point[1]))
      && point[0] < (previousPoint[0] - currentPoint[0])
      * (point[1] - currentPoint[1])
      / (previousPoint[1] - currentPoint[1])
      + currentPoint[0]
    if (intersects) inside = !inside
  }
  return inside
}

function geometryContainsPoint(feature: { geometry: { coordinates: unknown } }, point: SceneCoordinate) {
  return getFeaturePolygons(feature).some((polygon) => (
    ringContainsPoint(polygon[0] ?? [], point)
      && !polygon.slice(1).some((hole) => ringContainsPoint(hole, point))
  ))
}

function getCollectionCenter(collection: { features: Array<{ geometry: { coordinates: unknown } }> }) {
  const pairs: SceneCoordinate[] = []
  for (const feature of collection.features) coordinatePairs(feature.geometry.coordinates, pairs)
  if (pairs.length === 0) return null
  const longitudes = pairs.map(([longitude]) => longitude)
  const latitudes = pairs.map(([, latitude]) => latitude)
  return [
    (Math.min(...longitudes) + Math.max(...longitudes)) / 2,
    (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
  ] as SceneCoordinate
}

function getNearestFeatureCenter(
  collection: { features: Array<{ geometry: { coordinates: unknown } }> },
  point: SceneCoordinate,
) {
  let nearest: SceneCoordinate | null = null
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const feature of collection.features) {
    const center = getSceneGridCenterCoordinates(feature)
    if (!center) continue
    const distance = (center[0] - point[0]) ** 2 + (center[1] - point[1]) ** 2
    if (distance < nearestDistance) {
      nearest = center
      nearestDistance = distance
    }
  }
  return nearest
}

function toSceneCameraCenter(center: SceneCoordinate): SceneCoordinate {
  return [center[0], center[1] - SCENE_TARGET_LATITUDE_COMPENSATION_DEGREES]
}

export function getSceneInitialView(
  collection: { features: Array<{ id: string; geometry: { coordinates: unknown } }> },
  selectedGridId: string | null,
) {
  const selected = selectedGridId
    ? collection.features.find((feature) => feature.id === selectedGridId)
    : undefined
  const selectedCenter = selected ? getSceneGridCenterCoordinates(selected) : null
  if (selectedCenter) {
    return {
      center: toSceneCameraCenter(selectedCenter),
      zoom: SCENE_SELECTED_VIEW.zoom,
      orientation: SCENE_SELECTED_VIEW.orientation,
    } as const
  }

  const collectionCenter = getCollectionCenter(collection)
  if (!collectionCenter) return null
  const center = collection.features.some((feature) => geometryContainsPoint(feature, collectionCenter))
    ? collectionCenter
    : getNearestFeatureCenter(collection, collectionCenter)
  if (!center) return null
  return {
    center: toSceneCameraCenter(center),
    zoom: SCENE_BASE_ZOOM,
    orientation: SCENE_INITIAL_VIEW.orientation,
  } as const
}

export function getSceneRmaxExtrusionHeight(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  const normalized = Math.min(
    1,
    Math.max(
      0,
      (value - SCENE_RMAX_DOMAIN_MIN)
        / (SCENE_RMAX_DOMAIN_MAX - SCENE_RMAX_DOMAIN_MIN),
    ),
  )
  return normalized ** 2 * SCENE_RMAX_MAX_HEIGHT
}
