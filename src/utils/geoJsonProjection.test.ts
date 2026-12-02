import { describe, expect, it } from 'vitest'
import { calculateGeometryBounds, projectCoordinate } from './geoJsonProjection'
import type { GridGeometryCollectionVM } from '@/types/viewModels/map'

describe('GeoJSON 网格投影', () => {
  it('使用所有多边形坐标计算边界，并保持经度向右、纬度向上', () => {
    const geometry: GridGeometryCollectionVM = {
      type: 'FeatureCollection',
      features: [
        {
          id: 'R001_C001',
          geometry: {
            type: 'Polygon',
            coordinates: [[[113, 23], [114, 23], [114, 24], [113, 24], [113, 23]]],
          },
        },
      ],
    }
    const bounds = calculateGeometryBounds(geometry)

    expect(bounds).toEqual({ minLongitude: 113, maxLongitude: 114, minLatitude: 23, maxLatitude: 24 })
    expect(projectCoordinate([113, 24], bounds, 100, 100, 0)).toEqual([0, 0])
    expect(projectCoordinate([114, 23], bounds, 100, 100, 0)).toEqual([100, 100])
  })
})
