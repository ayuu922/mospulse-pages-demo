import { describe, expect, it, vi } from 'vitest'
import { createProcessedDecisionRepository } from './processedDecisionRepository'

const compact = (columns: string[], rows: unknown[][]) => ({ columns, rows })

describe('processedDecisionRepository', () => {
  it('每次只加载当前时间片，并在2026跳过归因分片', async () => {
    const manifest = {
      schemaVersion: 'mosquitoai_processed_decision_v1', rulesetVersion: 'competition_mvp_candidate_v1',
      gridCount: 7866, districtCount: 11, periodCount: 20,
      availableYears: [2022, 2023, 2024, 2025, 2026], availableQuarters: [1, 2, 3, 4],
      gridFiles: { '2025-Q2': 'grid/2025-q2.json', '2026-Q2': 'grid/2026-q2.json' },
      districtFiles: { '2025-Q2': 'district/2025-q2.json', '2026-Q2': 'district/2026-q2.json' },
      attributionFiles: { '2': 'attribution/q2.json' },
      microhabitatFile: 'microhabitat-profile.json', rulesFile: 'rules.json', knowledgeFile: 'knowledge.json',
      priorityCounts: { routine_attention: 89232, focused_attention: 61836, priority_inspection: 5261, high_priority_inspection: 991 },
      generatedFrom: {},
    }
    const gridRow = [2025, 2, 'R061_C026', '花都区', 'historical_reconstruction', 'observed', 'high_priority_inspection', { recommendation_id: 'REC-1' }]
    const payloads: Record<string, unknown> = {
      '/decision/manifest.json': manifest,
      '/decision/grid/2025-q2.json': compact(
        ['year', 'quarter', 'grid_id', 'district', 'risk_source', 'value_source', 'competition_rank', 'recommendation'],
        [gridRow],
      ),
      '/decision/grid/2026-q2.json': compact(
        ['year', 'quarter', 'grid_id', 'district', 'risk_source', 'value_source', 'competition_rank', 'recommendation'],
        [[2026, 2, 'R087_C036', '越秀区', 'future_outlook', null, 'high_priority_inspection', { recommendation_id: 'REC-2' }]],
      ),
      '/decision/district/2025-q2.json': compact(['year', 'quarter', 'district'], [[2025, 2, '花都区']]),
      '/decision/district/2026-q2.json': compact(['year', 'quarter', 'district'], [[2026, 2, '越秀区']]),
      '/decision/microhabitat-profile.json': compact(['grid_id'], [['R061_C026'], ['R087_C036']]),
      '/decision/attribution/q2.json': compact(['grid_id', 'quarter'], [['R061_C026', 2]]),
      '/decision/rules.json': { ruleset_version: 'competition_mvp_candidate_v1' },
      '/decision/knowledge.json': { sources: [] },
    }
    const loader = vi.fn<(url: string) => Promise<unknown>>(async (url) => payloads[url])
    const repository = createProcessedDecisionRepository('/decision/manifest.json', loader)

    const historical = await repository.loadDataset(2025, 2)
    const outlook = await repository.loadDataset(2026, 2)

    expect(historical.gridById.get('R061_C026')?.recommendation.recommendation_id).toBe('REC-1')
    expect(historical.attributionByGrid.has('R061_C026')).toBe(true)
    expect(outlook.gridById.get('R087_C036')?.risk_source).toBe('future_outlook')
    expect(outlook.attributionByGrid.size).toBe(0)
    expect(loader).toHaveBeenCalledWith('/decision/attribution/q2.json')
    expect(loader).not.toHaveBeenCalledWith(expect.stringContaining('2026-q2-attribution'))
    expect(loader).toHaveBeenCalledTimes(9)
  })
})
