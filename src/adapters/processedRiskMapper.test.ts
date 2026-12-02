import { describe, expect, it } from 'vitest'
import {
  createProcessedGridDetail,
  createProcessedRiskForecastPage,
} from './processedRiskMapper'
import type {
  ProcessedFutureRiskDataset,
  ProcessedHistoricalRiskDataset,
  ProcessedMonitoringRiskDataset,
} from '@/types/processedRisk'

function createDataset(): ProcessedMonitoringRiskDataset {
  const grids = [
    ['R001_C001', 1, 1, '越秀区', '440104'],
    ['R001_C002', 1, 2, '越秀区', '440104'],
    ['R001_C003', 1, 3, '越秀区', '440104'],
    ['R002_C001', 2, 1, '海珠区', '440105'],
    ['R002_C002', 2, 2, '海珠区', '440105'],
  ] as const
  const features = grids.map(([gridId, row, column, district, districtCode], index) => ({
    grid_id: gridId,
    quarter: 1 as const,
    grid_row: row,
    grid_col: column,
    wgs84_lon: 113.2 + column * 0.01,
    wgs84_lat: 23.2 - row * 0.01,
    district,
    district_code: districtCode,
    area_km2: 0.98,
    temperature: 20 + index,
    relative_humidity: 70,
    precipitation: 100,
    fvc: 50,
    population_count: 1000 + index,
    population_density_km2: 1020 + index,
    ground_impervious: 10,
    ground_permeable: 11,
    infrastructure_light: 12,
    shelters: 13,
    structure_general: 14,
    structure_high_risk: 15,
    vegetation_high: 16,
    vegetation_low: 17,
    waste_containers: 18,
    water_accumulated: 19,
    water_artificial: 20,
    water_natural: 21,
    road_length_km: 2,
    road_density_km2: 2.04,
    access_distance_m: 300,
    access_cost: 0.1,
    poi_school_count: 1,
    poi_hospital_count: 2,
    poi_park_count: 3,
    poi_market_count: 4,
    poi_square_count: 5,
    poi_total_count: 15,
  }))
  const observations = [1, 2, 3, 4].map((riskScore, index) => ({
    year: 2025,
    quarter: 1 as const,
    grid_row: grids[index]?.[1] ?? 1,
    grid_col: grids[index]?.[2] ?? 1,
    grid_id: grids[index]?.[0] ?? 'R001_C001',
    district: grids[index]?.[3] ?? '越秀区',
    district_code: grids[index]?.[4] ?? '440104',
    bi: riskScore * 5,
    moi: riskScore * 4,
    ssi: riskScore * 0.5,
    adi: riskScore * 2,
    risk_score_max: riskScore,
    risk_level_code: riskScore as 1 | 2 | 3 | 4,
    risk_level: ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'][index] ?? 'Ⅰ',
    risk_level_name: ['达标', '低度风险', '中度风险', '高度风险'][index] ?? '达标',
    classification_version: 'gzcdc_rmax_v1' as const,
    point_count: index + 1,
  }))

  return {
    mode: 'monitoring',
    manifest: {
      schemaVersion: 'mosquitoai_processed_risk_v4',
      classificationVersion: 'gzcdc_rmax_v1',
      reconstructionVersion: 'monitoring_constrained_reconstruction_v1',
      outlookModelVersion: 'future_historical_median_v1',
      gridCount: 5,
      observationCount: 4,
      historicalReconstructionCount: 20,
      reconstructionObservedCount: 4,
      reconstructionSpatialEstimationCount: 16,
      futureOutlookCount: 20,
      availableYears: [2022, 2023, 2024, 2025],
      futureOutlookYears: [2026],
      availableQuarters: [1, 2, 3, 4],
      regions: [
        { id: 'guangzhou', label: '广州市', districtCode: null },
        { id: 'district-440104', label: '越秀区', districtCode: '440104' },
        { id: 'district-440105', label: '海珠区', districtCode: '440105' },
      ],
      geometryFile: 'grid-base.geojson',
      featureFiles: { 1: 'q1.json', 2: 'q2.json', 3: 'q3.json', 4: 'q4.json' },
      observationFiles: {},
      historicalReconstructionFiles: {},
      futureOutlookFiles: {},
      fieldMetadata: [
        {
          dataset: 'grid_features',
          field: 'population_count',
          unit: 'person/grid',
          temporalRole: 'static_snapshot',
          description: '人口总数',
          baselineStartYear: null,
          baselineEndYear: null,
          referenceYear: 2023,
          methodOrVersion: null,
          notes: null,
        },
      ],
      generatedFrom: {},
    },
    geometry: {
      type: 'FeatureCollection',
      features: features.map((feature) => ({
        type: 'Feature',
        id: feature.grid_id,
        properties: { grid_id: feature.grid_id },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [feature.wgs84_lon - 0.004, feature.wgs84_lat - 0.004],
            [feature.wgs84_lon + 0.004, feature.wgs84_lat - 0.004],
            [feature.wgs84_lon + 0.004, feature.wgs84_lat + 0.004],
            [feature.wgs84_lon - 0.004, feature.wgs84_lat + 0.004],
            [feature.wgs84_lon - 0.004, feature.wgs84_lat - 0.004],
          ]],
        },
      })),
    },
    features,
    observations,
    yearObservations: {
      1: observations,
      2: [],
      3: [],
      4: [],
    },
  }
}

function createHistoricalDataset(): ProcessedHistoricalRiskDataset {
  const monitoring = createDataset()
  const scores = [0.8, 1.5, 2.6, 3, 4.2]
  const reconstructions = monitoring.features.map((feature, index) => ({
    year: 2025,
    quarter: 1 as const,
    grid_row: feature.grid_row,
    grid_col: feature.grid_col,
    grid_id: feature.grid_id,
    wgs84_lon: feature.wgs84_lon,
    wgs84_lat: feature.wgs84_lat,
    risk_score_reconstructed: scores[index]!,
    risk_level_code: ([1, 2, 3, 3, 4] as const)[index]!,
    risk_level: ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅲ', 'Ⅳ'][index]!,
    risk_level_name: ['达标', '低度风险', '中度风险', '中度风险', '高度风险'][index]!,
    classification_version: 'gzcdc_rmax_v1' as const,
    risk_source: 'historical_reconstruction' as const,
    value_source: index === 4 ? 'spatial_estimation' as const : 'observed' as const,
    reconstruction_version: 'monitoring_constrained_reconstruction_v1' as const,
  }))
  return {
    mode: 'historical-reconstruction',
    manifest: monitoring.manifest,
    geometry: monitoring.geometry,
    features: monitoring.features,
    reconstructions,
    yearReconstructions: { 1: reconstructions, 2: [], 3: [], 4: [] },
  }
}

function createFutureDataset(): ProcessedFutureRiskDataset {
  const monitoring = createDataset()
  const scores = [1, 2, 3, 3.2, 0.4]
  const outlooks = monitoring.features.map((feature, index) => ({
    year: 2026 as const,
    quarter: 1 as const,
    grid_row: feature.grid_row,
    grid_col: feature.grid_col,
    grid_id: feature.grid_id,
    wgs84_lon: feature.wgs84_lon,
    wgs84_lat: feature.wgs84_lat,
    risk_score_outlook: scores[index]!,
    risk_level_code: ([1, 2, 3, 4, 1] as const)[index]!,
    risk_level: ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅰ'][index]!,
    risk_level_name: ['达标', '低度风险', '中度风险', '高度风险', '达标'][index]!,
    classification_version: 'gzcdc_rmax_v1' as const,
    risk_source: 'future_outlook' as const,
    model_version: 'future_historical_median_v1' as const,
  }))
  return {
    mode: 'future-outlook',
    manifest: {
      ...monitoring.manifest,
      schemaVersion: 'mosquitoai_processed_risk_v4',
      outlookModelVersion: 'future_historical_median_v1',
      futureOutlookCount: 20,
      futureOutlookYears: [2026],
      futureOutlookFiles: {},
    },
    geometry: monitoring.geometry,
    features: monitoring.features,
    outlooks,
    yearOutlooks: { 1: outlooks, 2: [], 3: [], 4: [] },
  }
}

describe('processedRiskMapper', () => {
  it('使用有效观测网格作为风险统计分母，并保留无监测网格', () => {
    const page = createProcessedRiskForecastPage(createDataset(), {
      regionId: 'guangzhou',
      quarterId: '2025-Q1',
      displayMode: 'risk-level',
    })

    expect(page.map.grids).toHaveLength(5)
    expect(page.metrics.find((item) => item.id === 'average-rmax')?.value).toBe('2.50')
    expect(page.metrics.find((item) => item.id === 'observed-grids')?.value).toBe('4')
    expect(page.distribution.map((item) => item.value)).toEqual([1, 1, 1, 1])
    expect(page.trend.map((item) => item.value)).toEqual([2.5, null, null, null])

    const noDataCell = page.map.grids.find((cell) => cell.id === 'R002_C002')
    expect(noDataCell?.riskLevel).toBeUndefined()
    expect(noDataCell?.value).toBeUndefined()
    expect(noDataCell?.tooltip.some((item) => item.value === '暂无监测结果')).toBe(true)
  })

  it('按 grid_base 派生的区县编码筛选几何、网格和统计', () => {
    const page = createProcessedRiskForecastPage(createDataset(), {
      regionId: 'district-440104',
      quarterId: '2025-Q1',
      displayMode: 'risk-level',
    })

    expect(page.map.grids.map((cell) => cell.id)).toEqual([
      'R001_C001',
      'R001_C002',
      'R001_C003',
    ])
    expect(page.map.geometry?.features).toHaveLength(3)
    expect(page.metrics.find((item) => item.id === 'observed-grids')?.value).toBe('3')
  })

  it('网格详情区分观测字段、季度气候字段和静态快照字段', () => {
    const dataset = createDataset()
    const detail = createProcessedGridDetail(
      dataset.features[0]!,
      dataset.observations[0]!,
      2025,
      1,
    )
    const text = detail.groups.flatMap((group) => [group.title, ...group.items.map((item) => item.label)]).join(' ')

    expect(text).toContain('BI')
    expect(text).toContain('12 类街景微生境')
    expect(text).toContain('静态/快照特征')
    expect(text).not.toContain('季度变化')
  })

  it('无观测详情显示空风险而不是零或低风险', () => {
    const dataset = createDataset()
    const detail = createProcessedGridDetail(dataset.features[4]!, null, 2025, 1)

    expect(detail.badges[0]?.label).toBe('暂无监测结果')
    expect(
      detail.groups.flatMap((group) => group.items).find((item) => item.id === 'rmax')?.value,
    ).toBe('—')
  })

  it('拒绝与 gzcdc_rmax_v1 不一致的源分类版本', () => {
    const dataset = createDataset()
    dataset.observations[0] = {
      ...dataset.observations[0]!,
      classification_version: 'legacy_demo' as 'gzcdc_rmax_v1',
    }

    expect(() =>
      createProcessedRiskForecastPage(dataset, {
        regionId: 'guangzhou',
        quarterId: '2025-Q1',
      }),
    ).toThrow(/classification_version/)
  })

  it('历史重建以当前区域全部网格为统计分母且不产生灰色无数据格', () => {
    const page = createProcessedRiskForecastPage(createHistoricalDataset(), {
      regionId: 'guangzhou',
      quarterId: '2025-Q1',
      displayMode: 'risk-level',
      dataMode: 'historical-reconstruction',
    })

    expect(page.map.grids).toHaveLength(5)
    expect(page.map.grids.every((cell) => cell.riskLevel !== undefined)).toBe(true)
    expect(page.metrics.find((item) => item.id === 'reconstructed-grids')?.value).toBe('5')
    expect(page.metrics.find((item) => item.id === 'attention-grids')?.value).toBe('4')
    expect(page.distribution.map((item) => item.value)).toEqual([1, 1, 2, 1])
    expect(page.topRegions[0]?.name).toBe('R002_C002')
    expect(page.map.legend.items.some((item) => item.id === 'no-observation')).toBe(false)
  })

  it('历史重建区县筛选、季度趋势与详情特征保持同一模式上下文', () => {
    const dataset = createHistoricalDataset()
    const page = createProcessedRiskForecastPage(dataset, {
      regionId: 'district-440104',
      quarterId: '2025-Q1',
      displayMode: 'rmax',
      dataMode: 'historical-reconstruction',
    })
    const detail = createProcessedGridDetail(
      dataset.features[0]!,
      dataset.reconstructions[0]!,
      2025,
      1,
      'historical-reconstruction',
    )

    expect(page.map.grids).toHaveLength(3)
    expect(page.trend).toEqual(expect.arrayContaining([{ quarterId: 'Q1', quarter: 'Q1', label: 'Q1', value: 1.633, forecast: false }]))
    expect(detail.groups.find((group) => group.id === 'reconstruction')?.title).toBe('历史风险重建')
    expect(
      detail.groups
        .find((group) => group.id === 'reconstruction')
        ?.items.find((item) => item.id === 'reconstruction-version')?.value,
    ).toBe('监测约束历史风险重建')
    expect(detail.groups.find((group) => group.id === 'streetview')).toBeDefined()
    expect(detail.groups.flatMap((group) => group.items).some((item) => item.label.includes('RMSE'))).toBe(false)
  })

  it('2026风险展望统一映射 risk_score_outlook 并使用全部区域网格统计', () => {
    const dataset = createFutureDataset()
    const page = createProcessedRiskForecastPage(dataset, {
      regionId: 'guangzhou',
      quarterId: '2026-Q1',
      displayMode: 'risk-level',
      dataMode: 'future-outlook',
    })

    expect(page.map.grids).toHaveLength(5)
    expect(page.map.grids.every((cell) => cell.riskLevel !== undefined)).toBe(true)
    expect(page.metrics.find((item) => item.id === 'outlook-grids')?.value).toBe('5')
    expect(page.metrics.find((item) => item.id === 'average-rmax')?.value).toBe('1.92')
    expect(page.metrics.find((item) => item.id === 'attention-grids')?.value).toBe('3')
    expect(page.distribution.map((item) => item.value)).toEqual([2, 1, 1, 1])
    expect(page.topRegions[0]?.name).toBe('R002_C001')
    expect(page.trend[0]?.forecast).toBe(true)
    expect(page.map.legend.items.some((item) => item.id === 'no-observation')).toBe(false)
  })

  it('2026风险展望详情显示展望值和方法名称但不展示验证指标', () => {
    const dataset = createFutureDataset()
    if (dataset.mode !== 'future-outlook') throw new Error('测试数据必须为风险展望模式')
    const detail = createProcessedGridDetail(
      dataset.features[0]!,
      dataset.outlooks[0]!,
      2026,
      1,
      'future-outlook',
    )
    const text = detail.groups
      .flatMap((group) => [group.title, ...group.items.flatMap((item) => [item.label, item.value])])
      .join(' ')

    expect(text).toContain('2026风险展望')
    expect(text).toContain('历史重建同季度中位数')
    expect(text).not.toMatch(/RMSE|MAE|R²|AUC|F1|置信度/)
  })
})
