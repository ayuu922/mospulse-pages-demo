const EARTH_RADIUS_METERS = 6_371_008.8
const NICE_STEPS = [1, 2, 5]

export interface MapScaleReadout {
  distanceMeters: number
  widthPx: number
  label: string
}

function isCoordinate(value: readonly [number, number]): boolean {
  return value.length >= 2
    && Number.isFinite(value[0])
    && Number.isFinite(value[1])
}

function toRadians(value: number): number {
  return value * Math.PI / 180
}

export function calculateHorizontalDistanceMeters(
  first: readonly [number, number],
  second: readonly [number, number],
): number {
  if (!isCoordinate(first) || !isCoordinate(second)) return 0

  const firstLatitude = toRadians(first[1])
  const secondLatitude = toRadians(second[1])
  const latitudeDelta = secondLatitude - firstLatitude
  const longitudeDelta = toRadians(second[0] - first[0])
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(firstLatitude)
      * Math.cos(secondLatitude)
      * Math.sin(longitudeDelta / 2) ** 2

  return 2 * EARTH_RADIUS_METERS * Math.atan2(
    Math.sqrt(haversine),
    Math.sqrt(Math.max(0, 1 - haversine)),
  )
}

function normalizeDistance(distanceMeters: number): { value: number; unit: 'm' | 'km'; factor: number } {
  const factor = distanceMeters >= 1_000 ? 1_000 : 1
  const unitDistance = distanceMeters / factor
  const exponent = Math.floor(Math.log10(unitDistance))
  const magnitude = 10 ** exponent
  const fallbackStep = NICE_STEPS[0] ?? 1
  const step = [...NICE_STEPS].reverse().find(candidate => candidate * magnitude <= unitDistance)
    ?? fallbackStep
  return {
    value: step * magnitude,
    unit: factor === 1_000 ? 'km' : 'm',
    factor,
  }
}

function formatDistance(value: number): string {
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

export function createMapScaleReadout(
  first: readonly [number, number],
  second: readonly [number, number],
  targetWidthPx: number,
): MapScaleReadout | null {
  if (!Number.isFinite(targetWidthPx) || targetWidthPx <= 0) return null

  const distanceMeters = calculateHorizontalDistanceMeters(first, second)
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return null

  const normalized = normalizeDistance(distanceMeters)
  const displayMeters = normalized.value * normalized.factor
  return {
    distanceMeters,
    widthPx: targetWidthPx * displayMeters / distanceMeters,
    label: `${formatDistance(normalized.value)} ${normalized.unit}`,
  }
}
