import { describe, expect, it } from 'vitest'
import { createProcessedHotspotPage } from './processedHotspotMapper'
import type {
  ProcessedHotspotDataset,
  ProcessedHotspotExposure,
  ProcessedHotspotMigration,
} from '@/types/processedHotspot'
import type { ProcessedGridFeature } from '@/types/processedRisk'

const baseFeatures: ProcessedGridFeature[] = [
  {
    grid_id: 'R001_C001', quarter: 1, grid_row: 1, grid_col: 1,
    wgs84_lon: 113.1, wgs84_lat: 23.1, district: '越秀区', district_code: '440104', area_km2: 0.98,
    temperature: 20, relative_humidity: 70, precipitation: 100, fvc: 40,
    population_count: 1000, population_density_km2: 1020,
    ground_impervious: 1, ground_permeable: 2, infrastructure_light: 3, shelters: 4,
    structure_general: 5, structure_high_risk: 6, vegetation_high: 7, vegetation_low: 8,
    waste_containers: 9, water_accumulated: 10, water_artificial: 11, water_natural: 12,
    road_length_km: 1, road_density_km2: 1, access_distance_m: 300, access_cost: 0.1,
    poi_school_count: 1, poi_hospital_count: 2, poi_park_count: 3, poi_market_count: 4,
    poi_square_count: 5, poi_total_count: 15,
  },
  {
    grid_id: 'R001_C002', quarter: 1, grid_row: 1, grid_col: 2,
    wgs84_lon: 113.2, wgs84_lat: 23.1, district: '海珠区', district_code: '440105', area_km2: 0.99,
    temperature: 21, relative_humidity: 71, precipitation: 101, fvc: 41,
    population_count: 2000, population_density_km2: 2020,
    ground_impervious: 1, ground_permeable: 2, infrastructure_light: 3, shelters: 4,
    structure_general: 5, structure_high_risk: 6, vegetation_high: 7, vegetation_low: 8,
    waste_containers: 9, water_accumulated: 10, water_artificial: 11, water_natural: 12,
    road_length_km: 1, road_density_km2: 1, access_distance_m: 300, access_cost: 0.1,
    poi_school_count: 1, poi_hospital_count: 1, poi_park_count: 1, poi_market_count: 1,
    poi_square_count: 1, poi_total_count: 5,
  },
]

const common = {
  manifest: {
    schemaVersion: 'mosquitoai_processed_hotspot_v1' as const,
    gridCount: 2, gistarCount: 40, lisaCount: 40, migrationCount: 20, exposureCount: 220,
    availableYears: [2022, 2023, 2024, 2025, 2026], availableQuarters: [1, 2, 3, 4] as const,
    gistarFiles: {}, lisaFiles: {}, migrationFile: 'migration.json', exposureFile: 'exposure.json', generatedFrom: {},
  },
  gridContext: {
    manifest: {
      regions: [
        { id: 'guangzhou' as const, label: '广州市', districtCode: null },
        { id: 'district-440104' as const, label: '越秀区', districtCode: '440104' },
        { id: 'district-440105' as const, label: '海珠区', districtCode: '440105' },
      ],
    },
    geometry: { type: 'FeatureCollection' as const, features: [] },
    features: baseFeatures,
  },
  migration: [
    {
      year: 2024, quarter: 1, risk_source: 'historical_reconstruction' as const,
      previous_risk_source: null, current_risk_source: 'historical_reconstruction' as const,
      transition_type: 'historical' as const, previous_year: null, previous_quarter: null,
      persistent_hotspot_count: 0, new_hotspot_count: 1, disappeared_hotspot_count: 0,
      hotspot_grid_count: 1, hotspot_area_km2: 0.98, hotspot_population: 1000,
      centroid_lon: 113.1, centroid_lat: 23.1, weighted_centroid_lon: 113.1,
      weighted_centroid_lat: 23.1, centroid_migration_distance_km: null,
      centroid_semantics: '风险热点空间重心变化', hotspot_definition: 'gistar_hotspot_95_99_v1',
    },
  ] satisfies ProcessedHotspotMigration[],
  exposure: [
    {
      year: 2024, quarter: 1, risk_source: 'historical_reconstruction' as const,
      district: '越秀区', district_code: '440104', district_grid_count: 1,
      hotspot_grid_count: 1, hotspot_area_km2: 0.98, hotspot_population: 1000,
      hotspot_definition: 'gistar_hotspot_95_99_v1', hotspot_school_count: 1,
      hotspot_hospital_count: 2, hotspot_park_count: 3, hotspot_market_count: 4,
      hotspot_square_count: 5, hotspot_poi_total: 15,
    },
    {
      year: 2024, quarter: 1, risk_source: 'historical_reconstruction' as const,
      district: '海珠区', district_code: '440105', district_grid_count: 1,
      hotspot_grid_count: 0, hotspot_area_km2: 0, hotspot_population: 0,
      hotspot_definition: 'gistar_hotspot_95_99_v1', hotspot_school_count: 0,
      hotspot_hospital_count: 0, hotspot_park_count: 0, hotspot_market_count: 0,
      hotspot_square_count: 0, hotspot_poi_total: 0,
    },
  ] satisfies ProcessedHotspotExposure[],
}

describe('processedHotspotMapper', () => {
  it('把热点地图的区县图层登记为正式区县边界而不是区县标注', () => {
    const page = createProcessedHotspotPage(
      { ...common, mode: 'gi-star', records: [] },
      { regionId: 'guangzhou', quarterId: '2024-Q1', analysisMode: 'gi-star' },
    )
    const districtLayer = page.map.layerGroups
      .flatMap((group) => group.layers)
      .find((layer) => layer.label === '区县边界')

    expect(districtLayer).toMatchObject({
      id: 'hotspot:districts',
      label: '区县边界',
      kind: 'label',
    })
  })

  it('Gi* 只把 H95 与 H99 计入正式热点并按区县筛选', () => {
    const dataset: ProcessedHotspotDataset = {
      ...common,
      mode: 'gi-star',
      records: [
        { year: 2024, quarter: 1, grid_id: 'R001_C001', risk_source: 'historical_reconstruction', risk_value: 3, gi_zscore: 2.8, gi_pvalue: 0.005, hotspot_class: 'hotspot_99', gistar_method: 'getis_ord_gistar_normal_v1', weights_method: 'queen_contiguity_grid_row_col_v1' },
        { year: 2024, quarter: 1, grid_id: 'R001_C002', risk_source: 'historical_reconstruction', risk_value: 2, gi_zscore: 1.8, gi_pvalue: 0.08, hotspot_class: 'hotspot_90', gistar_method: 'getis_ord_gistar_normal_v1', weights_method: 'queen_contiguity_grid_row_col_v1' },
      ],
    }
    const page = createProcessedHotspotPage(dataset, {
      regionId: 'guangzhou', quarterId: '2024-Q1', analysisMode: 'gi-star',
    })
    expect(page.metrics.find((item) => item.id === 'significant-hotspots')?.value).toBe('1')
    expect(page.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(2)
    expect(page.grids[0]).toMatchObject({ analysisMode: 'gi-star', giClass: 'hotspot_99' })
    expect(page.grids[0]?.lisaCluster).toBeUndefined()
  })

  it('LISA 使用 HH/LL/HL/LH/NS 独立字段，不串入 Gi* 详情', () => {
    const dataset: ProcessedHotspotDataset = {
      ...common,
      mode: 'lisa',
      records: [
        { year: 2024, quarter: 1, grid_id: 'R001_C001', risk_source: 'historical_reconstruction', risk_value: 3, local_moran_i: 0.8, lisa_pvalue: 0.01, lisa_zscore: 2.1, lisa_quadrant: 1, lisa_cluster: 'HH', lisa_permutations: 999, random_seed: 2026, lisa_method: 'local_moran_permutation_v1', weights_method: 'queen_contiguity_grid_row_col_v1' },
        { year: 2024, quarter: 1, grid_id: 'R001_C002', risk_source: 'historical_reconstruction', risk_value: 2, local_moran_i: 0.2, lisa_pvalue: 0.2, lisa_zscore: 0.5, lisa_quadrant: 2, lisa_cluster: 'NS', lisa_permutations: 999, random_seed: 2026, lisa_method: 'local_moran_permutation_v1', weights_method: 'queen_contiguity_grid_row_col_v1' },
      ],
    }
    const page = createProcessedHotspotPage(dataset, {
      regionId: 'guangzhou', quarterId: '2024-Q1', analysisMode: 'lisa',
    })
    expect(page.metrics.find((item) => item.id === 'lisa-hh')?.value).toBe('1')
    expect(page.grids[0]).toMatchObject({ analysisMode: 'lisa', lisaCluster: 'HH' })
    expect(page.grids[0]?.giClass).toBeUndefined()
  })
})
