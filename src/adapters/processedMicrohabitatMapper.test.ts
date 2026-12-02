import { describe, expect, it } from 'vitest'
import { createProcessedMicrohabitatPage } from './processedMicrohabitatMapper'
import type { ProcessedMicrohabitatDataset } from '@/types/processedMicrohabitat'
import type { ProcessedGridFeature } from '@/types/processedRisk'

const profileValues = {
  ground_impervious: 30,
  ground_permeable: 4,
  infrastructure_light: 0.1,
  shelters: 0.2,
  structure_general: 8,
  structure_high_risk: 0.5,
  vegetation_high: 20,
  vegetation_low: 5,
  waste_containers: 0.3,
  water_accumulated: 1.2,
  water_artificial: 0.4,
  water_natural: 0.6,
}

const baseFeature = (gridId: string, district: string, districtCode: string): ProcessedGridFeature => ({
  grid_id: gridId, quarter: 1, grid_row: 1, grid_col: gridId.endsWith('1') ? 1 : 2,
  wgs84_lon: 113.1, wgs84_lat: 23.1, district, district_code: districtCode, area_km2: 1,
  temperature: 20, relative_humidity: 70, precipitation: 100, fvc: 40,
  population_count: 1000, population_density_km2: 1000,
  ...profileValues,
  road_length_km: 1, road_density_km2: 1, access_distance_m: 300, access_cost: 0.1,
  poi_school_count: 1, poi_hospital_count: 1, poi_park_count: 1, poi_market_count: 1,
  poi_square_count: 1, poi_total_count: 5,
})

const microhabitatKeys = Object.keys(profileValues) as Array<keyof typeof profileValues>

function createDataset(): ProcessedMicrohabitatDataset {
  const features = [
    baseFeature('R001_C001', '越秀区', '440104'),
    baseFeature('R001_C002', '海珠区', '440105'),
  ]
  return {
    manifest: {
      schemaVersion: 'mosquitoai_processed_microhabitat_v1',
      gridCount: 2, globalAttributionCount: 2, gridAttributionCount: 4,
      profileCount: 2, districtSummaryCount: 24, hotspotComparisonCount: 12,
      availableQuarters: [1, 2, 3, 4], hotspotYears: [2022, 2023, 2024, 2025],
      globalAttributionFiles: {}, gridAttributionFiles: {}, hotspotComparisonFiles: {},
      profileFile: '', districtSummaryFile: '', metadataFile: '', generatedFrom: {},
    },
    gridContext: {
      manifest: {
        regions: [
          { id: 'guangzhou', label: '广州市', districtCode: null },
          { id: 'district-440104', label: '越秀区', districtCode: '440104' },
          { id: 'district-440105', label: '海珠区', districtCode: '440105' },
        ],
      },
      geometry: {
        type: 'FeatureCollection',
        features: [
          { id: 'R001_C001', geometry: { type: 'Polygon', coordinates: [] } },
          { id: 'R001_C002', geometry: { type: 'Polygon', coordinates: [] } },
        ],
      },
      features,
    },
    globalAttribution: [
      { quarter: 1, feature_name: 'population_density_km2', feature_group: 'population', mean_abs_shap: 0.2, mean_shap: 0.1, rank: 2, normalized_importance: 0.3, model_version: 'environment_tweedie_shap_v1', output_scale: 'log_link' },
      { quarter: 1, feature_name: 'temperature_squared', feature_group: 'climate', mean_abs_shap: 0.4, mean_shap: -0.2, rank: 1, normalized_importance: 0.6, model_version: 'environment_tweedie_shap_v1', output_scale: 'log_link' },
    ],
    localAttribution: [
      { quarter: 1, grid_id: 'R001_C001', feature_name: 'temperature_squared', feature_group: 'climate', feature_value: 400, shap_value: -0.42, base_value: -1, linear_predictor: -1.2, environment_model_prediction: 0.3, is_out_of_training_domain: true, model_version: 'environment_tweedie_shap_v1', target_definition: 'pooled_observed_rmax_quarter_mean', output_scale: 'log_link' },
      { quarter: 1, grid_id: 'R001_C001', feature_name: 'population_density_km2', feature_group: 'population', feature_value: 1000, shap_value: 0.31, base_value: -1, linear_predictor: -1.2, environment_model_prediction: 0.3, is_out_of_training_domain: true, model_version: 'environment_tweedie_shap_v1', target_definition: 'pooled_observed_rmax_quarter_mean', output_scale: 'log_link' },
      { quarter: 1, grid_id: 'R001_C002', feature_name: 'temperature_squared', feature_group: 'climate', feature_value: 420, shap_value: 0.1, base_value: -1, linear_predictor: -0.9, environment_model_prediction: 0.4, is_out_of_training_domain: false, model_version: 'environment_tweedie_shap_v1', target_definition: 'pooled_observed_rmax_quarter_mean', output_scale: 'log_link' },
      { quarter: 1, grid_id: 'R001_C002', feature_name: 'population_density_km2', feature_group: 'population', feature_value: 900, shap_value: -0.05, base_value: -1, linear_predictor: -0.9, environment_model_prediction: 0.4, is_out_of_training_domain: false, model_version: 'environment_tweedie_shap_v1', target_definition: 'pooled_observed_rmax_quarter_mean', output_scale: 'log_link' },
    ],
    annualDominantDrivers: [
      { grid_id: 'R001_C001', driver: 'temperature_precipitation', shap_value: 0.42, strength: 0.42, wgs84_lon: 113.1, wgs84_lat: 23.1 },
      { grid_id: 'R001_C002', driver: 'permeable_ground', shap_value: -0.2, strength: 0.2, wgs84_lon: 113.1, wgs84_lat: 23.1 },
    ],
    profiles: features.map((feature) => ({ grid_id: feature.grid_id, district: feature.district, ...profileValues })),
    districtSummary: ['越秀区', '海珠区'].flatMap((district) => microhabitatKeys.map((featureName) => ({
      district, feature_name: featureName, mean: profileValues[featureName] - 1,
      median: profileValues[featureName] - 1, p25: 0, p75: profileValues[featureName],
    }))),
    hotspotComparison: microhabitatKeys.map((featureName) => ({
      year: 2025, quarter: 2, risk_source: 'historical_reconstruction' as const,
      feature_name: featureName, hotspot_count: 10, non_hotspot_count: 100,
      hotspot_mean: profileValues[featureName] + 2, non_hotspot_mean: profileValues[featureName],
      difference: 2, relative_difference: 0.1,
      comparison_definition: 'Gi* hotspot_95 + hotspot_99 versus all other grids',
      interpretation_scope: 'historical_spatial_association_2022_2025_not_causality',
    })),
    metadata: [{
      quarter: 1, model_version: 'environment_tweedie_shap_v1',
      target_definition: 'pooled_observed_rmax_quarter_mean', output_scale: 'log_link',
      analysis_scope: 'historical_environment_attribution_2022_2025',
      time_scope: 'Q1-Q4 pooled across 2022-2025 observed monitoring; no year-specific SHAP models',
      importance_definition: 'mean_abs_shap = mean(abs(shap_value))',
      contribution_strength_definition: 'abs(shap_value)',
      direction_definition: 'sign is direction, not strength',
      derived_feature_interpretation: 'use separate dependence analysis',
    }],
  }
}

describe('processedMicrohabitatMapper', () => {
  it('使用全年 SHAP 六类主导驱动因素给有原始监测记录的网格分类着色', () => {
    const dataset = Object.assign(createDataset(), {
      annualDominantDrivers: [
        { grid_id: 'R001_C001', driver: 'temperature_precipitation', shap_value: 0.52 },
        { grid_id: 'R001_C002', driver: 'permeable_ground', shap_value: -0.31 },
      ],
    })

    const page = createProcessedMicrohabitatPage(dataset, {
      regionId: 'guangzhou', attributionQuarter: 1, hotspotYear: 2025, hotspotQuarter: 2,
    })

    const annualMap = (page as { annualMap?: typeof page.map }).annualMap

    expect(annualMap).toBeDefined()
    expect(annualMap?.grids).toHaveLength(2)
    expect(annualMap?.legend.title).toBe('主导驱动因素')
    expect(annualMap?.legend.items.map((item) => item.label)).toEqual([
      '温度×降水量', '人口密度', '轻型基础设施', '一般建筑结构', '植被覆盖度', '透水地面',
    ])
    expect(annualMap?.grids[0]).toMatchObject({
      fillColor: '#ef4444',
      value: { label: '主导驱动因素', value: '温度×降水量' },
    })
    expect(annualMap?.grids[0]?.tooltip).toContainEqual(
      expect.objectContaining({ id: 'dominant-driver', value: '温度×降水量' }),
    )
    expect(annualMap?.grids[1]?.fillColor).toBe('#a85d2b')
  })

  it('默认地图使用当前季度主导贡献特征，全年口径作为独立地图保留', () => {
    const page = createProcessedMicrohabitatPage(createDataset(), {
      regionId: 'guangzhou', attributionQuarter: 1, hotspotYear: 2025, hotspotQuarter: 2,
    })

    expect(page.map.legend.title).toBe('主导贡献特征')
    expect(page.map.legend.items.map((item) => item.label)).toContain('温度²')
    expect(page.map.grids).toHaveLength(2)
    expect(page.map.grids[0]).toMatchObject({
      fillColor: '#d25b52',
      value: { label: '主导贡献特征', value: '温度²' },
    })
    expect(page.map.grids[0]?.tooltip).toContainEqual(
      expect.objectContaining({ id: 'dominant-feature', value: '温度²' }),
    )
    expect((page as { annualMap?: typeof page.map }).annualMap?.legend.title).toBe('主导驱动因素')
  })

  it('季度变化后地图主导贡献特征随 Q1-Q4 归因数据切换', () => {
    const q2Dataset = createDataset()
    q2Dataset.localAttribution = q2Dataset.localAttribution.map((item) => ({
      ...item,
      quarter: 2,
      feature_name: item.grid_id === 'R001_C001' ? 'population_density_km2' : 'ground_permeable',
      shap_value: item.grid_id === 'R001_C001' ? 0.51 : -0.18,
    }))
    q2Dataset.globalAttribution = q2Dataset.globalAttribution.map((item) => ({ ...item, quarter: 2 }))
    q2Dataset.metadata = [{ ...q2Dataset.metadata[0]!, quarter: 2 }]

    const q1Page = createProcessedMicrohabitatPage(createDataset(), {
      regionId: 'guangzhou', attributionQuarter: 1, hotspotYear: 2025, hotspotQuarter: 2,
    })
    const q2Page = createProcessedMicrohabitatPage(q2Dataset, {
      regionId: 'guangzhou', attributionQuarter: 2, hotspotYear: 2025, hotspotQuarter: 2,
    })

    expect(q1Page.map.grids[0]?.value).toEqual({ label: '主导贡献特征', value: '温度²' })
    expect(q2Page.map.grids[0]).toMatchObject({
      fillColor: '#4d8cc4',
      value: { label: '主导贡献特征', value: '人口密度' },
    })
  })

  it('映射真实网格、mean_abs_shap 排名、局部方向、OOD 和未归一化 12 类画像', () => {
    const page = createProcessedMicrohabitatPage(createDataset(), {
      regionId: 'guangzhou', attributionQuarter: 1, hotspotYear: 2025, hotspotQuarter: 2,
    })

    expect(page.map.grids).toHaveLength(2)
    expect(page.map.geometry?.features).toHaveLength(2)
    expect(page.globalAttribution.map((item) => item.featureName)).toEqual([
      'temperature_squared', 'population_density_km2',
    ])
    expect(page.grids[0]?.localAttribution.map((item) => item.shapValue)).toEqual([-0.42, 0.31])
    expect(page.grids[0]?.localAttribution[0]).toMatchObject({
      strength: 0.42, direction: 'negative',
    })
    expect(page.grids[0]?.isOutOfTrainingDomain).toBe(true)
    expect(page.map.legend.items.map((item) => item.label)).not.toContain('超出训练范围')
    expect(page.map.grids[0]?.fillColor).toBe('#d25b52')
    expect(page.map.grids[0]?.tooltip.map((item) => item.label)).not.toContain('解释范围')
    expect(page.grids[0]?.profile).toHaveLength(12)
    expect(page.grids[0]?.profile.reduce((sum, item) => sum + item.value, 0)).not.toBe(100)
    expect(page.grids[0]?.districtComparison).toHaveLength(12)
    expect(page.hotspotComparison).toHaveLength(12)
    expect(page.hotspotComparisonPeriod).toBe('2025 Q2')
  })

  it('按正式 district_code 过滤区域，不把 SHAP 绑定到年份', () => {
    const page = createProcessedMicrohabitatPage(createDataset(), {
      regionId: 'district-440104', attributionQuarter: 1, hotspotYear: 2025, hotspotQuarter: 2,
    })

    expect(page.grids.map((grid) => grid.id)).toEqual(['R001_C001'])
    expect(page.attributionContext).toContain('2022—2025')
    expect(page.attributionContext).toContain('Q1')
    expect(page.attributionContext).not.toContain('2026')
  })

  it('2026 风险展望允许没有归因资产，只返回静态画像语义', () => {
    const dataset = createDataset()
    dataset.globalAttribution = []
    dataset.localAttribution = []
    dataset.hotspotComparison = []
    dataset.metadata = []

    const page = createProcessedMicrohabitatPage(dataset, {
      year: 2026,
      regionId: 'guangzhou', attributionQuarter: 2, hotspotYear: 2025, hotspotQuarter: 2,
    })

    expect(page.globalAttribution).toEqual([])
    expect(page.grids[0]?.localAttribution).toEqual([])
    expect(page.hotspotComparison).toEqual([])
    expect(page.attributionContext).toContain('2026')
    expect(page.methodBoundary).not.toContain('SHAP')
  })
})
