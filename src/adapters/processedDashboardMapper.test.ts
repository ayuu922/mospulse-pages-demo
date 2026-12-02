import { describe, expect, it } from 'vitest'
import type { ProcessedDashboardDataset } from '@/types/processedDashboard'
import type { ProcessedGridFeature } from '@/types/processedRisk'
import { createProcessedDashboardPage } from './processedDashboardMapper'

const baseFeatures: ProcessedGridFeature[] = [
  ['R001_C001', '越秀区', '440104'],
  ['R001_C002', '越秀区', '440104'],
  ['R002_C001', '海珠区', '440105'],
].map(([gridId, district, districtCode], index) => ({
  grid_id: gridId!, quarter: 2, grid_row: index < 2 ? 1 : 2, grid_col: index === 1 ? 2 : 1,
  wgs84_lon: 113.2 + index * 0.01, wgs84_lat: 23.1 - index * 0.01,
  district: district!, district_code: districtCode!, area_km2: 1,
  temperature: 25, relative_humidity: 75, precipitation: 120, fvc: 55,
  population_count: 1000, population_density_km2: 1000,
  ground_impervious: 1, ground_permeable: 1, infrastructure_light: 1, shelters: 1,
  structure_general: 1, structure_high_risk: 1, vegetation_high: 1, vegetation_low: 1,
  waste_containers: 1, water_accumulated: 1, water_artificial: 1, water_natural: 1,
  road_length_km: 1, road_density_km2: 1, access_distance_m: 100, access_cost: 0.03,
  poi_school_count: 1, poi_hospital_count: 1, poi_park_count: 1, poi_market_count: 1,
  poi_square_count: 1, poi_total_count: 5,
}))

function createDataset(year = 2025): ProcessedDashboardDataset {
  const scores = [4, 2, 1]
  const riskRecords = baseFeatures.map((feature, index) => ({
    year,
    quarter: 2 as const,
    grid_row: feature.grid_row,
    grid_col: feature.grid_col,
    grid_id: feature.grid_id,
    wgs84_lon: feature.wgs84_lon,
    wgs84_lat: feature.wgs84_lat,
    risk_score_reconstructed: scores[index]!,
    risk_level_code: ([4, 2, 1] as const)[index]!,
    risk_level: ['Ⅳ', 'Ⅱ', 'Ⅰ'][index]!,
    risk_level_name: ['高度风险', '低度风险', '达标'][index]!,
    risk_source: 'historical_reconstruction' as const,
    value_source: 'observed' as const,
    classification_version: 'gzcdc_rmax_v1' as const,
    reconstruction_version: 'monitoring_constrained_reconstruction_v1' as const,
  }))
  const futureRecords = baseFeatures.map((feature, index) => ({
    year: 2026 as const,
    quarter: 2 as const,
    grid_row: feature.grid_row,
    grid_col: feature.grid_col,
    grid_id: feature.grid_id,
    wgs84_lon: feature.wgs84_lon,
    wgs84_lat: feature.wgs84_lat,
    risk_score_outlook: scores[index]!,
    risk_level_code: ([4, 2, 1] as const)[index]!,
    risk_level: ['Ⅳ', 'Ⅱ', 'Ⅰ'][index]!,
    risk_level_name: ['高度风险', '低度风险', '达标'][index]!,
    risk_source: 'future_outlook' as const,
    classification_version: 'gzcdc_rmax_v1' as const,
    model_version: 'future_historical_median_v1' as const,
  }))
  const manifest = {
    regions: [
      { id: 'guangzhou', label: '广州市', districtCode: null },
      { id: 'district-440104', label: '越秀区', districtCode: '440104' },
      { id: 'district-440105', label: '海珠区', districtCode: '440105' },
    ],
  }
  const yearRecords = Object.fromEntries([1, 2, 3, 4].map((quarter) => [quarter,
    (year === 2026 ? futureRecords : riskRecords).map((record, index) => ({
      ...record,
      quarter,
      ...(year === 2026
        ? { risk_score_outlook: scores[index]! + quarter / 10 }
        : { risk_score_reconstructed: scores[index]! + quarter / 10 }),
    })),
  ]))
  const risk = year === 2026
    ? {
        mode: 'future-outlook', manifest, geometry: { type: 'FeatureCollection', features: baseFeatures.map((feature) => ({ id: feature.grid_id, geometry: { type: 'Polygon', coordinates: [] } })) },
        features: baseFeatures, outlooks: futureRecords, yearOutlooks: yearRecords,
      }
    : {
        mode: 'historical-reconstruction', manifest, geometry: { type: 'FeatureCollection', features: baseFeatures.map((feature) => ({ id: feature.grid_id, geometry: { type: 'Polygon', coordinates: [] } })) },
        features: baseFeatures, reconstructions: riskRecords, yearReconstructions: yearRecords,
      }
  const hotspotRecords = baseFeatures.map((feature, index) => ({
    year, quarter: 2, grid_id: feature.grid_id,
    risk_source: year === 2026 ? 'future_outlook' : 'historical_reconstruction',
    risk_value: scores[index]!, gi_zscore: index === 0 ? 2.5 : 0,
    gi_pvalue: index === 0 ? 0.01 : 1,
    hotspot_class: index === 0 ? 'hotspot_95' : 'not_significant',
    gistar_method: 'esda.G_Local', weights_method: 'queen',
  }))
  const exposure = [
    ['越秀区', '440104', 1, 500],
    ['海珠区', '440105', 0, 0],
  ].map(([district, code, hotspotCount, population]) => ({
    year, quarter: 2, risk_source: year === 2026 ? 'future_outlook' : 'historical_reconstruction',
    district, district_code: code, district_grid_count: district === '越秀区' ? 2 : 1,
    hotspot_grid_count: hotspotCount, hotspot_area_km2: hotspotCount,
    hotspot_population: population, hotspot_definition: 'H95 + H99',
    hotspot_school_count: hotspotCount, hotspot_hospital_count: 0, hotspot_park_count: 0,
    hotspot_market_count: 0, hotspot_square_count: 0, hotspot_poi_total: hotspotCount,
  }))
  const decisionRecords = baseFeatures.map((feature, index) => ({
    year, quarter: 2, grid_id: feature.grid_id, district: feature.district,
    district_code: feature.district_code, risk_value: scores[index]!,
    risk_level_code: ([4, 2, 1] as const)[index]!,
    risk_source: year === 2026 ? 'future_outlook' : 'historical_reconstruction',
    value_source: year === 2026 ? null : 'observed',
    hotspot_class: index === 0 ? 'hotspot_95' : 'not_significant',
    is_formal_hotspot: index === 0,
    persistence_status: index === 0 ? 'persistent' : 'other',
    competition_rank: index + 1,
    recommendation: {
      decision_priority: {
        key: index === 0 ? 'high_priority_inspection' : index === 1 ? 'priority_inspection' : 'routine_attention',
        label: index === 0 ? '高优先级核查' : index === 1 ? '优先核查' : '常规关注',
      },
      recommended_actions: index === 0
        ? [{ action_id: 'ACTION_VERIFY_FIELD_RISK', title: '核实现场风险' }]
        : [],
    },
  }))
  return {
    risk: risk as unknown as ProcessedDashboardDataset['risk'],
    hotspot: {
      mode: 'gi-star', records: hotspotRecords, exposure,
      migration: [], gridContext: { manifest, geometry: risk.geometry, features: baseFeatures },
    } as unknown as ProcessedDashboardDataset['hotspot'],
    decision: { records: decisionRecords } as ProcessedDashboardDataset['decision'],
  }
}

describe('processedDashboardMapper', () => {
  it('creates historical KPIs, map contract, district ranking, trend and deterministic insight', () => {
    const page = createProcessedDashboardPage(createDataset(), {
      year: 2025, quarter: 2, regionId: 'guangzhou', gridId: 'R001_C002',
    })

    expect(page.periodType).toBe('historical_reconstruction')
    expect(page.kpis).toEqual({
      highRiskGridCount: 1,
      persistentHotspotCount: 1,
      formalHotspotExposedPopulation: 500,
      meanRiskScore: 7 / 3,
    })
    expect(page.map.grids).toHaveLength(3)
    expect(page.map.grids[0]).toMatchObject({
      gridId: 'R001_C001', formalHotspot: true, gistarClass: 'hotspot_95',
      candidatePriority: 'high_priority_inspection',
    })
    expect(page.map.selectedGridId).toBe('R001_C002')
    expect(page.ranking[0]).toMatchObject({ districtName: '越秀区', formalHotspotCount: 1 })
    expect(page.ranking[0]).not.toHaveProperty('score')
    expect(page.trend.map((point) => point.quarter)).toEqual([1, 2, 3, 4])
    expect(page.trend[0]?.meanRiskScore).toBeCloseTo(2.4333, 3)
    expect(page.insight).toMatchObject({
      priorityGridCount: 1,
      highPriorityGridCount: 1,
      topCandidateGridId: 'R001_C001',
      topCandidatePriority: 'high_priority_inspection',
      recommendedActionTitles: ['核实现场风险'],
    })
    expect(`${page.insight.summary} ${page.insight.evidence}`).not.toMatch(
      /Decision Facts|Structured Recommendation|Root|DeepSeek/i,
    )
  })

  it('filters city data by the official district code', () => {
    const page = createProcessedDashboardPage(createDataset(), {
      year: 2025, quarter: 2, regionId: 'district-440104',
    })

    expect(page.map.grids.map((grid) => grid.gridId)).toEqual(['R001_C001', 'R001_C002'])
    expect(page.map.geometry.features).toHaveLength(2)
    expect(page.kpis.meanRiskScore).toBe(3)
    expect(page.ranking).toHaveLength(1)
  })

  it('uses future outlook semantics in 2026 without exposing attribution or SHAP', () => {
    const page = createProcessedDashboardPage(createDataset(2026), {
      year: 2026, quarter: 2, regionId: 'guangzhou',
    })
    const serialized = JSON.stringify(page)

    expect(page.periodType).toBe('future_outlook')
    expect(page.periodLabel).toContain('2026风险展望')
    expect(page.sourceNote).toContain('预防性部署')
    expect(page.sourceNote).toContain('现场监测确认')
    expect(serialized).not.toMatch(/SHAP|环境归因|已发生|实际处置/)
  })
})
