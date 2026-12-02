import { describe, expect, it, vi } from 'vitest'
import {
  createProcessedMicrohabitatRepository,
  type ProcessedMicrohabitatGridContextLoader,
} from './processedMicrohabitatRepository'

const compact = (columns: string[], rows: unknown[][]) => ({ columns, rows })

describe('processedMicrohabitatRepository', () => {
  it('只加载当前归因季度和当前历史热点时间片，并缓存静态资产', async () => {
    const payloads: Record<string, unknown> = {
      '/microhabitat/manifest.json': {
        schemaVersion: 'mosquitoai_processed_microhabitat_v1',
        gridCount: 1,
        globalAttributionCount: 1,
        gridAttributionCount: 1,
        profileCount: 1,
        districtSummaryCount: 12,
        hotspotComparisonCount: 12,
        availableQuarters: [1, 2, 3, 4],
        hotspotYears: [2022, 2023, 2024, 2025],
        globalAttributionFiles: { '1': 'global-attribution/q1.json' },
        gridAttributionFiles: { '1': 'grid-attribution/q1.json' },
        hotspotComparisonFiles: { '2025-Q2': 'hotspot-comparison/2025-q2.json' },
        profileFile: 'microhabitat-profile.json',
        districtSummaryFile: 'district-summary.json',
        metadataFile: 'model-metadata.json',
        annualDominantDriverCount: 1,
        annualDominantDriverFile: 'dominant-driver-rmax-annual.json',
        generatedFrom: {},
      },
      '/microhabitat/global-attribution/q1.json': compact(
        ['quarter', 'feature_name', 'feature_group', 'mean_abs_shap', 'mean_shap', 'rank'],
        [[1, 'temperature_squared', 'climate', 0.3, -0.2, 1]],
      ),
      '/microhabitat/grid-attribution/q1.json': compact(
        ['quarter', 'grid_id', 'feature_name', 'feature_group', 'feature_value', 'shap_value', 'is_out_of_training_domain'],
        [[1, 'R001_C001', 'temperature_squared', 'climate', 400, -0.2, true]],
      ),
      '/microhabitat/microhabitat-profile.json': compact(
        ['grid_id', 'district', 'ground_impervious'],
        [['R001_C001', '越秀区', 30]],
      ),
      '/microhabitat/district-summary.json': compact(
        ['district', 'feature_name', 'mean'],
        [['越秀区', 'ground_impervious', 25]],
      ),
      '/microhabitat/hotspot-comparison/2025-q2.json': compact(
        ['year', 'quarter', 'risk_source', 'feature_name', 'hotspot_mean', 'non_hotspot_mean', 'difference'],
        [[2025, 2, 'historical_reconstruction', 'ground_impervious', 28, 24, 4]],
      ),
      '/microhabitat/model-metadata.json': compact(
        ['quarter', 'model_version', 'output_scale', 'time_scope'],
        [[1, 'environment_tweedie_shap_v1', 'log_link', 'Q1-Q4 pooled across 2022-2025 observed monitoring; no year-specific SHAP models']],
      ),
      '/microhabitat/dominant-driver-rmax-annual.json': compact(
        ['grid_id', 'driver', 'shap_value', 'strength', 'wgs84_lon', 'wgs84_lat'],
        [['R001_C001', 'temperature_precipitation', 0.2, 0.2, 113.1, 23.1]],
      ),
    }
    const jsonLoader = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const gridContextLoader = vi.fn<ProcessedMicrohabitatGridContextLoader>(async () => ({
      manifest: { regions: [{ id: 'guangzhou' as const, label: '广州市', districtCode: null }] },
      geometry: { type: 'FeatureCollection' as const, features: [] },
      features: [],
    }))
    const repository = createProcessedMicrohabitatRepository(
      '/microhabitat/manifest.json',
      jsonLoader,
      gridContextLoader,
    )

    const first = await repository.loadDataset(1, 2025, 2)
    const second = await repository.loadDataset(1, 2025, 2)

    expect(first.localAttribution[0]).toMatchObject({
      grid_id: 'R001_C001',
      shap_value: -0.2,
      is_out_of_training_domain: true,
    })
    expect(first.hotspotComparison[0]).toMatchObject({ year: 2025, quarter: 2 })
    expect(first.annualDominantDrivers).toEqual([expect.objectContaining({
      grid_id: 'R001_C001', driver: 'temperature_precipitation', strength: 0.2,
    })])
    expect(second).toEqual(first)
    expect(jsonLoader).toHaveBeenCalledTimes(8)
    expect(gridContextLoader).toHaveBeenCalledTimes(2)
  })

  it('2026 风险展望只加载静态画像与网格上下文，不请求 SHAP 和历史热点分片', async () => {
    const payloads: Record<string, unknown> = {
      '/microhabitat/manifest.json': {
        schemaVersion: 'mosquitoai_processed_microhabitat_v1',
        gridCount: 1,
        globalAttributionCount: 1,
        gridAttributionCount: 1,
        profileCount: 1,
        districtSummaryCount: 12,
        hotspotComparisonCount: 12,
        availableQuarters: [1, 2, 3, 4],
        hotspotYears: [2022, 2023, 2024, 2025],
        globalAttributionFiles: { '1': 'global-attribution/q1.json' },
        gridAttributionFiles: { '1': 'grid-attribution/q1.json' },
        hotspotComparisonFiles: { '2025-Q2': 'hotspot-comparison/2025-q2.json' },
        profileFile: 'microhabitat-profile.json',
        districtSummaryFile: 'district-summary.json',
        metadataFile: 'model-metadata.json',
        annualDominantDriverCount: 1,
        annualDominantDriverFile: 'dominant-driver-rmax-annual.json',
        generatedFrom: {},
      },
      '/microhabitat/microhabitat-profile.json': compact(
        ['grid_id', 'district', 'ground_impervious'],
        [['R001_C001', '越秀区', 30]],
      ),
      '/microhabitat/district-summary.json': compact(
        ['district', 'feature_name', 'mean'],
        [['越秀区', 'ground_impervious', 25]],
      ),
      '/microhabitat/dominant-driver-rmax-annual.json': compact(
        ['grid_id', 'driver', 'shap_value', 'strength', 'wgs84_lon', 'wgs84_lat'],
        [['R001_C001', 'temperature_precipitation', 0.2, 0.2, 113.1, 23.1]],
      ),
    }
    const jsonLoader = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const gridContextLoader = vi.fn<ProcessedMicrohabitatGridContextLoader>(async () => ({
      manifest: { regions: [{ id: 'guangzhou' as const, label: '广州市', districtCode: null }] },
      geometry: { type: 'FeatureCollection' as const, features: [] },
      features: [],
    }))
    const repository = createProcessedMicrohabitatRepository(
      '/microhabitat/manifest.json',
      jsonLoader,
      gridContextLoader,
    )

    const result = await repository.loadDataset(1, 2026, 2, false)

    expect(result.globalAttribution).toEqual([])
    expect(result.localAttribution).toEqual([])
    expect(result.hotspotComparison).toEqual([])
    expect(result.metadata).toEqual([])
    expect(result.annualDominantDrivers).toHaveLength(1)
    expect(jsonLoader.mock.calls.map(([url]) => url)).toEqual([
      '/microhabitat/manifest.json',
      '/microhabitat/microhabitat-profile.json',
      '/microhabitat/district-summary.json',
      '/microhabitat/dominant-driver-rmax-annual.json',
    ])
  })
})
