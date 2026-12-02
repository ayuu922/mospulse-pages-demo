import { describe, expect, it } from 'vitest'
import type { ProcessedScenePoiCatalog } from '@/types/processedScene'
import { createProcessedDashboardPoiCatalog } from './processedDashboardPoiMapper'

function createCatalog(overrides: Partial<ProcessedScenePoiCatalog> = {}): ProcessedScenePoiCatalog {
  return {
    manifest: {
      schemaVersion: 'mosquitoai_processed_scene_v1',
      gridCount: 3,
      periodCount: 20,
      districtCount: 2,
      poiCount: 3,
      poiTypeCounts: { school: 1, hospital: 1, market: 1 },
      availableYears: [2022, 2023, 2024, 2025, 2026],
      availableQuarters: [1, 2, 3, 4],
      regions: [
        { id: 'guangzhou', label: '广州市', districtCode: null },
        { id: 'district-440115', label: '南沙区', districtCode: '440115' },
        { id: 'district-440113', label: '番禺区', districtCode: '440113' },
      ],
      geometryFile: 'geometry.geojson',
      periodFiles: {},
      poiFile: 'poi.json',
      districtBoundaryFile: 'district-boundaries.geojson',
      generatedFrom: {},
    },
    pois: [
      { poi_id: 'school:1', poi_type: 'school', name: '南沙学校', wgs84_lon: 113.01, wgs84_lat: 23.01, district_code: '440115', grid_id: 'R001_C001' },
      { poi_id: 'hospital:1', poi_type: 'hospital', name: null, wgs84_lon: 113.02, wgs84_lat: 23.02, district_code: '440115', grid_id: 'R001_C002' },
      { poi_id: 'market:1', poi_type: 'market', name: '番禺市场', wgs84_lon: 113.03, wgs84_lat: 23.03, district_code: '440113', grid_id: 'R001_C003' },
    ],
    ...overrides,
  }
}

describe('createProcessedDashboardPoiCatalog', () => {
  it('保留正式字段并按manifest区域补齐类型与区县计数', () => {
    const catalog = createProcessedDashboardPoiCatalog(createCatalog())

    expect(catalog.totalCount).toBe(3)
    expect(catalog.typeCounts).toEqual({ school: 1, hospital: 1, market: 1 })
    expect(catalog.districtTypeCounts['district-440115']).toEqual({ school: 1, hospital: 1, market: 0 })
    expect(catalog.districtTypeCounts['district-440113']).toEqual({ school: 0, hospital: 0, market: 1 })
    expect(catalog.pois[0]).toEqual({
      poiId: 'school:1',
      name: '南沙学校',
      poiType: 'school',
      longitude: 113.01,
      latitude: 23.01,
      districtId: 'district-440115',
      districtName: '南沙区',
      gridId: 'R001_C001',
    })
    expect(catalog.pois[1]?.name).toBeNull()
  })

  it('未知区县编码不会被静默映射为广州', () => {
    const catalog = createCatalog({
      pois: [{ ...createCatalog().pois[0]!, district_code: '440999' }],
    })

    expect(() => createProcessedDashboardPoiCatalog(catalog)).toThrow('未知区县编码：440999')
  })

  it('重复poi_id不会伪造唯一Catalog', () => {
    const source = createCatalog()
    const catalog = createCatalog({ pois: [source.pois[0]!, { ...source.pois[0]!, poi_type: 'market' }] })

    expect(() => createProcessedDashboardPoiCatalog(catalog)).toThrow('重复poi_id：school:1')
  })
})
