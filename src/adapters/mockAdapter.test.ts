import { describe, expect, it } from 'vitest'
import { mockAdapter } from './mockAdapter'

describe('mockAdapter Dashboard POI loader', () => {
  it('明确返回empty且不伪造正式POI', async () => {
    await expect(mockAdapter.loadDashboardPoiCatalog()).resolves.toMatchObject({
      status: 'empty',
      data: null,
      source: 'mock',
    })
  })
})

describe('mockAdapter AI presentation copy', () => {
  it('演示数据状态不向用户暴露内部数据源或工程术语', async () => {
    const result = await mockAdapter.loadAiDecision({
      regionId: 'guangzhou', quarterId: '2025-Q3', scope: 'district', question: '', selectedGridId: null,
    })
    const payload = JSON.stringify(result)

    expect(result.data?.context.riskSourceLabel).toBe('演示数据')
    expect(result.data?.quickQuestions).toEqual(['解释当前风险', '给出核查建议', '查看重点暴露对象'])
    expect(payload).not.toMatch(/Mock|processed|Decision Facts|Root/)
    expect(payload).not.toContain('比赛版候选现场核查排序参考')
  })
})
