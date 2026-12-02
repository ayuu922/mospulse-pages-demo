import { describe, expect, it } from 'vitest'
import { createProcessedDecisionBrief } from './processedReportMapper'
import type { ProcessedReportDataset } from '@/types/processedReport'

function dataset(year: 2025 | 2026): ProcessedReportDataset {
  const future = year === 2026
  return {
    regions: [{ district_code: '440115', district: '南沙区', grid_count: 787, risk_mean: 1.2, risk_max: 4.1, risk_level_4_count: 5, formal_hotspot_count: 43, hotspot_population: 1234, hotspot_poi_total: 12, top_priority_grids: [] }],
    selectedGrid: {
      year, quarter: 2, grid_id: future ? 'R087_C036' : 'R098_C041', district_code: '440115', district: '南沙区',
      risk_value: 4.1, risk_level: 'Ⅳ', risk_source: future ? 'future_outlook' : 'historical_reconstruction',
      value_source: future ? null : 'observed', hotspot_class: 'hotspot_99', is_formal_hotspot: true,
      lisa_cluster: 'HH', persistence_status: 'persistent', population_count: 1234, poi_school_count: 1,
      poi_hospital_count: 1, poi_market_count: 1, poi_total_count: 4,
      decision_priority: { key: 'high_priority_inspection', label: '高优先级核查', meaning: '候选核查排序参考' },
      actions: [{ action_id: 'ACTION_VERIFY_FIELD_RISK', title: '现场风险核实', description: '核实当前风险事实' }],
      limitations: future ? ['LIMIT_NO_2026_ATTRIBUTION', '风险展望需届时结合现场监测确认'] : [], provenance: ['risk:test'],
      microhabitat: { water_accumulated: 2 }, attribution: future ? null : [
        { label: 'temperature_squared', strength: 0.2, direction: 'higher' },
        { label: 'water_artificial', strength: 0.8, direction: 'lower' },
        { label: 'population_density_km2', strength: 0.4, direction: 'higher' },
        { label: 'vegetation_high', strength: 0.1, direction: 'higher' },
      ],
    },
  }
}

function regionalDataset(): ProcessedReportDataset {
  const region = Object.assign(
    { district_code: '440115', district: '南沙区', grid_count: 7866, risk_mean: 1.2, risk_max: 4.1, risk_level_4_count: 5, formal_hotspot_count: 35, hotspot_population: 177707.273, hotspot_poi_total: 121, top_priority_grids: [] },
    { hotspot_school_count: 68, hotspot_hospital_count: 23, hotspot_market_count: 30 },
  )
  return { regions: [region], selectedGrid: null }
}

describe('processedReportMapper', () => {
  it('历史网格简报在展示边界完成中文化、格式化和一页结论所需映射', () => {
    const brief = createProcessedDecisionBrief(dataset(2025), { year: 2025, quarter: 2, regionId: 'guangzhou', regionName: '广州市', gridId: 'R098_C041' }, '2026-08-20T10:00:00.000Z')

    expect(brief.header.subtitle).toBe('城市蚊媒风险空间智能研判与辅助决策平台')
    expect(brief.context.periodLabel).toBe('2025年第2季度 · 历史风险重建')
    expect(brief.risk.valueSourceLabel).toBe('实际监测')
    expect(brief.risk.level).toBe('Ⅳ 高度风险')
    expect(brief.hotspot.formalHotspot).toBe(true)
    expect(brief.hotspot.giClass).toBe('热点 99%')
    expect(brief.hotspot.lisaCluster).toBe('高值—高值聚集（HH）')
    expect(brief.hotspot.persistence).toBe('持续热点')
    expect(brief.conclusion).toContain('Rmax 为 4.10')
    expect(brief.decision.actions).toHaveLength(1)
    expect(brief.decision.priorityMeaning).toContain('依据当前风险与热点事实安排')
    expect(brief.decision.priorityMeaning).not.toContain('不替代专业处置决定')
    expect(brief.microhabitat?.attribution?.map((item) => item.label)).toEqual(['人工水体', '人口密度', '温度²'])
    expect(brief.sources).toEqual(expect.arrayContaining(['风险：历史风险重建']))
    expect(JSON.stringify(brief)).not.toContain('risk:test')
    expect(JSON.stringify(brief)).not.toContain('not_available')
  })

  it('将 ASCII IV 风险等级统一转换为正式中文风险表述', () => {
    const source = dataset(2025)
    source.selectedGrid!.risk_level = 'IV'

    const brief = createProcessedDecisionBrief(source, { year: 2025, quarter: 2, regionId: 'guangzhou', regionName: '广州市', gridId: 'R098_C041' })

    expect(brief.risk.level).toBe('Ⅳ 高度风险')
  })

  it('2026简报使用风险展望语义且完全裁剪环境归因', () => {
    const brief = createProcessedDecisionBrief(dataset(2026), { year: 2026, quarter: 2, regionId: 'guangzhou', regionName: '广州市', gridId: 'R087_C036' }, '2026-08-20T10:00:00.000Z')

    expect(brief.context.periodLabel).toBe('2026年第2季度 · 2026风险展望')
    expect(brief.risk.valueSourceLabel).toBe('2026风险展望')
    expect(brief.microhabitat?.attribution).toBeNull()
    expect(JSON.stringify(brief)).not.toContain('LIMIT_NO_2026_ATTRIBUTION')
    expect(JSON.stringify(brief)).not.toContain('SHAP')
    expect(brief.limitations.join('')).toContain('现场监测确认')
  })

  it('2026 provenance 即使包含环境标识也不映射为历史环境归因', () => {
    const source = dataset(2026)
    source.selectedGrid!.provenance = ['risk:future_outlook', 'attribution:environment_tweedie_shap_v1']

    const brief = createProcessedDecisionBrief(source, { year: 2026, quarter: 2, regionId: 'guangzhou', regionName: '广州市', gridId: 'R087_C036' })

    expect(brief.sources).not.toContain('环境：季度关联分析')
    expect(brief.sources.join('；')).not.toContain('SHAP')
  })

  it('区域汇总简报保留正式区县摘要中的暴露统计并不伪造网格结论', () => {
    const brief = createProcessedDecisionBrief(regionalDataset(), { year: 2025, quarter: 2, regionId: 'district-440115', regionName: '南沙区' }, '2026-08-20T10:00:00.000Z')

    expect(brief.header.title).toBe('南沙区蚊媒风险研判简报')
    expect(brief.exposure).toMatchObject({ population: 177707, schools: 68, hospitals: 23, markets: 30 })
    expect(brief.exposure).not.toHaveProperty('poiTotal')
    expect(brief.hotspot.giClass).toBeNull()
    expect(brief.hotspot.lisaCluster).toBeNull()
    expect(brief.hotspot.persistence).toBeNull()
    expect(brief.sources).toContain('热点：Gi*统计')
    expect(brief.sources.join('；')).not.toContain('LISA')
    expect(brief.hotspot.formalHotspotCount).toBe(35)
    expect(brief.decision.actions.map((action) => action.description)).toEqual([
      '优先复核正式热点及周边高风险网格。',
      '对热点范围内学校、医院、市场等重点场所安排现场核查。',
      '结合蚊媒监测补充检查积水、排水与潜在孳生环境。',
    ])
    expect(brief.decision.priorityLabel).toBe('范围级核查建议')
    expect(brief.decision.priorityMeaning).toBe('依据当前正式热点、风险与暴露事实安排。')
    expect(brief.conclusion).toBe('当前南沙区共 7,866 个分析网格，区域平均 Rmax 为 1.20，识别正式热点网格 35 个。结果用于辅助掌握区域风险与热点分布，不构成官方区县风险排名。')
  })

  it('广州区域汇总沿用正式区县摘要并保持区域上下文', () => {
    const brief = createProcessedDecisionBrief(regionalDataset(), { year: 2025, quarter: 2, regionId: 'guangzhou', regionName: '广州市' }, '2026-08-20T10:00:00.000Z')

    expect(brief.header.title).toBe('广州市蚊媒风险研判简报')
    expect(brief.context.gridId).toBeUndefined()
    expect(brief.risk.level).toBe('区域汇总')
    expect(brief.decision.actions).toHaveLength(3)
  })

  it('报告限制在展示边界清理比赛版和内部工程表述', () => {
    const source = dataset(2025)
    source.selectedGrid!.limitations = ['比赛版候选现场核查排序参考']

    const brief = createProcessedDecisionBrief(source, { year: 2025, quarter: 2, regionId: 'guangzhou', regionName: '广州市', gridId: 'R098_C041' })

    expect(brief.limitations).toEqual(['核查建议仅作辅助参考。'])
    expect(JSON.stringify(brief)).not.toContain('比赛版')
    expect(JSON.stringify(brief)).not.toContain('不替代专业处置决定')
  })
})
