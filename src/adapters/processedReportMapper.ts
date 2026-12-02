import { formalHotspotPresentation } from '@/config/mapPresentation'
import { getEnvironmentFeatureLabel } from '@/adapters/processedMicrohabitatMapper'
import type { ProcessedReportDataset, ProcessedReportGridRecord, ProcessedReportRegionRecord } from '@/types/processedReport'
import type { DecisionBriefVM, ExportContextQueryVM } from '@/types/viewModels/report'

const lisaLabels: Record<string, string> = {
  HH: '高值—高值聚集（HH）',
  LL: '低值—低值聚集（LL）',
  HL: '高值空间离群（HL）',
  LH: '低值邻近高值区域（LH）',
  NS: '空间关联不显著（NS）',
}

const persistenceLabels: Record<string, string> = {
  new: '新增热点',
  persistent: '持续热点',
  disappeared: '热点消退',
  other: '暂无持续性结论',
  not_available: '暂无持续性结论',
}

const hotspotLabels: Record<string, string> = {
  hotspot_99: formalHotspotPresentation.hotspot_99.label,
  hotspot_95: formalHotspotPresentation.hotspot_95.label,
  hotspot_90: '热点 90%',
  not_significant: '不显著',
  coldspot_90: '冷点 90%',
  coldspot_95: '冷点 95%',
  coldspot_99: '冷点 99%',
}

const priorityLabels: Record<string, string> = {
  routine_attention: '常规关注',
  focused_attention: '重点关注',
  priority_inspection: '优先核查',
  high_priority_inspection: '高优先级核查',
}

const MAX_ACTIONS = 5
const MAX_ATTRIBUTIONS = 3

function displayRiskLevel(value: string) {
  return /^(?:IV|Ⅳ)级?$/i.test(value.trim()) ? 'Ⅳ 高度风险' : value
}

const regionalActions = [
  { id: 'regional-formal-hotspots', title: '优先复核正式热点', description: '优先复核正式热点及周边高风险网格。' },
  { id: 'regional-key-places', title: '安排重点场所核查', description: '对热点范围内学校、医院、市场等重点场所安排现场核查。' },
  { id: 'regional-breeding-environment', title: '补充环境检查', description: '结合蚊媒监测补充检查积水、排水与潜在孳生环境。' },
]

function unique(items: string[]) {
  return [...new Set(items)]
}

function displayHotspotLabel(value: string | undefined) {
  return value ? hotspotLabels[value] ?? '暂无热点结论' : '暂无热点结论'
}

function displayLisaLabel(value: string | undefined) {
  return value ? lisaLabels[value] ?? '暂无 LISA 结论' : '暂无 LISA 结论'
}

function displayPersistenceLabel(value: string | undefined) {
  return value ? persistenceLabels[value] ?? '暂无持续性结论' : '暂无持续性结论'
}

function normalizeLimitation(value: string) {
  if (value.includes('LIMIT_NO_2026_ATTRIBUTION') || (value.includes('2026') && value.includes('归因'))) {
    return '2026风险展望不提供正式环境归因，仅展示静态微生境背景。'
  }
  if (value.includes('LIMIT_SPATIAL_ESTIMATION') || value.includes('空间模型补齐')) {
    return '部分区域为历史风险重建结果，需结合现场核查。'
  }
  if (value.includes('比赛版') || value.includes('候选现场核查排序参考')) return '核查建议仅作辅助参考。'
  if (/^[A-Z][A-Z0-9_:-]+$/.test(value)) return '当前结果需结合现场核查。'
  return value
}

function presentationSources(provenance: string[], future: boolean, hasAttribution: boolean, isGrid: boolean) {
  const labels = provenance.map((source) => {
    const normalized = source.toLowerCase()
    if (normalized.includes('risk')) return future ? '风险：2026风险展望' : '风险：历史风险重建'
    if (normalized.includes('hotspot') || normalized.includes('gistar') || normalized.includes('lisa')) return isGrid ? '热点：Gi*与LISA' : '热点：Gi*统计'
    if (!future && (normalized.includes('attribution') || normalized.includes('shap') || normalized.includes('environment'))) return '环境：季度关联分析'
    return 'MosPulse 正式成果数据'
  })
  if (!labels.some((item) => item.startsWith('风险：'))) labels.push(future ? '风险：2026风险展望' : '风险：历史风险重建')
  if (!labels.some((item) => item.startsWith('热点：'))) labels.push(isGrid ? '热点：Gi*与LISA' : '热点：Gi*统计')
  if (hasAttribution && !future && !labels.some((item) => item.startsWith('环境：'))) labels.push('环境：季度关联分析')
  return unique(labels)
}

function regionalExposure(regions: ProcessedReportRegionRecord[]) {
  return {
    population: Math.round(regions.reduce((sum, item) => sum + (item.hotspot_population ?? 0), 0)),
    schools: Math.round(regions.reduce((sum, item) => sum + (item.hotspot_school_count ?? 0), 0)),
    hospitals: Math.round(regions.reduce((sum, item) => sum + (item.hotspot_hospital_count ?? 0), 0)),
    markets: Math.round(regions.reduce((sum, item) => sum + (item.hotspot_market_count ?? 0), 0)),
  }
}

function priorityLabel(grid: ProcessedReportGridRecord | null) {
  if (!grid) return '范围级核查建议'
  return priorityLabels[grid.decision_priority?.key ?? ''] ?? '辅助核查'
}

function createConclusion(
  grid: ProcessedReportGridRecord | null,
  query: ExportContextQueryVM,
  riskValue: number,
  valueSourceLabel: string,
  gridCount: number,
  formalHotspotCount: number,
  giLabel: string,
  lisaLabel: string,
  decisionLabel: string,
) {
  if (grid) {
    return `${valueSourceLabel}显示，当前网格风险等级为${displayRiskLevel(grid.risk_level)}，Rmax 为 ${riskValue.toFixed(2)}；Gi*结果为${giLabel}，LISA为${lisaLabel}，当前核查优先级为${decisionLabel}。`
  }
  return `当前${query.regionName}共 ${gridCount.toLocaleString('zh-CN')} 个分析网格，区域平均 Rmax 为 ${riskValue.toFixed(2)}，识别正式热点网格 ${formalHotspotCount.toLocaleString('zh-CN')} 个。结果用于辅助掌握区域风险与热点分布，不构成官方区县风险排名。`
}

export function createProcessedDecisionBrief(dataset: ProcessedReportDataset, query: ExportContextQueryVM, generatedAt = new Date().toISOString()): DecisionBriefVM {
  const grid = dataset.selectedGrid
  const future = query.year === 2026
  const periodLabel = `${query.year}年第${query.quarter}季度 · ${future ? '2026风险展望' : '历史风险重建'}`
  const districtCode = query.regionId.startsWith('district-') ? query.regionId.slice('district-'.length) : query.regionId
  const regions = query.regionId === 'guangzhou' ? dataset.regions : dataset.regions.filter((item) => item.district_code === districtCode)
  const gridCount = regions.reduce((sum, item) => sum + (item.grid_count ?? 0), 0)
  const regionalRisk = gridCount > 0 ? regions.reduce((sum, item) => sum + (item.risk_mean ?? 0) * (item.grid_count ?? 0), 0) / gridCount : Number.NaN
  const riskValue = grid?.risk_value ?? regionalRisk
  if (!Number.isFinite(riskValue)) throw new Error('当前范围缺少正式风险结果，无法生成简报')

  const valueSourceLabel = future ? '2026风险展望' : grid?.value_source === 'observed' ? '实际监测' : '历史风险重建'
  const giLabel = grid ? displayHotspotLabel(grid.hotspot_class) : null
  const lisaLabel = grid ? displayLisaLabel(grid.lisa_cluster) : null
  const persistenceLabel = grid ? displayPersistenceLabel(grid.persistence_status) : null
  const decisionLabel = priorityLabel(grid)
  const formalHotspotCount = regions.reduce((sum, item) => sum + (item.formal_hotspot_count ?? 0), 0)
  const exposure = grid
    ? {
        population: Math.round(grid.population_count ?? 0),
        schools: Math.round(grid.poi_school_count ?? 0),
        hospitals: Math.round(grid.poi_hospital_count ?? 0),
        markets: Math.round(grid.poi_market_count ?? 0),
      }
    : regionalExposure(regions)
  const attribution = !future && grid?.attribution
    ? [...grid.attribution]
      .sort((first, second) => Math.abs(second.strength) - Math.abs(first.strength))
      .slice(0, MAX_ATTRIBUTIONS)
      .map((item) => ({ ...item, label: getEnvironmentFeatureLabel(item.label), strength: Number(item.strength) }))
    : null
  const rawActions = grid?.actions ?? []
  const actions = grid
    ? rawActions.slice(0, MAX_ACTIONS).map((item) => ({ id: item.action_id, title: item.title, description: item.description }))
    : regionalActions
  const limitations = unique([...(grid?.limitations ?? [])].map(normalizeLimitation))
  if (future && !limitations.some((item) => item.includes('现场监测确认'))) limitations.push('2026风险展望用于预防性部署参考，届时仍需结合现场监测确认。')
  const sources = presentationSources(grid?.provenance ?? [], future, Boolean(attribution?.length), Boolean(grid))
  const riskSummary = grid
    ? `${valueSourceLabel}显示，当前网格 Rmax 为 ${riskValue.toFixed(2)}，风险等级为 ${displayRiskLevel(grid.risk_level)}。`
    : `当前区域 ${gridCount.toLocaleString('zh-CN')} 个网格平均 Rmax 为 ${riskValue.toFixed(2)}，Ⅳ级网格 ${regions.reduce((sum, item) => sum + (item.risk_level_4_count ?? 0), 0).toLocaleString('zh-CN')} 个。`
  const hotspotSummary = grid
    ? `Gi*结果为${giLabel ?? '暂无热点结论'}，LISA为${lisaLabel ?? '暂无 LISA 结论'}，持续状态为${persistenceLabel ?? '暂无持续性结论'}。`
    : `当前区域共有 ${formalHotspotCount.toLocaleString('zh-CN')} 个正式显著热点网格。`

  return {
    header: { title: grid ? `网格 ${grid.grid_id} 蚊媒风险研判简报` : `${query.regionName}蚊媒风险研判简报`, subtitle: '城市蚊媒风险空间智能研判与辅助决策平台' },
    context: { ...query, periodType: future ? 'future_outlook' : 'historical_reconstruction', periodLabel, generatedAt },
    conclusion: createConclusion(grid, query, riskValue, valueSourceLabel, gridCount, formalHotspotCount, giLabel ?? '暂无热点结论', lisaLabel ?? '暂无 LISA 结论', decisionLabel),
    risk: { value: riskValue, level: grid ? displayRiskLevel(grid.risk_level) : '区域汇总', valueSourceLabel, summary: riskSummary },
    hotspot: { formalHotspot: grid ? Boolean(grid.is_formal_hotspot) : formalHotspotCount > 0, formalHotspotCount: grid ? Number(Boolean(grid.is_formal_hotspot)) : formalHotspotCount, giClass: giLabel, lisaCluster: lisaLabel, persistence: persistenceLabel, summary: hotspotSummary },
    exposure,
    microhabitat: grid && (grid.microhabitat || future) ? { profile: grid.microhabitat ?? {}, attribution } : null,
    decision: {
      priorityLabel: decisionLabel,
      priorityMeaning: grid ? '依据当前风险与热点事实安排。' : '依据当前正式热点、风险与暴露事实安排。',
      actions,
      hasMoreActions: grid ? rawActions.length > MAX_ACTIONS : false,
    },
    sources,
    limitations,
    generatedAt,
  }
}
