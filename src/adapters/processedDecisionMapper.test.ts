import { describe, expect, it } from 'vitest'
import { createDecisionQuestionAnswer, createProcessedDecisionPage } from './processedDecisionMapper'
import type { ProcessedDecisionDataset } from '@/types/processedDecision'

function dataset(year: 2025 | 2026): ProcessedDecisionDataset {
  const future = year === 2026
  const gridId = future ? 'R087_C036' : 'R061_C026'
  const record: ProcessedDecisionDataset['records'][number] = {
    year, quarter: 2 as const, grid_row: 1, grid_col: 1, grid_id: gridId,
    district: future ? '越秀区' : '花都区', district_code: future ? '440104' : '440114',
    wgs84_lon: 113.2, wgs84_lat: 23.1, period_semantics: future ? 'future_outlook' : 'historical_review',
    risk_value: future ? 4.1 : 17.76, risk_level: 'Ⅳ', risk_level_code: 4,
    risk_source: future ? 'future_outlook' : 'historical_reconstruction',
    value_source: future ? null : 'observed', hotspot_class: 'hotspot_99', is_formal_hotspot: true,
    previous_risk_source: future ? 'historical_reconstruction' : 'historical_reconstruction',
    gi_zscore: 3.1, gi_pvalue: 0.002, lisa_cluster: 'HH', local_moran_i: 0.8, lisa_pvalue: 0.01,
    persistence_status: 'new', transition_type: future ? 'historical_to_future' : 'historical',
    population_count: 2000, poi_school_count: 2, poi_hospital_count: 1, poi_park_count: 1,
    poi_market_count: 3, poi_square_count: 1, poi_total_count: 8, key_poi_count: 7,
    city_population_rank: 10, district_population_rank: 2, city_key_poi_rank: 8, district_key_poi_rank: 1,
    competition_rank: 1, attribution_availability: future ? 'not_available_for_2026' : 'available',
    is_out_of_training_domain: future ? null : true,
    limitations: future ? ['LIMIT_FUTURE_OUTLOOK', 'LIMIT_NO_2026_ATTRIBUTION'] : [],
    provenance: ['risk:test'], validation_issues: [],
    recommendation: {
      recommendation_id: `REC-${gridId}`,
      decision_priority: { key: 'high_priority_inspection', label: '高优先级核查', meaning: '比赛版候选现场核查排序参考，不是官方处置分级', source_level: 'C', source_rule_ids: ['RULE-1'] },
      risk_summary: { level: 'Ⅳ', source: future ? 'future_outlook' : 'historical_reconstruction', value: future ? 4.1 : 17.76, value_source: future ? null : 'observed' },
      hotspot_summary: { gistar_class: 'hotspot_99', is_formal_hotspot: true, lisa_cluster: 'HH', lisa_evidence: '高值空间聚集证据', persistence_status: 'new' },
      exposure_summary: { population_count: 2000, school_count: 2, hospital_count: 1, market_count: 3, poi_total: 8 },
      inspection_targets: [],
      recommended_actions: [{ action_id: 'ACTION-1', title: '现场风险核实', description: '结合网格位置与现场情况核实风险事实。', action_mode: 'verify', confidence_type: 'official', requires_field_verification: true, source_rule_ids: ['RULE-1'], source_ids: ['SOURCE-1'], evidence_fields: ['risk_value'], operational_parameters: {} }],
      evidence: [{ evidence_type: 'risk', fields: ['risk_value'] }],
      rule_traces: [{ rule_id: 'RULE-1', source_level: 'C', source_ids: ['SOURCE-1'], matched_facts: { risk_level_code: 4 }, explanation: '测试规则' }],
      limitations: future ? ['LIMIT_FUTURE_OUTLOOK', 'LIMIT_NO_2026_ATTRIBUTION'] : [],
      limitation_messages: future ? { LIMIT_FUTURE_OUTLOOK: '未来展望限制', LIMIT_NO_2026_ATTRIBUTION: '2026风险展望不包含正式环境归因' } : {},
      provenance: ['risk:test'], period_semantics: future ? 'future_outlook' : 'historical_review',
      scope: { type: 'grid', grid_id: gridId, district: future ? '越秀区' : '花都区' },
    },
  }
  return {
    manifest: {
      schemaVersion: 'mosquitoai_processed_decision_v1', rulesetVersion: 'competition_mvp_candidate_v1',
      gridCount: 1, districtCount: 1, periodCount: 20, availableYears: [2022, 2023, 2024, 2025, 2026], availableQuarters: [1, 2, 3, 4],
      gridFiles: {}, districtFiles: {}, attributionFiles: {}, microhabitatFile: '', rulesFile: '', knowledgeFile: '',
      priorityCounts: { routine_attention: 0, focused_attention: 0, priority_inspection: 0, high_priority_inspection: 1 }, generatedFrom: {},
    },
    records: [record], gridById: new Map([[gridId, record]]),
    districtSummaries: [{ year, quarter: 2, district: record.district, district_code: record.district_code, risk_source: record.risk_source, grid_count: 1, risk_mean: record.risk_value, risk_max: record.risk_value, risk_level_1_count: 0, risk_level_2_count: 0, risk_level_3_count: 0, risk_level_4_count: 1, formal_hotspot_count: 1, top_priority_grids: [{ grid_id: gridId, risk_value: record.risk_value, risk_level: 'Ⅳ', is_formal_hotspot: true, lisa_cluster: 'HH', decision_priority: 'high_priority_inspection', competition_rank: 1 }], hotspot_area_km2: 1, hotspot_population: 2000, hotspot_school_count: 2, hotspot_hospital_count: 1, hotspot_market_count: 3, hotspot_park_count: 1, hotspot_square_count: 1, hotspot_poi_total: 8 }],
    microhabitatByGrid: new Map([[gridId, { grid_id: gridId, district: record.district, temporal_role: 'static_microhabitat_profile', profile: { water_accumulated: 1 }, district_comparison: {} }]]),
    attributionByGrid: future ? new Map() : new Map([[gridId, { grid_id: gridId, quarter: 2, scope: 'pooled_observed_2022_2025_quarter', model_version: 'environment_tweedie_shap_v1', is_out_of_training_domain: true, top_contributions: [{ feature_name: 'water_accumulated', feature_group: 'microhabitat', feature_value: 1, shap_value: 0.2, contribution_strength: 0.2, direction: 'higher' }] }]]),
    rules: {}, knowledge: {},
  }
}

describe('processedDecisionMapper', () => {
  it('历史实际监测格使用Root priority/actions并显示OOD语义', () => {
    const page = createProcessedDecisionPage(dataset(2025), { regionId: 'guangzhou', quarterId: '2025-Q2', scope: 'grid', question: '', selectedGridId: 'R061_C026' })
    expect(page.selectedGrid?.valueSourceLabel).toBe('实际监测')
    expect(page.selectedGrid?.priority.label).toBe('高优先级核查')
    expect(page.selectedGrid?.actions[0]?.title).toBe('现场风险核实')
    expect(page.selectedGrid?.attribution?.isOutOfTrainingDomain).toBe(true)
    expect(page.selectedGrid?.limitations.join('')).toContain('训练范围')
    expect(page.topGrids[0]).not.toHaveProperty('priorityScore')
    expect(page.quickQuestions).toEqual(['解释当前风险', '给出核查建议', '查看重点暴露对象'])
  })

  it('2026展望不暴露SHAP且使用预防性部署语义', () => {
    const page = createProcessedDecisionPage(dataset(2026), { regionId: 'guangzhou', quarterId: '2026-Q2', scope: 'grid', question: '', selectedGridId: 'R087_C036' })
    expect(page.context.statement).toContain('2026风险展望下的预防性部署参考')
    expect(page.selectedGrid?.attribution).toBeNull()
    expect(page.selectedGrid?.limitations.join('')).toContain('不包含正式环境归因')
    expect(page.disclaimer).not.toContain('LLM生成')
    expect(page.disclaimer).not.toContain('不调用外部LLM')
    expect(page.disclaimer).toContain('智能问答不会改变')
  })

  it('将规则依据转换为面向用户的表达，同时保留底层来源字段', () => {
    const page = createProcessedDecisionPage(dataset(2025), { regionId: 'guangzhou', quarterId: '2025-Q2', scope: 'grid', question: '', selectedGridId: 'R061_C026' })
    const answer = createDecisionQuestionAnswer(page, '建议核查什么？')

    expect(page.selectedGrid?.priority.sourceLevel).toBe('C')
    expect(page.selectedGrid?.priority.meaning).not.toMatch(/比赛版|官方处置分级/)
    expect(page.selectedGrid?.evidence.every((item) => !/hotspot_gistar|lisa_grid|grid_features/.test(item.source))).toBe(true)
    expect(answer.sections.map((section) => section.title)).not.toContain('Root结构化建议')
  })
})
