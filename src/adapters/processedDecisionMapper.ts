import type {
  ProcessedDecisionDataset,
  ProcessedDecisionDistrictSummary,
  ProcessedDecisionGridRecord,
  ProcessedDecisionPriority,
} from '@/types/processedDecision'
import type {
  AiDecisionPageVM,
  AiDecisionQueryVM,
  DecisionAnswerSectionVM,
  DecisionGridVM,
  DecisionIntentVM,
  DecisionPriorityVM,
  DecisionTopGridVM,
  StructuredDecisionAnswerVM,
} from '@/types/viewModels/aiDecision'

const priorityTone = {
  routine_attention: 'neutral',
  focused_attention: 'primary',
  priority_inspection: 'warning',
  high_priority_inspection: 'danger',
} as const

const priorityMeanings: Record<ProcessedDecisionPriority['key'], string> = {
  routine_attention: '按常规节奏安排后续关注。',
  focused_attention: '建议优先安排后续核查。',
  priority_inspection: '建议优先安排现场核查。',
  high_priority_inspection: '优先安排现场核查。',
}

const persistenceLabels = {
  new: '新增热点', persistent: '持续热点', disappeared: '热点消退',
  other: '非持续热点状态', not_available: '暂无前期比较',
} as const

const lisaLabels = {
  HH: '高值—高值聚集', LL: '低值—低值聚集', HL: '高值空间离群',
  LH: '低值邻近高值区域', NS: '空间关联不显著',
} as const

const hotspotLabels: Record<string, string> = {
  hotspot_99: '99%显著热点', hotspot_95: '95%显著热点', hotspot_90: '90%热点提示',
  not_significant: '不显著', coldspot_90: '90%冷点提示', coldspot_95: '95%显著冷点', coldspot_99: '99%显著冷点',
}

const featureLabels: Record<string, string> = {
  temperature: '温度', relative_humidity: '相对湿度', precipitation: '降水', fvc: '植被覆盖度',
  population_density_km2: '人口密度', ground_impervious: '不透水地面', ground_permeable: '透水地面',
  infrastructure_light: '轻型基础设施', shelters: '遮蔽物', structure_general: '一般建筑结构',
  structure_high_risk: '高风险建筑结构', vegetation_high: '高大植被', vegetation_low: '低矮植被',
  waste_containers: '垃圾容器', water_accumulated: '积水', water_artificial: '人工水体', water_natural: '自然水体',
  temperature_squared: '温度平方项', relative_humidity_squared: '相对湿度平方项', precipitation_squared: '降水平方项',
  temperature_x_relative_humidity: '温度与相对湿度交互项', temperature_x_humidity: '温度与相对湿度交互项',
  temperature_x_precipitation: '温度与降水交互项',
}

const groupLabels: Record<string, string> = {
  climate: '气象背景关联', population: '人口背景', microhabitat: '微生境背景',
}

function priority(priority: ProcessedDecisionPriority): DecisionPriorityVM {
  return {
    key: priority.key,
    label: priority.label,
    meaning: priorityMeanings[priority.key],
    sourceLevel: priority.source_level,
    tone: priorityTone[priority.key],
  }
}

function regionDistrictCode(regionId: string) {
  return regionId === 'guangzhou' ? null : regionId.replace('district-', '')
}

function aggregateSummary(rows: ProcessedDecisionDistrictSummary[]) {
  const gridCount = rows.reduce((sum, item) => sum + item.grid_count, 0)
  return {
    gridCount,
    riskMean: gridCount === 0 ? 0 : rows.reduce((sum, item) => sum + item.risk_mean * item.grid_count, 0) / gridCount,
    riskMax: rows.length === 0 ? 0 : Math.max(...rows.map((item) => item.risk_max)),
    riskLevelCounts: [
      rows.reduce((sum, item) => sum + item.risk_level_1_count, 0),
      rows.reduce((sum, item) => sum + item.risk_level_2_count, 0),
      rows.reduce((sum, item) => sum + item.risk_level_3_count, 0),
      rows.reduce((sum, item) => sum + item.risk_level_4_count, 0),
    ] as [number, number, number, number],
    formalHotspotCount: rows.reduce((sum, item) => sum + item.formal_hotspot_count, 0),
    hotspotArea: rows.reduce((sum, item) => sum + item.hotspot_area_km2, 0),
    hotspotPopulation: rows.reduce((sum, item) => sum + item.hotspot_population, 0),
    poi: {
      school: rows.reduce((sum, item) => sum + item.hotspot_school_count, 0),
      hospital: rows.reduce((sum, item) => sum + item.hotspot_hospital_count, 0),
      park: rows.reduce((sum, item) => sum + item.hotspot_park_count, 0),
      market: rows.reduce((sum, item) => sum + item.hotspot_market_count, 0),
      square: rows.reduce((sum, item) => sum + item.hotspot_square_count, 0),
      total: rows.reduce((sum, item) => sum + item.hotspot_poi_total, 0),
    },
  }
}

function transitionLabel(record: ProcessedDecisionGridRecord) {
  if (record.transition_type === 'historical_to_future') return '历史重建 → 2026风险展望'
  if (record.transition_type === 'future_prediction') return '风险展望季度变化'
  if (record.transition_type === 'historical') return '历史季度变化'
  return '暂无相邻期比较'
}

function mapGrid(dataset: ProcessedDecisionDataset, record: ProcessedDecisionGridRecord): DecisionGridVM {
  const recommendation = record.recommendation
  const attribution = dataset.attributionByGrid.get(record.grid_id)
  const microhabitat = dataset.microhabitatByGrid.get(record.grid_id)
  const limitations = recommendation.limitations
    .map((code) => recommendation.limitation_messages[code] ?? code)
  if (record.is_out_of_training_domain && !limitations.some((item) => item.includes('训练范围'))) {
    limitations.push('部分环境特征超出监测样本训练范围，环境归因仅作辅助参考。')
  }
  if (record.risk_source === 'future_outlook' && !limitations.some((item) => item.includes('不包含正式环境归因'))) {
    limitations.push('2026风险展望不包含正式环境归因，仅展示静态微生境背景。')
  }
  return {
    id: record.grid_id,
    district: record.district,
    year: record.year,
    quarter: record.quarter,
    riskValue: record.risk_value,
    riskLevel: record.risk_level,
    riskSourceLabel: record.risk_source === 'future_outlook' ? '2026风险展望' : '历史风险重建',
    valueSourceLabel: record.value_source === 'observed' ? '实际监测' : record.value_source === 'spatial_estimation' ? '模型补齐' : '风险展望',
    hotspotLabel: hotspotLabels[record.hotspot_class] ?? record.hotspot_class,
    lisaLabel: lisaLabels[record.lisa_cluster],
    persistenceStatus: record.persistence_status,
    persistenceLabel: persistenceLabels[record.persistence_status],
    transitionLabel: transitionLabel(record),
    populationCount: record.population_count,
    poi: {
      school: record.poi_school_count, hospital: record.poi_hospital_count, park: record.poi_park_count,
      market: record.poi_market_count, square: record.poi_square_count, total: record.poi_total_count,
    },
    priority: priority(recommendation.decision_priority),
    actions: recommendation.recommended_actions.map((action) => ({
      id: action.action_id,
      title: action.title,
      description: action.description,
      actionMode: action.action_mode,
      actionModeLabel: { inspect: '核查', monitor: '监测', prepare: '准备', verify: '复核' }[action.action_mode],
      confidenceType: action.confidence_type,
      confidenceLabel: { official: '事实依据', candidate: '规则参考', informational: '辅助信息' }[action.confidence_type],
      requiresFieldVerification: action.requires_field_verification,
    })),
    evidence: [
      { id: 'risk', title: '风险事实', value: `${record.risk_level}级 · Rmax ${record.risk_value.toFixed(3)}`, source: record.risk_source === 'future_outlook' ? '风险展望数据' : '历史风险数据', tone: 'danger' },
      { id: 'gistar', title: 'Gi*空间统计', value: `${hotspotLabels[record.hotspot_class] ?? record.hotspot_class} · Z ${record.gi_zscore.toFixed(3)}`, source: '热点统计', tone: 'warning' },
      { id: 'lisa', title: 'LISA空间关联', value: lisaLabels[record.lisa_cluster], source: '空间关联统计', tone: 'primary' },
      { id: 'exposure', title: '人口与重点POI', value: `${record.population_count.toLocaleString('zh-CN')}人 · ${record.key_poi_count}处重点POI`, source: '网格与暴露统计', tone: 'info' },
    ],
    ruleTraces: recommendation.rule_traces.map((trace, index) => ({
      id: `${trace.rule_id}-${index}`,
      ruleId: trace.rule_id,
      ruleVersion: dataset.manifest.rulesetVersion,
      sourceLevel: trace.source_level,
      sourceIds: trace.source_ids,
      matchedFacts: JSON.stringify(trace.matched_facts),
      explanation: trace.explanation,
    })),
    limitations,
    attribution: attribution ? {
      modelVersion: attribution.model_version,
      scopeLabel: '基于2022—2025真实监测汇总的季度环境关联模型',
      isOutOfTrainingDomain: attribution.is_out_of_training_domain,
      contributions: attribution.top_contributions.map((item) => ({
        featureName: item.feature_name,
        label: featureLabels[item.feature_name] ?? item.feature_name,
        groupLabel: groupLabels[item.feature_group] ?? item.feature_group,
        strength: item.contribution_strength,
        direction: item.direction,
        directionLabel: item.direction === 'higher' ? '相对baseline推向较高方向' : '相对baseline推向较低方向',
      })),
    } : null,
    microhabitat: Object.entries(microhabitat?.profile ?? {}).map(([key, value]) => ({ key, label: featureLabels[key] ?? key, value })),
    provenance: recommendation.provenance,
  }
}

export function createProcessedDecisionPage(
  dataset: ProcessedDecisionDataset,
  query: AiDecisionQueryVM,
): AiDecisionPageVM {
  const districtCode = regionDistrictCode(query.regionId)
  const records = dataset.records.filter((record) => districtCode === null || record.district_code === districtCode)
  const districts = dataset.districtSummaries.filter((item) => districtCode === null || item.district_code === districtCode)
  const regionLabel = districtCode === null ? '广州市' : districts[0]?.district ?? records[0]?.district ?? '当前区县'
  const topRootRows = districts.flatMap((item) => item.top_priority_grids)
    .sort((first, second) => first.competition_rank - second.competition_rank)
    .slice(0, 10)
  const topGrids = topRootRows.map<DecisionTopGridVM>((item, index) => {
    const record = dataset.gridById.get(item.grid_id)
    if (!record) throw new Error(`区县摘要中的重点网格不存在：${item.grid_id}`)
    return {
      id: item.grid_id,
      rank: index + 1,
      district: record.district,
      riskValue: item.risk_value,
      riskLevel: item.risk_level,
      hotspotLabel: hotspotLabels[record.hotspot_class] ?? record.hotspot_class,
      priority: priority(record.recommendation.decision_priority),
    }
  })
  const selectedRecord = query.scope === 'grid' && query.selectedGridId
    ? records.find((record) => record.grid_id === query.selectedGridId) ?? null
    : null
  const future = query.quarterId.startsWith('2026-')
  return {
    context: {
      regionLabel,
      quarterLabel: query.quarterId.replace('-', ' '),
      scope: query.scope,
      scopeLabel: query.scope === 'grid' ? '网格核查' : '区县研判',
      riskSourceLabel: future ? '2026风险展望' : '历史风险重建',
      statement: future
        ? '2026风险展望下的预防性部署参考'
        : '基于历史风险重建、空间热点与环境线索的决策参考',
    },
    summary: aggregateSummary(districts),
    selectedGrid: selectedRecord ? mapGrid(dataset, selectedRecord) : null,
    topGrids,
    quickQuestions: ['解释当前风险', '给出核查建议', '查看重点暴露对象'],
    welcomeMessage: {
      id: `WELCOME-${query.quarterId}-${query.regionId}`,
      role: 'assistant',
      createdAt: '当前上下文',
      content: '你可以直接询问当前区域或网格的风险、热点、核查重点、环境线索与结果限制。回答会以右侧正式事实和规则依据为边界。',
    },
    disclaimer: '决策助手仅组织当前正式空间事实、透明规则与结构化建议；智能问答不会改变风险、热点或候选核查优先级。',
  }
}

function includesAny(question: string, words: string[]) {
  return words.some((word) => question.includes(word))
}

/** 即时问答只选择并重排现有 ViewModel 字段，不推导新优先级或行动。 */
export function createDecisionQuestionAnswer(page: AiDecisionPageVM, question: string): StructuredDecisionAnswerVM {
  const grid = page.selectedGrid
  let intent: DecisionIntentVM = 'general'
  if (includesAny(question, ['优先级', '为什么'])) intent = 'priority'
  else if (includesAny(question, ['风险', '热点', '证据'])) intent = 'risk'
  else if (includesAny(question, ['核查', '建议', '行动'])) intent = 'inspection'
  else if (includesAny(question, ['暴露', '人口', '学校', '医院', 'POI'])) intent = 'exposure'
  else if (includesAny(question, ['环境', '归因', '线索', '微生境'])) intent = 'environment'
  else if (includesAny(question, ['限制', '不确定'])) intent = 'limitations'

  const sections: DecisionAnswerSectionVM[] = []
  if (grid) {
    if (intent === 'priority' || intent === 'general') sections.push({ id: 'priority', title: '候选核查优先级', items: [`${grid.priority.label}：${grid.priority.meaning}`, `风险等级 ${grid.riskLevel}，${grid.hotspotLabel}，${grid.persistenceLabel}`] })
    if (intent === 'risk' || intent === 'general') sections.push({ id: 'risk', title: '风险与空间证据', items: grid.evidence.map((item) => `${item.title}：${item.value}`) })
    if (intent === 'inspection' || intent === 'general') sections.push({ id: 'actions', title: '核查建议', items: grid.actions.map((item) => `${item.title}：${item.description}`) })
    if (intent === 'exposure') sections.push({ id: 'exposure', title: '暴露对象', items: [`人口 ${grid.populationCount.toLocaleString('zh-CN')} 人`, `学校${grid.poi.school}、医院${grid.poi.hospital}、市场${grid.poi.market}、公园${grid.poi.park}、广场${grid.poi.square}`] })
    if (intent === 'environment') sections.push({ id: 'environment', title: '环境核查线索', items: grid.attribution ? grid.attribution.contributions.slice(0, 5).map((item) => `${item.label}：贡献强度 ${item.strength.toFixed(3)}，${item.directionLabel}`) : ['当前时间片不包含正式环境归因，仅可查看静态微生境背景。'] })
    if (intent === 'limitations') sections.push({ id: 'limitations', title: '限制说明', items: grid.limitations })
  } else {
    sections.push({ id: 'district', title: '区县决策摘要', items: [`覆盖${page.summary.gridCount.toLocaleString('zh-CN')}个网格，平均Rmax ${page.summary.riskMean.toFixed(3)}`, `正式热点${page.summary.formalHotspotCount}格，热点暴露人口${page.summary.hotspotPopulation.toLocaleString('zh-CN')}人`, `可从右侧重点网格进入逐格建议和规则追踪。`] })
  }
  return {
    id: `ANSWER-${Date.now()}`,
    intent,
    title: grid ? `${grid.id} 决策事实回答` : `${page.context.regionLabel} 决策摘要回答`,
    summary: page.context.statement,
    sections,
    limitations: grid?.limitations ?? [page.context.statement],
  }
}
