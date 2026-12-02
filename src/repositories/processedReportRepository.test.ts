import { describe, expect, it, vi } from 'vitest'
import { createProcessedReportRepository } from './processedReportRepository'

const compact = (columns: string[], rows: unknown[][]) => ({ columns, rows })

describe('processedReportRepository', () => {
  it('选中网格时只加载当前时间片和网格所属区的轻量分片', async () => {
    const payloads: Record<string, unknown> = {
      '/report/manifest.json': {
        schemaVersion: 'mosquitoai_processed_report_v1', periodCount: 20,
        regionFiles: { '2025-Q3': 'region/2025-q3.json' },
        gridFiles: { '2025-Q3': { '440115': 'grid/2025-q3/440115.json' } },
        gridIndexFile: 'grid-index.json',
      },
      '/report/grid-index.json': { R098_C041: { district_code: '440115', district: '南沙区' } },
      '/report/region/2025-q3.json': compact(['district_code', 'district', 'grid_count'], [['440115', '南沙区', 787]]),
      '/report/grid/2025-q3/440115.json': compact(
        ['year', 'quarter', 'grid_id', 'district_code', 'district', 'risk_value', 'risk_level', 'risk_source', 'value_source', 'attribution'],
        [[2025, 3, 'R098_C041', '440115', '南沙区', 3.5, 'Ⅳ', 'historical_reconstruction', 'observed', [{ label: '温度二次项', strength: 0.2 }]]],
      ),
    }
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const repository = createProcessedReportRepository('/report/manifest.json', loader)

    const dataset = await repository.load({ year: 2025, quarter: 3, regionId: 'guangzhou', gridId: 'R098_C041' })

    expect(dataset.selectedGrid?.grid_id).toBe('R098_C041')
    expect(loader.mock.calls.map(([url]) => url)).toEqual([
      '/report/manifest.json', '/report/grid-index.json', '/report/region/2025-q3.json', '/report/grid/2025-q3/440115.json',
    ])
  })

  it('2026报告拒绝任何环境归因字段', async () => {
    const payloads: Record<string, unknown> = {
      '/report/manifest.json': { schemaVersion: 'mosquitoai_processed_report_v1', periodCount: 20, regionFiles: { '2026-Q2': 'region.json' }, gridFiles: { '2026-Q2': { '440115': 'grid.json' } }, gridIndexFile: 'index.json' },
      '/report/index.json': { R087_C036: { district_code: '440115', district: '南沙区' } },
      '/report/region.json': compact(['district_code', 'district'], [['440115', '南沙区']]),
      '/report/grid.json': compact(['year', 'quarter', 'grid_id', 'district_code', 'district', 'risk_source', 'attribution'], [[2026, 2, 'R087_C036', '440115', '南沙区', 'future_outlook', [{ label: '非法归因' }]]]),
    }
    const repository = createProcessedReportRepository('/report/manifest.json', async (url) => payloads[url])
    await expect(repository.load({ year: 2026, quarter: 2, regionId: 'guangzhou', gridId: 'R087_C036' }))
      .rejects.toThrow('2026')
  })
})
