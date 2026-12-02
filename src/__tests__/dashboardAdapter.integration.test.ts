import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { mockAdapter } from '@/adapters/mockAdapter'
import { processedAdapter } from '@/adapters/processedAdapter'
import { regionOptionsVM } from '@/config/dataSource'

const publicRoot = resolve(import.meta.dirname, '..', '..', 'public')

beforeAll(() => {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname
    try {
      return new Response(await readFile(resolve(publicRoot, rawUrl.replace(/^\//, '')), 'utf8'), { status: 200 })
    } catch {
      return new Response('Not found', { status: 404, statusText: 'Not Found' })
    }
  })
})

afterAll(() => vi.unstubAllGlobals())

describe('processed dashboard adapter integration', () => {
  it('uses formal M2/M3/M5 historical data without falling back to the old dashboard mock', async () => {
    const mockSpy = vi.spyOn(mockAdapter, 'loadDashboard')
    const result = await processedAdapter.loadDashboard({
      year: 2025, quarter: 3, regionId: 'guangzhou', gridId: 'R098_C041',
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.data.periodType).toBe('historical_reconstruction')
    expect(result.data.map.grids).toHaveLength(7866)
    expect(result.data.map.selectedGridId).toBe('R098_C041')
    expect(result.data.kpis.highRiskGridCount).toBeGreaterThan(0)
    expect(result.data.trend).toHaveLength(4)
    expect(result.data.ranking[0]).not.toHaveProperty('score')
    expect(result.data.insight.recommendedActionTitles.length).toBeGreaterThan(0)
    expect(mockSpy).not.toHaveBeenCalled()
  })

  it('uses future outlook semantics in 2026 without exposing SHAP attribution', async () => {
    const result = await processedAdapter.loadDashboard({
      year: 2026, quarter: 2, regionId: 'guangzhou',
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.data.periodType).toBe('future_outlook')
    expect(result.data.map.grids).toHaveLength(7866)
    expect(result.data.kpis.meanRiskScore).toBeCloseTo(1.2413, 4)
    expect(result.data.kpis.highRiskGridCount).toBe(5)
    expect(result.data.sourceNote).toContain('预防性部署')
    expect(result.data.sourceNote).toContain('现场监测确认')
    expect(JSON.stringify(result.data)).not.toMatch(/SHAP|环境归因|已发生|实际处置/)
  })

  it('supports Guangzhou and all 11 official districts with one shared grid geometry source', async () => {
    let districtGridCount = 0
    for (const region of regionOptionsVM.filter((item) => item.id !== 'guangzhou')) {
      const result = await processedAdapter.loadDashboard({
        year: 2025, quarter: 2, regionId: region.id,
      })
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') continue
      districtGridCount += result.data.map.grids.length
      expect(result.data.map.geometry.features).toHaveLength(result.data.map.grids.length)
      expect(result.data.ranking).toHaveLength(1)
    }
    expect(districtGridCount).toBe(7866)
  }, 30_000)
})
