import { describe, expect, it, vi } from 'vitest'
import { createProcessedRiskRepository } from './processedRiskRepository'

const compact = (columns: string[], rows: unknown[][]) => ({ columns, rows })

describe('processedRiskRepository', () => {
  it('按季度和年份分片加载并缓存 manifest、几何、特征和四个季度观测', async () => {
    const payloads: Record<string, unknown> = {
      '/manifest.json': {
        schemaVersion: 'mosquitoai_processed_risk_v4',
        classificationVersion: 'gzcdc_rmax_v1',
        reconstructionVersion: 'monitoring_constrained_reconstruction_v1',
        outlookModelVersion: 'future_historical_median_v1',
        gridCount: 1,
        observationCount: 1,
        historicalReconstructionCount: 0,
        reconstructionObservedCount: 0,
        reconstructionSpatialEstimationCount: 0,
        futureOutlookCount: 0,
        availableYears: [2025],
        futureOutlookYears: [2026],
        availableQuarters: [1, 2, 3, 4],
        regions: [{ id: 'guangzhou', label: '广州市', districtCode: null }],
        geometryFile: 'grid.geojson',
        featureFiles: { 1: 'feature-q1.json', 2: 'feature-q2.json', 3: 'feature-q3.json', 4: 'feature-q4.json' },
        observationFiles: {
          '2025-Q1': 'obs-q1.json',
          '2025-Q2': 'obs-q2.json',
          '2025-Q3': 'obs-q3.json',
          '2025-Q4': 'obs-q4.json',
        },
        historicalReconstructionFiles: {},
        futureOutlookFiles: {},
        fieldMetadata: [],
        generatedFrom: {},
      },
      '/grid.geojson': { type: 'FeatureCollection', features: [] },
      '/feature-q1.json': compact(
        ['grid_id', 'quarter', 'grid_row', 'grid_col', 'district_code'],
        [['R001_C001', 1, 1, 1, '440104']],
      ),
      '/obs-q1.json': compact(
        ['year', 'quarter', 'grid_id', 'risk_score_max', 'classification_version'],
        [[2025, 1, 'R001_C001', 1, 'gzcdc_rmax_v1']],
      ),
      '/obs-q2.json': compact(['year', 'quarter', 'grid_id'], []),
      '/obs-q3.json': compact(['year', 'quarter', 'grid_id'], []),
      '/obs-q4.json': compact(['year', 'quarter', 'grid_id'], []),
    }
    const fetchJson = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const repository = createProcessedRiskRepository('/manifest.json', fetchJson)

    const first = await repository.loadForecastDataset(2025, 1)
    const second = await repository.loadForecastDataset(2025, 1)

    if (first.mode !== 'monitoring') throw new Error('默认应加载监测模式')
    expect(first.features[0]).toMatchObject({ grid_id: 'R001_C001', quarter: 1 })
    expect(first.observations[0]).toMatchObject({ risk_score_max: 1 })
    expect(second).toEqual(first)
    expect(fetchJson).toHaveBeenCalledTimes(7)
  })

  it('历史重建模式只加载同年份四个重建分片并保留来源边界', async () => {
    const payloads: Record<string, unknown> = {
      '/manifest.json': {
        schemaVersion: 'mosquitoai_processed_risk_v4',
        classificationVersion: 'gzcdc_rmax_v1',
        reconstructionVersion: 'monitoring_constrained_reconstruction_v1',
        outlookModelVersion: 'future_historical_median_v1',
        gridCount: 1,
        observationCount: 0,
        historicalReconstructionCount: 4,
        reconstructionObservedCount: 1,
        reconstructionSpatialEstimationCount: 3,
        futureOutlookCount: 0,
        availableYears: [2025],
        futureOutlookYears: [2026],
        availableQuarters: [1, 2, 3, 4],
        regions: [{ id: 'guangzhou', label: '广州市', districtCode: null }],
        geometryFile: 'grid.geojson',
        featureFiles: { 1: 'feature-q1.json' },
        observationFiles: {},
        historicalReconstructionFiles: {
          '2025-Q1': 'historical-q1.json',
          '2025-Q2': 'historical-q2.json',
          '2025-Q3': 'historical-q3.json',
          '2025-Q4': 'historical-q4.json',
        },
        futureOutlookFiles: {},
        fieldMetadata: [],
        generatedFrom: {},
      },
      '/grid.geojson': { type: 'FeatureCollection', features: [] },
      '/feature-q1.json': compact(
        ['grid_id', 'quarter', 'grid_row', 'grid_col', 'district_code'],
        [['R001_C001', 1, 1, 1, '440104']],
      ),
      '/historical-q1.json': compact(
        ['year', 'quarter', 'grid_id', 'risk_score_reconstructed', 'risk_level_code', 'classification_version', 'risk_source', 'value_source', 'reconstruction_version'],
        [[2025, 1, 'R001_C001', 2.4, 3, 'gzcdc_rmax_v1', 'historical_reconstruction', 'observed', 'monitoring_constrained_reconstruction_v1']],
      ),
      '/historical-q2.json': compact(['year', 'quarter', 'grid_id'], []),
      '/historical-q3.json': compact(['year', 'quarter', 'grid_id'], []),
      '/historical-q4.json': compact(['year', 'quarter', 'grid_id'], []),
    }
    const fetchJson = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const repository = createProcessedRiskRepository('/manifest.json', fetchJson)

    const dataset = await repository.loadForecastDataset(2025, 1, 'historical-reconstruction')

    expect(dataset.mode).toBe('historical-reconstruction')
    if (dataset.mode !== 'historical-reconstruction') throw new Error('应加载历史重建模式')
    expect(dataset.reconstructions[0]).toMatchObject({
      grid_id: 'R001_C001',
      risk_score_reconstructed: 2.4,
      value_source: 'observed',
    })
    expect(dataset.yearReconstructions[1]).toHaveLength(1)
    expect(fetchJson).toHaveBeenCalledTimes(7)
  })

  it('2026风险展望模式加载四个分片并保留 risk_score_outlook 字段边界', async () => {
    const payloads: Record<string, unknown> = {
      '/manifest.json': {
        schemaVersion: 'mosquitoai_processed_risk_v4',
        classificationVersion: 'gzcdc_rmax_v1',
        reconstructionVersion: 'monitoring_constrained_reconstruction_v1',
        outlookModelVersion: 'future_historical_median_v1',
        gridCount: 1,
        observationCount: 0,
        historicalReconstructionCount: 0,
        reconstructionObservedCount: 0,
        reconstructionSpatialEstimationCount: 0,
        futureOutlookCount: 4,
        availableYears: [2025],
        futureOutlookYears: [2026],
        availableQuarters: [1, 2, 3, 4],
        regions: [{ id: 'guangzhou', label: '广州市', districtCode: null }],
        geometryFile: 'grid.geojson',
        featureFiles: { 1: 'feature-q1.json' },
        observationFiles: {},
        historicalReconstructionFiles: {},
        futureOutlookFiles: {
          '2026-Q1': 'future-q1.json',
          '2026-Q2': 'future-q2.json',
          '2026-Q3': 'future-q3.json',
          '2026-Q4': 'future-q4.json',
        },
        fieldMetadata: [],
        generatedFrom: {},
      },
      '/grid.geojson': { type: 'FeatureCollection', features: [] },
      '/feature-q1.json': compact(
        ['grid_id', 'quarter', 'grid_row', 'grid_col', 'district_code'],
        [['R001_C001', 1, 1, 1, '440104']],
      ),
      '/future-q1.json': compact(
        ['year', 'quarter', 'grid_id', 'risk_score_outlook', 'risk_level_code', 'classification_version', 'risk_source', 'model_version'],
        [[2026, 1, 'R001_C001', 1.25, 2, 'gzcdc_rmax_v1', 'future_outlook', 'future_historical_median_v1']],
      ),
      '/future-q2.json': compact(['year', 'quarter', 'grid_id'], []),
      '/future-q3.json': compact(['year', 'quarter', 'grid_id'], []),
      '/future-q4.json': compact(['year', 'quarter', 'grid_id'], []),
    }
    const fetchJson = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const repository = createProcessedRiskRepository('/manifest.json', fetchJson)

    const dataset = await repository.loadForecastDataset(2026, 1, 'future-outlook')

    expect(dataset.mode).toBe('future-outlook')
    expect(dataset).toMatchObject({
      outlooks: [{ grid_id: 'R001_C001', risk_score_outlook: 1.25 }],
    })
    expect(fetchJson).toHaveBeenCalledTimes(7)
  })
})
