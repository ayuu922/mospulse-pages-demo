import { describe, expect, it } from 'vitest'
import type { MapViewModel } from '@/types/viewModels/map'

import { createMicrohabitatGridCollection } from './mapGisMicrohabitatRuntimeModel'

const map: MapViewModel = {
  grids: [{
    id: 'G001',
    row: 1,
    column: 2,
    fillColor: '#4f9187',
    title: 'G001 · 天河区',
    tooltip: [{ id: 'district', label: '所属区县', value: '天河区' }],
  }],
  geometry: {
    type: 'FeatureCollection',
    features: [{
      id: 'G001',
      geometry: {
        type: 'Polygon',
        coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23]]],
      },
    }],
  },
  labels: [],
  layerGroups: [],
  legend: { mode: 'discrete', items: [] },
  status: { status: 'ready' },
  defaultSelectedGridId: 'G001',
}

describe('mapGisMicrohabitatRuntimeModel', () => {
  it('只投影正式微生境网格几何、区县和页面已确定的主导因素颜色，不重算归因', () => {
    const collection = createMicrohabitatGridCollection(map)

    expect(collection.features).toEqual([{
      type: 'Feature',
      id: 'G001',
      geometry: map.geometry?.features[0]?.geometry,
      properties: {
        gridId: 'G001',
        district: '天河区',
        fillColor: '#4f9187',
      },
    }])
  })

  it('为内容变化生成稳定签名，供同一 MapView 原子替换网格层', () => {
    const first = createMicrohabitatGridCollection(map)
    const next = createMicrohabitatGridCollection({
      ...map,
      grids: map.grids.map((grid) => ({ ...grid, fillColor: '#276f67' })),
    })

    expect(first.contentSignature).toMatch(/^microhabitat-grid:/u)
    expect(next.contentSignature).not.toBe(first.contentSignature)
  })
})
