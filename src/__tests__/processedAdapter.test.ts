import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { processedAdapter } from '@/adapters/processedAdapter'
import { mockAdapter } from '@/adapters/mockAdapter'
import { regionOptionsVM } from '@/config/dataSource'
import type { QuarterId, RegionId } from '@/types/viewModels/common'

const publicRoot = resolve(import.meta.dirname, '..', '..', 'public')
const spatialDistrictIds = regionOptionsVM
  .filter((region) => region.id !== 'guangzhou')
  .map((region) => region.id as RegionId)

beforeAll(() => {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname
    const filePath = resolve(publicRoot, rawUrl.replace(/^\//, ''))
    try {
      return new Response(await readFile(filePath, 'utf8'), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    } catch {
      return new Response('Not found', { status: 404, statusText: 'Not Found' })
    }
  })
})

afterAll(() => vi.unstubAllGlobals())

describe('processedAdapter 正式数据集成', () => {
  it('M5 processed入口不会回退mock，并按20个时间片读取正式区县摘要', async () => {
    const mockSpy = vi.spyOn(mockAdapter, 'loadAiDecision')
    for (const year of [2022, 2023, 2024, 2025, 2026]) {
      for (const quarter of [1, 2, 3, 4]) {
        const result = await processedAdapter.loadAiDecision({
          regionId: 'guangzhou', quarterId: `${year}-Q${quarter}` as QuarterId,
          scope: 'district', question: '', selectedGridId: null,
        })
        expect(result.status).toBe('ready')
        if (result.status !== 'ready') continue
        expect(result.data.summary.gridCount).toBe(7866)
        expect(result.data.selectedGrid).toBeNull()
        expect(result.data.topGrids.length).toBeGreaterThan(0)
        expect(result.data.disclaimer).toContain('智能问答不会改变')
        expect(result.data.disclaimer).not.toContain('不调用外部LLM')
      }
    }
    expect(mockSpy).not.toHaveBeenCalled()
  }, 60_000)

  it('M5典型历史与展望网格保留Root事实、priority、SHAP和限制边界', async () => {
    const cases = [
      ['2025-Q2', 'R061_C026', '实际监测', '高优先级核查', true],
      ['2025-Q2', 'R128_C051', '模型补齐', '高优先级核查', true],
      ['2025-Q4', 'R145_C075', '模型补齐', '重点关注', true],
      ['2026-Q2', 'R087_C036', '风险展望', '高优先级核查', false],
      ['2026-Q2', 'R111_C045', '风险展望', '高优先级核查', false],
      ['2026-Q3', 'R085_C062', '风险展望', '重点关注', false],
    ] as const
    for (const [quarterId, gridId, valueSource, priorityLabel, hasAttribution] of cases) {
      const result = await processedAdapter.loadAiDecision({
        regionId: 'guangzhou', quarterId, scope: 'grid', question: '', selectedGridId: gridId,
      })
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') continue
      expect(result.data.selectedGrid?.id).toBe(gridId)
      expect(result.data.selectedGrid?.valueSourceLabel).toBe(valueSource)
      expect(result.data.selectedGrid?.priority.label).toBe(priorityLabel)
      expect(Boolean(result.data.selectedGrid?.attribution)).toBe(hasAttribution)
      expect(result.data.selectedGrid?.actions.length).toBeGreaterThan(0)
      expect(result.data.selectedGrid?.ruleTraces.length).toBeGreaterThan(0)
      expect(result.data.selectedGrid?.limitations.join('').includes('不包含正式环境归因')).toBe(!hasAttribution)
    }
  }, 30_000)

  it('M5广州11区筛选总格数保持7866且区县Top网格来自Root摘要', async () => {
    let total = 0
    for (const regionId of spatialDistrictIds) {
      const result = await processedAdapter.loadAiDecision({ regionId, quarterId: '2025-Q2', scope: 'district', question: '' })
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') continue
      total += result.data.summary.gridCount
      expect(result.data.topGrids.length).toBeGreaterThan(0)
      expect(result.data.topGrids.every((grid) => grid.district === result.data.context.regionLabel)).toBe(true)
    }
    expect(total).toBe(7866)
  }, 30_000)

  it('热点分析页使用 2024Q2 重算 Gi* 全量网格与 H95/H99 统计口径', async () => {
    const result = await processedAdapter.loadHotspotAnalysis({
      regionId: 'guangzhou',
      quarterId: '2024-Q2',
      comparisonQuarterId: '2024-Q1',
      analysisMode: 'gi-star',
    })

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.data.map.grids).toHaveLength(7866)
    expect(result.data.map.geometry?.features).toHaveLength(7866)
    expect(result.data.metrics.find((metric) => metric.id === 'significant-hotspots')?.value).toBe('68')
    expect(result.data.disclaimer).toContain('正式空间统计')
  })

  it('Gi* 与 LISA 的20个时间片均按片加载7,866格且字段互不串线', async () => {
    for (const year of [2022, 2023, 2024, 2025, 2026]) {
      for (const quarter of [1, 2, 3, 4]) {
        const quarterId = `${year}-Q${quarter}` as QuarterId
        const giResult = await processedAdapter.loadHotspotAnalysis({
          regionId: 'guangzhou', quarterId, analysisMode: 'gi-star',
        })
        const lisaResult = await processedAdapter.loadHotspotAnalysis({
          regionId: 'guangzhou', quarterId, analysisMode: 'lisa',
        })
        expect(giResult.status).toBe('ready')
        expect(lisaResult.status).toBe('ready')
        if (giResult.status !== 'ready' || lisaResult.status !== 'ready') continue

        expect(giResult.data.grids).toHaveLength(7866)
        expect(lisaResult.data.grids).toHaveLength(7866)
        expect(giResult.data.grids.every((grid) => grid.giClass && !grid.lisaCluster)).toBe(true)
        expect(lisaResult.data.grids.every((grid) => grid.lisaCluster && !grid.giClass)).toBe(true)
        expect(giResult.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(7866)
        expect(lisaResult.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(7866)
      }
    }
  }, 60_000)

  it('重算热点数量与正式风险来源语义一致', async () => {
    const expected = new Map<QuarterId, number>([
      ['2024-Q2', 68],
      ['2025-Q2', 35],
      ['2025-Q3', 18],
      ['2026-Q1', 114],
      ['2026-Q2', 43],
      ['2026-Q3', 52],
      ['2026-Q4', 25],
    ])
    for (const [quarterId, hotspotCount] of expected) {
      const result = await processedAdapter.loadHotspotAnalysis({
        regionId: 'guangzhou', quarterId, analysisMode: 'gi-star',
      })
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') continue
      const formalHotspots = result.data.grids.filter((grid) =>
        grid.giClass === 'hotspot_95' || grid.giClass === 'hotspot_99')
      expect(formalHotspots).toHaveLength(hotspotCount)
      expect(result.data.dataContextLabel).toBe(
        quarterId.startsWith('2026') ? '2026风险展望热点' : '历史重建热点',
      )
    }
  })

  it('重点时间片 LISA 类别和热点暴露统计与正式结果一致', async () => {
    const lisaExpected = new Map<QuarterId, number[]>([
      ['2024-Q2', [1179, 1375, 32, 182, 5098]],
      ['2025-Q2', [1517, 2069, 39, 151, 4090]],
      ['2026-Q1', [1660, 2193, 13, 63, 3937]],
      ['2026-Q2', [1892, 2440, 54, 113, 3367]],
    ])
    for (const [quarterId, counts] of lisaExpected) {
      const result = await processedAdapter.loadHotspotAnalysis({
        regionId: 'guangzhou', quarterId, analysisMode: 'lisa',
      })
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') continue
      expect(result.data.distribution.map((item) => item.value)).toEqual(counts)
    }

    const exposure = await processedAdapter.loadHotspotAnalysis({
      regionId: 'guangzhou', quarterId: '2026-Q2', analysisMode: 'gi-star',
    })
    expect(exposure.status).toBe('ready')
    if (exposure.status !== 'ready') return
    const exposureByKey = new Map(exposure.data.exposure.map((item) => [item.key, item.value]))
    expect(exposureByKey.get('population')).toBeCloseTo(396004, 0)
    expect(exposureByKey.get('schools')).toBe(540)
    expect(exposureByKey.get('hospitals')).toBe(107)
    expect(exposureByKey.get('parks')).toBe(237)
    expect(exposureByKey.get('markets')).toBe(98)
    expect(exposureByKey.get('squares')).toBe(70)
    expect(exposureByKey.get('total')).toBe(1052)
  })

  it('热点结果支持广州与11区筛选，2025Q4到2026Q1标记来源边界', async () => {
    const city = await processedAdapter.loadHotspotAnalysis({
      regionId: 'guangzhou', quarterId: '2026-Q1', analysisMode: 'migration',
    })
    expect(city.status).toBe('ready')
    if (city.status !== 'ready') return
    expect(city.data.transitionLabel).toBe('历史重建 → 2026风险展望')
    expect(city.data.centroidChange?.semantics).toBe('风险热点空间重心变化')

    let districtGridCount = 0
    for (const regionId of spatialDistrictIds) {
      const result = await processedAdapter.loadHotspotAnalysis({
        regionId, quarterId: '2026-Q1', analysisMode: 'gi-star',
      })
      expect(result.status).toBe('ready')
      if (result.status === 'ready') districtGridCount += result.data.map.grids.length
    }
    expect(districtGridCount).toBe(7866)
    expect(city.data.topRegions).toHaveLength(5)
    expect(city.data.exposure.find((item) => item.key === 'population')?.value).toBeGreaterThan(0)
  }, 30_000)

  it('2022—2025 与 Q1—Q4 均返回 7,866 个广州基础网格', async () => {
    for (const year of [2022, 2023, 2024, 2025]) {
      for (const quarter of [1, 2, 3, 4]) {
        const result = await processedAdapter.loadRiskForecast({
          regionId: 'guangzhou',
          quarterId: `${year}-Q${quarter}` as QuarterId,
          displayMode: 'risk-level',
        })
        expect(result.status).toBe('ready')
        if (result.status !== 'ready') continue
        expect(result.data.map.grids).toHaveLength(7866)
        expect(result.data.map.geometry?.features).toHaveLength(7866)
      }
    }
  }, 20_000)

  it('广州市与 11 个区县均来自 processed 清单并可筛选', async () => {
    const city = await processedAdapter.loadRiskForecast({
      regionId: 'guangzhou',
      quarterId: '2025-Q3',
    })
    expect(city.status).toBe('ready')
    if (city.status !== 'ready') return
    expect(city.data.regionOptions).toHaveLength(12)

    let districtGridCount = 0
    for (const region of city.data.regionOptions.filter((option) => option.id !== 'guangzhou')) {
      const result = await processedAdapter.loadRiskForecast({
        regionId: region.id as RegionId,
        quarterId: '2025-Q3',
      })
      expect(result.status).toBe('ready')
      if (result.status === 'ready') districtGridCount += result.data.map.grids.length
    }
    expect(districtGridCount).toBe(7866)
  }, 20_000)

  it('统计分母等于有效观测网格，且无监测网格保持空风险', async () => {
    const result = await processedAdapter.loadRiskForecast({
      regionId: 'guangzhou',
      quarterId: '2025-Q3',
      displayMode: 'rmax',
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return

    const observedCells = result.data.map.grids.filter((cell) => cell.riskLevel !== undefined)
    const noObservationCell = result.data.map.grids.find((cell) => cell.riskLevel === undefined)
    const observedMetric = result.data.metrics.find((metric) => metric.id === 'observed-grids')
    expect(Number(observedMetric?.value)).toBe(observedCells.length)
    expect(result.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(observedCells.length)
    expect(noObservationCell?.value).toBeUndefined()
    expect(noObservationCell?.title).toContain('暂无监测结果')

    const detail = await processedAdapter.loadRiskGridDetail({
      regionId: 'guangzhou',
      quarterId: '2025-Q3',
      gridId: noObservationCell!.id,
    })
    expect(detail.status).toBe('ready')
    if (detail.status !== 'ready') throw new Error('无监测网格详情应可正常加载')
    expect(detail.data.badges[0]?.label).toBe('暂无监测结果')
  })

  it('历史重建 16 个时间片均覆盖全部基础网格且保留正式来源计数', async () => {
    const manifest = JSON.parse(await readFile(resolve(publicRoot, 'processed-data/risk/manifest.json'), 'utf8'))
    expect(manifest.historicalReconstructionCount).toBe(125856)
    expect(manifest.reconstructionObservedCount).toBe(11323)
    expect(manifest.reconstructionSpatialEstimationCount).toBe(114533)
    for (const year of [2022, 2023, 2024, 2025]) {
      for (const quarter of [1, 2, 3, 4]) {
        const result = await processedAdapter.loadRiskForecast({
          regionId: 'guangzhou',
          quarterId: `${year}-Q${quarter}` as QuarterId,
          dataMode: 'historical-reconstruction',
          displayMode: 'risk-level',
        })
        expect(result.status).toBe('ready')
        if (result.status !== 'ready') continue
        expect(result.data.map.grids).toHaveLength(7866)
        expect(result.data.map.grids.every((cell) => cell.riskLevel !== undefined)).toBe(true)
        expect(result.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(7866)
        expect(result.data.metrics.find((metric) => metric.id === 'reconstructed-grids')?.value).toBe('7866')
        expect(result.data.map.legend.items.some((item) => item.id === 'no-observation')).toBe(false)
      }
    }
  }, 30_000)

  it('历史重建保留2025Q2真实高风险并在详情展示value_source', async () => {
    const city = await processedAdapter.loadRiskForecast({
      regionId: 'guangzhou',
      quarterId: '2025-Q2',
      dataMode: 'historical-reconstruction',
    })
    expect(city.status).toBe('ready')
    if (city.status !== 'ready') return

    const topScores = city.data.topRegions.map((item) => item.averageRmax)
    expect(topScores).toEqual([...topScores].sort((first, second) => second - first))
    const district = await processedAdapter.loadRiskForecast({
      regionId: 'district-440104',
      quarterId: '2025-Q2',
      dataMode: 'historical-reconstruction',
    })
    expect(district.status).toBe('ready')
    if (district.status !== 'ready') return
    expect(district.data.map.grids.length).toBeGreaterThan(0)
    expect(district.data.map.grids.length).toBeLessThan(7866)
    expect(district.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(
      district.data.map.grids.length,
    )

    const detail = await processedAdapter.loadRiskGridDetail({
      regionId: 'guangzhou',
      quarterId: '2025-Q2',
      gridId: 'R061_C026',
      dataMode: 'historical-reconstruction',
    })
    expect(detail.status).toBe('ready')
    if (detail.status !== 'ready') return
    expect(city.data.topRegions[0]?.averageRmax).toBeCloseTo(17.76, 6)
    expect(city.data.distribution[3]?.value).toBe(46)
    expect(detail.data.groups.find((group) => group.id === 'reconstruction')?.title).toBe('历史风险重建')
    expect(detail.data.groups.flatMap((group) => group.items)).toEqual(
      expect.arrayContaining([expect.objectContaining({ label: '数据来源', value: '实际监测' })]),
    )
    expect(detail.data.groups.find((group) => group.id === 'climate')).toBeDefined()
    expect(detail.data.groups.find((group) => group.id === 'streetview')).toBeDefined()
  })

  it('2026风险展望四季度覆盖全部网格并符合正式统计', async () => {
    const expectedMeans = [0.3080, 1.2413, 1.2663, 0.6869]
    const expectedMaximums = [1.5260, 4.0953, 4.1983, 2.1700]
    const expectedLevelCounts = [
      [7854, 12, 0, 0],
      [1830, 5927, 104, 5],
      [1254, 6466, 143, 3],
      [7151, 712, 3, 0],
    ]
    for (const quarter of [1, 2, 3, 4]) {
      const result = await processedAdapter.loadRiskForecast({
        regionId: 'guangzhou',
        quarterId: `2026-Q${quarter}` as QuarterId,
        dataMode: 'future-outlook',
      })
      expect(result.status).toBe('ready')
      if (result.status !== 'ready') continue
      expect(result.data.map.grids).toHaveLength(7866)
      expect(result.data.map.grids.every((cell) => cell.riskLevel !== undefined)).toBe(true)
      expect(result.data.metrics.find((metric) => metric.id === 'outlook-grids')?.value).toBe('7866')
      expect(Number(result.data.metrics.find((metric) => metric.id === 'average-rmax')?.value)).toBeCloseTo(
        expectedMeans[quarter - 1]!,
        2,
      )
      expect(Number(result.data.metrics.find((metric) => metric.id === 'maximum-rmax')?.value)).toBeCloseTo(
        expectedMaximums[quarter - 1]!,
        2,
      )
      expect(result.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(7866)
      expect(result.data.distribution.map((item) => item.value)).toEqual(expectedLevelCounts[quarter - 1])
      expect(result.data.map.legend.items.some((item) => item.id === 'no-observation')).toBe(false)
    }
  }, 20_000)

  it('2026风险展望按区县筛选、Top5排序并关联季度背景详情', async () => {
    const result = await processedAdapter.loadRiskForecast({
      regionId: 'district-440104',
      quarterId: '2026-Q2',
      dataMode: 'future-outlook',
    })
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.data.map.grids.length).toBeGreaterThan(0)
    expect(result.data.map.grids.length).toBeLessThan(7866)
    expect(result.data.distribution.reduce((sum, item) => sum + item.value, 0)).toBe(
      result.data.map.grids.length,
    )
    expect(result.data.topRegions.map((item) => item.averageRmax)).toEqual(
      result.data.topRegions.map((item) => item.averageRmax).sort((a, b) => b - a),
    )

    const detail = await processedAdapter.loadRiskGridDetail({
      regionId: 'district-440104',
      quarterId: '2026-Q2',
      gridId: result.data.topRegions[0]!.name,
      dataMode: 'future-outlook',
    })
    expect(detail.status).toBe('ready')
    if (detail.status !== 'ready') return
    expect(detail.data.groups.find((group) => group.id === 'outlook')?.title).toBe('2026风险展望')
    expect(detail.data.groups.find((group) => group.id === 'climate')?.title).toContain('气候平均')
    expect(detail.data.groups.find((group) => group.id === 'streetview')).toBeDefined()
  })
})
