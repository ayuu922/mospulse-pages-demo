import { describe, expect, it, vi } from 'vitest'
import {
  createProcessedHotspotRepository,
  type ProcessedGridContextLoader,
} from './processedHotspotRepository'

const compact = (columns: string[], rows: unknown[][]) => ({ columns, rows })

describe('processedHotspotRepository', () => {
  it('只加载当前分析模式的时间片，并缓存 manifest、汇总表和分片', async () => {
    const payloads: Record<string, unknown> = {
      '/hotspot/manifest.json': {
        schemaVersion: 'mosquitoai_processed_hotspot_v1',
        gridCount: 1,
        gistarCount: 20,
        lisaCount: 20,
        migrationCount: 20,
        exposureCount: 220,
        availableYears: [2022, 2023, 2024, 2025, 2026],
        availableQuarters: [1, 2, 3, 4],
        gistarFiles: { '2024-Q1': 'gistar/2024-q1.json' },
        lisaFiles: { '2024-Q1': 'lisa/2024-q1.json' },
        migrationFile: 'migration.json',
        exposureFile: 'exposure.json',
        generatedFrom: {},
      },
      '/hotspot/gistar/2024-q1.json': compact(
        ['year', 'quarter', 'grid_id', 'risk_source', 'risk_value', 'gi_zscore', 'gi_pvalue', 'hotspot_class'],
        [[2024, 1, 'R001_C001', 'historical_reconstruction', 2.6, 2.7, 0.007, 'hotspot_99']],
      ),
      '/hotspot/migration.json': compact(
        ['year', 'quarter', 'risk_source', 'transition_type', 'hotspot_grid_count'],
        [[2024, 1, 'historical_reconstruction', 'historical', 1]],
      ),
      '/hotspot/exposure.json': compact(
        ['year', 'quarter', 'risk_source', 'district', 'district_code', 'hotspot_grid_count'],
        [[2024, 1, 'historical_reconstruction', '越秀区', '440104', 1]],
      ),
    }
    const jsonLoader = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const gridContextLoader = vi.fn<ProcessedGridContextLoader>(async () => ({
      manifest: { regions: [{ id: 'guangzhou' as const, label: '广州市', districtCode: null }] },
      geometry: { type: 'FeatureCollection' as const, features: [] },
      features: [],
    }))
    const repository = createProcessedHotspotRepository(
      '/hotspot/manifest.json',
      jsonLoader,
      gridContextLoader,
    )

    const first = await repository.loadDataset(2024, 1, 'gi-star')
    const second = await repository.loadDataset(2024, 1, 'gi-star')

    expect(first.mode).toBe('gi-star')
    expect(first.records[0]).toMatchObject({ grid_id: 'R001_C001', hotspot_class: 'hotspot_99' })
    expect(second).toEqual(first)
    expect(jsonLoader).toHaveBeenCalledTimes(4)
    expect(jsonLoader).not.toHaveBeenCalledWith('/hotspot/lisa/2024-q1.json')
    expect(gridContextLoader).toHaveBeenCalledTimes(2)
  })
})
