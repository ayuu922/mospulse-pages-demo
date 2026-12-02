import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mockAdapter } from '@/adapters/mockAdapter'
import { processedAdapter } from '@/adapters/processedAdapter'
import type { SceneQueryVM } from '@/types/viewModels/riskScene'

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

describe('processedAdapter正式Scene数据链', () => {
  it('2025Q3广州返回7,866格且不调用mock Scene', async () => {
    const mockSpy = vi.spyOn(mockAdapter, 'loadRiskScene')
    const result = await processedAdapter.loadRiskScene({ year: 2025, quarter: 3, regionId: 'guangzhou' } as SceneQueryVM)

    expect(mockSpy).not.toHaveBeenCalled()
    expect(result.source).toBe('processed')
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('2025Q3 Scene应返回ready')
    expect(result.data.grids).toHaveLength(7_866)
    expect(result.data.semantics.periodType).toBe('historical_reconstruction')
  })

  it('2026Q2只保留future_outlook且不出现环境归因', async () => {
    const result = await processedAdapter.loadRiskScene({ year: 2026, quarter: 2, regionId: 'guangzhou' } as SceneQueryVM)
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('2026Q2 Scene应返回ready')
    expect(result.data.semantics.periodType).toBe('future_outlook')
    expect(result.data).not.toHaveProperty('environmentAttribution')
    expect(result.data.selectedGrid).toBeNull()
  })

  it('南沙区筛选只返回正式district-440115网格', async () => {
    const result = await processedAdapter.loadRiskScene({ year: 2025, quarter: 3, regionId: 'district-440115' } as SceneQueryVM)
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') throw new Error('南沙区Scene应返回ready')
    expect(result.data.grids).toHaveLength(787)
    expect(result.data.grids.every((grid) => grid.districtId === 'district-440115')).toBe(true)
  })
})
