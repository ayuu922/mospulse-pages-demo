import { describe, expect, it, vi } from 'vitest'
import { createProcessedDashboardRepository } from './processedDashboardRepository'

describe('processedDashboardRepository', () => {
  it('loads one current hotspot/decision slice and the risk year required by the trend', async () => {
    const risk = { mode: 'historical-reconstruction' }
    const hotspot = { mode: 'gi-star' }
    const decision = { records: [] }
    const riskRepository = { loadForecastDataset: vi.fn<() => Promise<unknown>>(async () => risk) }
    const hotspotRepository = { loadDataset: vi.fn<() => Promise<unknown>>(async () => hotspot) }
    const decisionRepository = { loadDataset: vi.fn<() => Promise<unknown>>(async () => decision) }
    const repository = createProcessedDashboardRepository(
      riskRepository as never,
      hotspotRepository as never,
      decisionRepository as never,
    )

    const result = await repository.loadDataset({ year: 2025, quarter: 3, regionId: 'guangzhou' })

    expect(riskRepository.loadForecastDataset).toHaveBeenCalledWith(2025, 3, 'historical-reconstruction')
    expect(hotspotRepository.loadDataset).toHaveBeenCalledWith(2025, 3, 'gi-star')
    expect(decisionRepository.loadDataset).toHaveBeenCalledWith(2025, 3)
    expect(result).toEqual({ risk, hotspot, decision })
  })

  it('loads the 2026 future outlook contract instead of historical reconstruction', async () => {
    const riskRepository = { loadForecastDataset: vi.fn<() => Promise<unknown>>(async () => ({ mode: 'future-outlook' })) }
    const hotspotRepository = { loadDataset: vi.fn<() => Promise<unknown>>(async () => ({ mode: 'gi-star' })) }
    const decisionRepository = { loadDataset: vi.fn<() => Promise<unknown>>(async () => ({ records: [] })) }
    const repository = createProcessedDashboardRepository(
      riskRepository as never,
      hotspotRepository as never,
      decisionRepository as never,
    )

    await repository.loadDataset({ year: 2026, quarter: 1, regionId: 'guangzhou' })

    expect(riskRepository.loadForecastDataset).toHaveBeenCalledWith(2026, 1, 'future-outlook')
  })
})
