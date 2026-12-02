import type { DecisionPriorityKey, ProcessedDecisionGridRecord } from '@/types/processedDecision'
import type { ProcessedDashboardDataset } from '@/types/processedDashboard'
import type { ProcessedHotspotExposure } from '@/types/processedHotspot'
import type {
  ProcessedGridFeature,
  ProcessedRiskOutlook,
  ProcessedRiskReconstruction,
} from '@/types/processedRisk'
import type { RegionId } from '@/types/viewModels/common'
import type {
  DashboardDistrictRankVM,
  DashboardPageVM,
  DashboardQueryVM,
  DashboardTrendPointVM,
} from '@/types/viewModels/dashboard'

const FORMAL_HOTSPOT_CLASSES = new Set(['hotspot_95', 'hotspot_99'])

type DashboardRiskRecord = ProcessedRiskReconstruction | ProcessedRiskOutlook

function getRiskValue(record: DashboardRiskRecord) {
  return 'risk_score_outlook' in record
    ? record.risk_score_outlook
    : record.risk_score_reconstructed
}

function currentRiskRecords(dataset: ProcessedDashboardDataset['risk']) {
  return dataset.mode === 'future-outlook' ? dataset.outlooks : dataset.reconstructions
}

function yearRiskRecords(
  dataset: ProcessedDashboardDataset['risk'],
  quarter: 1 | 2 | 3 | 4,
) {
  return dataset.mode === 'future-outlook'
    ? dataset.yearOutlooks[quarter]
    : dataset.yearReconstructions[quarter]
}

function mean(values: number[]) {
  return values.length === 0
    ? 0
    : values.reduce((total, value) => total + value, 0) / values.length
}

function regionFor(dataset: ProcessedDashboardDataset, regionId: RegionId) {
  const region = dataset.risk.manifest.regions.find((item) => item.id === regionId)
  if (!region) throw new Error(`processed 数据中不存在区域：${regionId}`)
  return region
}

function filterFeatures(
  features: ProcessedGridFeature[],
  districtCode: string | null,
) {
  return districtCode === null
    ? features
    : features.filter((feature) => feature.district_code === districtCode)
}

function sumExposure(rows: ProcessedHotspotExposure[]) {
  return rows.reduce((total, row) => total + row.hotspot_population, 0)
}

function districtIdByCode(dataset: ProcessedDashboardDataset) {
  return new Map(
    dataset.risk.manifest.regions
      .filter((region) => region.districtCode !== null)
      .map((region) => [region.districtCode!, region.id]),
  )
}

function createRanking(
  dataset: ProcessedDashboardDataset,
  query: DashboardQueryVM,
  districtCode: string | null,
): DashboardDistrictRankVM[] {
  const idByCode = districtIdByCode(dataset)
  return dataset.hotspot.exposure
    .filter((row) =>
      row.year === query.year &&
      row.quarter === query.quarter &&
      (districtCode === null || row.district_code === districtCode),
    )
    .map((row) => ({
      rank: 0,
      districtId: idByCode.get(row.district_code) ?? `district-${row.district_code}`,
      districtName: row.district,
      formalHotspotCount: row.hotspot_grid_count,
      hotspotExposedPopulation: row.hotspot_population,
    }))
    .sort((first, second) =>
      second.hotspotExposedPopulation - first.hotspotExposedPopulation ||
      second.formalHotspotCount - first.formalHotspotCount ||
      first.districtName.localeCompare(second.districtName, 'zh-CN'),
    )
    .map((row, index) => ({ ...row, rank: index + 1 }))
}

function createTrend(
  dataset: ProcessedDashboardDataset,
  validGridIds: Set<string>,
): DashboardTrendPointVM[] {
  return ([1, 2, 3, 4] as const).map((quarter) => {
    const records = yearRiskRecords(dataset.risk, quarter).filter((record) =>
      validGridIds.has(record.grid_id),
    )
    return {
      quarter,
      meanRiskScore: mean(records.map(getRiskValue)),
      highRiskGridCount: records.filter((record) => record.risk_level_code === 4).length,
    }
  })
}

function priorityLabel(priority: DecisionPriorityKey | null) {
  if (priority === 'high_priority_inspection') return '高优先级核查'
  if (priority === 'priority_inspection') return '优先核查'
  if (priority === 'focused_attention') return '重点关注'
  if (priority === 'routine_attention') return '常规关注'
  return null
}

function createInsight(records: ProcessedDecisionGridRecord[], periodLabel: string) {
  const priorityGridCount = records.filter(
    (record) => record.recommendation.decision_priority.key === 'priority_inspection',
  ).length
  const highPriorityGridCount = records.filter(
    (record) => record.recommendation.decision_priority.key === 'high_priority_inspection',
  ).length
  const top = [...records].sort(
    (first, second) => first.competition_rank - second.competition_rank,
  )[0] ?? null
  const topPriority = top?.recommendation.decision_priority.key ?? null
  return {
    priorityGridCount,
    highPriorityGridCount,
    topCandidateGridId: top?.grid_id ?? null,
    topCandidatePriority: topPriority,
    topCandidatePriorityLabel: priorityLabel(topPriority),
    recommendedActionTitles: top?.recommendation.recommended_actions.map((action) => action.title) ?? [],
    title: top ? `${top.grid_id} 为当前首位候选核查网格` : '当前区域暂无候选核查网格',
    summary: top
      ? `${periodLabel}下，候选分级为${priorityLabel(topPriority) ?? '待核查'}；候选核查动作由正式规则生成。`
      : `${periodLabel}下暂无可展示的候选核查建议。`,
    evidence: '仅汇总当前风险、空间热点与候选核查事实，不改变正式分析结果。',
  }
}

/**
 * 将 M2 风险、M3 空间统计和 M5 确定性决策事实合并为首页唯一 ViewModel。
 * 此处只做既有正式字段关联和统计，不重新执行热点、优先级或建议规则。
 */
export function createProcessedDashboardPage(
  dataset: ProcessedDashboardDataset,
  query: DashboardQueryVM,
): DashboardPageVM {
  const region = regionFor(dataset, query.regionId)
  const features = filterFeatures(dataset.risk.features, region.districtCode)
  const validGridIds = new Set(features.map((feature) => feature.grid_id))
  const featureById = new Map(features.map((feature) => [feature.grid_id, feature]))
  const riskRecords = currentRiskRecords(dataset.risk).filter((record) =>
    validGridIds.has(record.grid_id),
  )
  const hotspotRecords = dataset.hotspot.records.filter((record) =>
    validGridIds.has(record.grid_id),
  )
  const hotspotById = new Map(hotspotRecords.map((record) => [record.grid_id, record]))
  const decisionRecords = dataset.decision.records.filter((record) =>
    validGridIds.has(record.grid_id),
  )
  const decisionById = new Map(decisionRecords.map((record) => [record.grid_id, record]))
  const idByCode = districtIdByCode(dataset)

  const mapGrids = riskRecords.map((riskRecord) => {
    const feature = featureById.get(riskRecord.grid_id)
    const hotspot = hotspotById.get(riskRecord.grid_id)
    const decision = decisionById.get(riskRecord.grid_id)
    if (!feature || !hotspot || !decision) {
      throw new Error(`首页跨模块关联缺少正式记录：${riskRecord.grid_id}`)
    }
    const formalHotspot = FORMAL_HOTSPOT_CLASSES.has(hotspot.hotspot_class)
    if (decision.is_formal_hotspot !== formalHotspot) {
      throw new Error(`首页热点事实与 Decision Facts 不一致：${riskRecord.grid_id}`)
    }
    return {
      gridId: riskRecord.grid_id,
      districtId: idByCode.get(feature.district_code) ?? `district-${feature.district_code}`,
      districtName: feature.district,
      riskValue: getRiskValue(riskRecord),
      riskLevel: riskRecord.risk_level_code,
      formalHotspot,
      gistarClass: hotspot.hotspot_class,
      candidatePriority: decision.recommendation.decision_priority.key,
    }
  })

  const exposureRows = dataset.hotspot.exposure.filter((row) =>
    row.year === query.year &&
    row.quarter === query.quarter &&
    (region.districtCode === null || row.district_code === region.districtCode),
  )
  const periodType = query.year === 2026 ? 'future_outlook' : 'historical_reconstruction'
  const periodLabel = query.year === 2026
    ? `2026风险展望 · Q${query.quarter}`
    : `${query.year} Q${query.quarter} 历史风险重建`
  const sourceNote = query.year === 2026
    ? '基于正式风险展望与空间统计结果，为预防性部署提供候选参考，届时仍需结合现场监测确认。'
    : '基于监测约束历史风险重建、正式空间统计与确定性决策事实。'
  const defaultSelectedGridId = [...decisionRecords]
    .sort((first, second) => first.competition_rank - second.competition_rank)[0]?.grid_id ?? null

  return {
    query: { ...query },
    regionLabel: region.label,
    periodType,
    periodLabel,
    sourceNote,
    kpis: {
      highRiskGridCount: riskRecords.filter((record) => record.risk_level_code === 4).length,
      persistentHotspotCount: decisionRecords.filter(
        (record) => record.persistence_status === 'persistent',
      ).length,
      formalHotspotExposedPopulation: sumExposure(exposureRows),
      meanRiskScore: mean(riskRecords.map(getRiskValue)),
    },
    map: {
      grids: mapGrids,
      geometry: {
        type: 'FeatureCollection',
        features: dataset.risk.geometry.features.filter((feature) => validGridIds.has(feature.id)),
      },
      analysisGeometry: dataset.risk.geometry,
      selectedGridId: query.gridId && validGridIds.has(query.gridId) ? query.gridId : null,
      defaultSelectedGridId,
    },
    ranking: createRanking(dataset, query, region.districtCode),
    trend: createTrend(dataset, validGridIds),
    insight: createInsight(decisionRecords, periodLabel),
  }
}
