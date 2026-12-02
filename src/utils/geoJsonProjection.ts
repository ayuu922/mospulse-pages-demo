import type {
  GeoCoordinateVM,
  GridGeometryCollectionVM,
  GridGeometryVM,
  PolygonCoordinatesVM,
} from '@/types/viewModels/map'

export interface GeometryBounds {
  minLongitude: number
  maxLongitude: number
  minLatitude: number
  maxLatitude: number
}

export function getGeometryPolygons(geometry: GridGeometryVM): PolygonCoordinatesVM[] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
}

export function calculateGeometryBounds(geometry: GridGeometryCollectionVM): GeometryBounds {
  let minLongitude = Number.POSITIVE_INFINITY
  let maxLongitude = Number.NEGATIVE_INFINITY
  let minLatitude = Number.POSITIVE_INFINITY
  let maxLatitude = Number.NEGATIVE_INFINITY

  geometry.features.forEach((feature) => {
    getGeometryPolygons(feature.geometry).forEach((polygon) => {
      polygon.forEach((ring) => {
        ring.forEach(([longitude, latitude]) => {
          minLongitude = Math.min(minLongitude, longitude)
          maxLongitude = Math.max(maxLongitude, longitude)
          minLatitude = Math.min(minLatitude, latitude)
          maxLatitude = Math.max(maxLatitude, latitude)
        })
      })
    })
  })

  if (![minLongitude, maxLongitude, minLatitude, maxLatitude].every(Number.isFinite)) {
    throw new Error('网格几何没有可用于投影的坐标')
  }
  return { minLongitude, maxLongitude, minLatitude, maxLatitude }
}

/**
 * WGS84 坐标按同一比例缩放并居中，纬度方向翻转以匹配 Canvas 左上角原点。
 * 这里只做演示视图投影，不替代 MapGIS 的正式坐标变换和空间查询。
 */
export function projectCoordinate(
  [longitude, latitude]: GeoCoordinateVM,
  bounds: GeometryBounds,
  width: number,
  height: number,
  padding: number,
): [number, number] {
  const longitudeSpan = Math.max(bounds.maxLongitude - bounds.minLongitude, Number.EPSILON)
  const latitudeSpan = Math.max(bounds.maxLatitude - bounds.minLatitude, Number.EPSILON)
  const availableWidth = Math.max(1, width - padding * 2)
  const availableHeight = Math.max(1, height - padding * 2)
  const scale = Math.min(availableWidth / longitudeSpan, availableHeight / latitudeSpan)
  const drawnWidth = longitudeSpan * scale
  const drawnHeight = latitudeSpan * scale
  const offsetX = (width - drawnWidth) / 2
  const offsetY = (height - drawnHeight) / 2

  return [
    offsetX + (longitude - bounds.minLongitude) * scale,
    offsetY + (bounds.maxLatitude - latitude) * scale,
  ]
}
