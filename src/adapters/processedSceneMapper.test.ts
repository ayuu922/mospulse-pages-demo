import { describe, expect, it } from 'vitest'
import type { ProcessedSceneDataset } from '@/types/processedScene'
import type {
  SceneDistrictBoundaryCollectionVM,
  SceneQueryVM,
} from '@/types/viewModels/riskScene'
import type { GridGeometryCollectionVM } from '@/types/viewModels/map'
import { createProcessedRiskScenePage } from './processedSceneMapper'

const geometry: GridGeometryCollectionVM = {
  type: 'FeatureCollection' as const,
  features: [
    {
      id: 'R001_C001',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [[[113, 23], [113.01, 23], [113.01, 23.01], [113, 23.01], [113, 23]]],
      },
    },
    {
      id: 'R001_C002',
      geometry: {
        type: 'Polygon' as const,
        coordinates: [[[113.01, 23], [113.02, 23], [113.02, 23.01], [113.01, 23.01], [113.01, 23]]],
      },
    },
  ],
}

const districtBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { districtId: 'district-440115' as const, districtName: '南沙区' },
      geometry: geometry.features[0]!.geometry,
    },
    {
      type: 'Feature' as const,
      properties: { districtId: 'district-440113' as const, districtName: '番禺区' },
      geometry: geometry.features[1]!.geometry,
    },
  ],
}

function createDataset(year: number): ProcessedSceneDataset {
  const riskSource = year === 2026 ? 'future_outlook' as const : 'historical_reconstruction' as const
  const records = [
    {
      year,
      quarter: 3 as const,
      grid_row: 1,
      grid_col: 1,
      grid_id: 'R001_C001',
      wgs84_lon: 113.005,
      wgs84_lat: 23.005,
      district: '南沙区',
      district_code: '440115',
      risk_value: 3.4,
      risk_level_code: 4 as const,
      risk_source: riskSource,
      hotspot_class: 'not_significant' as const,
      is_formal_hotspot: false,
      lisa_cluster: 'NS' as const,
      population_count: 1200,
      candidate_priority_key: 'high_priority_inspection' as const,
      candidate_priority_label: '高优先级核查',
    },
    {
      year,
      quarter: 3 as const,
      grid_row: 1,
      grid_col: 2,
      grid_id: 'R001_C002',
      wgs84_lon: 113.015,
      wgs84_lat: 23.005,
      district: '番禺区',
      district_code: '440113',
      risk_value: 1.8,
      risk_level_code: 2 as const,
      risk_source: riskSource,
      hotspot_class: 'hotspot_95' as const,
      is_formal_hotspot: true,
      lisa_cluster: 'HH' as const,
      population_count: 800,
      candidate_priority_key: 'focused_attention' as const,
      candidate_priority_label: '重点关注',
    },
  ]
  return {
    manifest: {
      schemaVersion: 'mosquitoai_processed_scene_v1',
      gridCount: 2,
      periodCount: 20,
      districtCount: 2,
      poiCount: 2,
      poiTypeCounts: { school: 1, hospital: 0, market: 1 },
      availableYears: [2022, 2023, 2024, 2025, 2026],
      availableQuarters: [1, 2, 3, 4],
      regions: [
        { id: 'guangzhou', label: '广州市', districtCode: null },
        { id: 'district-440115', label: '南沙区', districtCode: '440115' },
        { id: 'district-440113', label: '番禺区', districtCode: '440113' },
      ],
      geometryFile: '/processed-data/risk/grid-base.geojson',
      periodFiles: {},
      poiFile: 'poi.json',
      districtBoundaryFile: 'district-boundaries.geojson',
      generatedFrom: {},
    },
    geometry,
    records,
    gridById: new Map(records.map((record) => [record.grid_id, record])),
    pois: [
      { poi_id: 'school:1', poi_type: 'school' as const, name: '正式学校', wgs84_lon: 113.005, wgs84_lat: 23.005, district_code: '440115', grid_id: 'R001_C001' },
      { poi_id: 'market:1', poi_type: 'market' as const, name: null, wgs84_lon: 113.015, wgs84_lat: 23.005, district_code: '440113', grid_id: 'R001_C002' },
    ],
    districtBoundaries,
  }
}

function query(year: number, regionId = 'guangzhou', gridId?: string): SceneQueryVM {
  return { year, quarter: 3, regionId: regionId as SceneQueryVM['regionId'], gridId }
}

describe('createProcessedRiskScenePage', () => {
  it('2025使用历史风险重建语义并保持M2/M3正式事实', () => {
    const page = createProcessedRiskScenePage(createDataset(2025), query(2025, 'guangzhou', 'R001_C001'))

    expect(page.semantics.periodType).toBe('historical_reconstruction')
    expect(page.grids).toHaveLength(2)
    expect(page.grids[0]).toMatchObject({ riskValue: 3.4, riskLevel: 4, gistarClass: 'not_significant', formalHotspot: false })
    expect(page.grids[0]?.candidatePriority).toMatchObject({ key: 'high_priority_inspection', officialDisposition: false })
    expect(page.hotspotSummary).toMatchObject({ formalHotspotCount: 1, h99Count: 0, h95Count: 1, formalHotspotExposedPopulation: 800 })
    expect(page.selectedGrid?.candidatePriority).toMatchObject({ key: 'high_priority_inspection', label: '高优先级核查', officialDisposition: false })
  })

  it('Ⅳ级风险不会被Mapper自动变成正式热点', () => {
    const page = createProcessedRiskScenePage(createDataset(2025), query(2025))
    expect(page.grids.find((grid) => grid.gridId === 'R001_C001')).toMatchObject({ riskLevel: 4, formalHotspot: false })
  })

  it('按正式districtCode过滤网格和POI，但不复制全量geometry', () => {
    const dataset = createDataset(2025)
    const page = createProcessedRiskScenePage(dataset, query(2025, 'district-440115'))

    expect(page.grids.map((grid) => grid.gridId)).toEqual(['R001_C001'])
    expect(page.pois.map((poi) => poi.poiId)).toEqual(['school:1'])
    expect(page.gridGeometry).toBe(dataset.geometry)
  })

  it('2026保持风险展望语义且VM中没有SHAP或环境归因', () => {
    const page = createProcessedRiskScenePage(createDataset(2026), query(2026, 'guangzhou', 'R001_C002'))

    expect(page.semantics).toMatchObject({ periodType: 'future_outlook', periodLabel: '2026风险展望' })
    expect(page.selectedGrid).not.toHaveProperty('drivers')
    expect(page.selectedGrid).not.toHaveProperty('shap')
    expect(page).not.toHaveProperty('environmentAttribution')
  })
})
