import { riskClassificationText } from '@/config/riskClassification'
import type { DecisionPriorityKey } from '@/types/processedDecision'
import type { GiStarClass } from '@/types/processedHotspot'
import type { RegionId, QuarterNumber } from '@/types/viewModels/common'
import type { GridGeometryCollectionVM, RiskLevelVM } from '@/types/viewModels/map'
import type { DashboardPoiCatalogVM, DashboardQueryVM, DashboardPageVM } from '@/types/viewModels/dashboard'
import type { DataAdapter } from './dataAdapter'
import { createEmptyResult, createReadyResult } from './dataAdapter'

interface DemoData {
  metadata: { district: string; districtCode: string; year: number; gridCount: number }
  grids: {
    type: 'FeatureCollection'
    features: Array<{
      properties: Record<string, unknown>
      geometry: { type: string; coordinates: unknown }
    }>
  }
  quarters: Record<string, {
    features: Record<string, unknown>[]
    observations: Record<string, unknown>[]
    reconstructions: Record<string, unknown>[]
    gistar: Record<string, unknown>[]
    lisa: Record<string, unknown>[]
    attribution: Record<string, unknown>[]
    decision: Record<string, unknown>[]
  }>
  pois: Record<string, unknown>[]
}

let dataPromise: Promise<DemoData> | null = null

function loadData(): Promise<DemoData> {
  dataPromise ??= fetch(import.meta.env.BASE_URL + 'data/demo.json').then(async (response) => {
    if (!response.ok) throw new Error(`静态演示数据加载失败：${response.status}`)
    return response.json() as Promise<DemoData>
  })
  return dataPromise
}

function hotspotClass(value: unknown): GiStarClass {
  const classes: GiStarClass[] = [
    'hotspot_99',
    'hotspot_95',
    'hotspot_90',
    'not_significant',
    'coldspot_90',
    'coldspot_95',
    'coldspot_99',
  ]
  return typeof value === 'string' && classes.includes(value as GiStarClass)
    ? value as GiStarClass
    : 'not_significant'
}

function geometryFor(data: DemoData): GridGeometryCollectionVM {
  return {
    type: 'FeatureCollection',
    features: data.grids.features.map((feature) => ({
      id: String(feature.properties.grid_id),
      geometry: feature.geometry as GridGeometryCollectionVM['features'][number]['geometry'],
    })),
  }
}

function makeDashboard(data: DemoData, query: DashboardQueryVM): DashboardPageVM {
  const quarter = data.quarters[String(query.quarter)]
  if (!quarter) throw new Error(`静态演示缺少 Q${query.quarter} 数据`)

  const reconstructions = new Map(quarter.reconstructions.map((row) => [String(row.grid_id), row]))
  const hotspots = new Map(quarter.gistar.map((row) => [String(row.grid_id), row]))
  const districtSummary = quarter.decision.find(
    (row) => String(row.district_code) === data.metadata.districtCode,
  )
  const priorityByGrid = new Map<string, DecisionPriorityKey>()
  const topCandidates = Array.isArray(districtSummary?.top_priority_grids)
    ? districtSummary.top_priority_grids as Array<Record<string, unknown>>
    : []
  topCandidates.forEach((candidate) => {
    const id = String(candidate.grid_id ?? '')
    const priority = candidate.decision_priority
    if (
      id
      && typeof priority === 'string'
      && ['routine_attention', 'focused_attention', 'priority_inspection', 'high_priority_inspection'].includes(priority)
    ) {
      priorityByGrid.set(id, priority as DecisionPriorityKey)
    }
  })

  const gridRows = quarter.features.map((feature) => {
    const gridId = String(feature.grid_id)
    const reconstruction = reconstructions.get(gridId)
    const hotspot = hotspots.get(gridId)
    const riskValue = Number(reconstruction?.risk_score_reconstructed ?? 0)
    const riskLevel = Number(reconstruction?.risk_level_code ?? 1) as RiskLevelVM
    const hotspotType = hotspotClass(hotspot?.hotspot_class)
    const formalHotspot = hotspotType === 'hotspot_95' || hotspotType === 'hotspot_99'
    return {
      gridId,
      districtId: 'district-440106' as RegionId,
      districtName: data.metadata.district,
      riskValue,
      riskLevel,
      formalHotspot,
      gistarClass: hotspotType,
      candidatePriority: priorityByGrid.get(gridId) ?? 'routine_attention',
    }
  })

  const monitoredCount = quarter.observations.length
  const meanRiskScore = Number(districtSummary?.risk_mean ?? 0)
  const top = [...gridRows].sort((first, second) => second.riskValue - first.riskValue).slice(0, 5)
  const highRiskGridCount = Number(districtSummary?.risk_level_4_count ?? 0)
  const formalHotspotCount = Number(districtSummary?.formal_hotspot_count ?? 0)
  const exposedPopulation = Number(districtSummary?.hotspot_population ?? 0)
  const kpis = {
    highRiskGridCount,
    persistentHotspotCount: formalHotspotCount,
    formalHotspotExposedPopulation: exposedPopulation,
    meanRiskScore,
  }
  const geometry = geometryFor(data)

  return {
    query,
    regionLabel: data.metadata.district,
    periodType: 'historical_reconstruction',
    periodLabel: `${query.year} 年 Q${query.quarter}`,
    sourceNote: '基于 2025 年天河区历史风险重建数据；监测记录覆盖范围见季度指标。',
    kpis,
    map: {
      grids: gridRows,
      geometry,
      selectedGridId: query.gridId ?? null,
      defaultSelectedGridId: top[0]?.gridId ?? null,
    },
    ranking: [{
      rank: 1,
      districtId: 'district-440106' as RegionId,
      districtName: data.metadata.district,
      formalHotspotCount,
      hotspotExposedPopulation: exposedPopulation,
    }],
    trend: ([1, 2, 3, 4] as const).map((quarterNumber) => {
      const rows = data.quarters[String(quarterNumber)]?.reconstructions ?? []
      const riskValues = rows.map((row) => Number(row.risk_score_reconstructed)).filter(Number.isFinite)
      return {
        quarter: quarterNumber,
        meanRiskScore: riskValues.length
          ? riskValues.reduce((sum, value) => sum + value, 0) / riskValues.length
          : 0,
        highRiskGridCount: rows.filter((row) => Number(row.risk_level_code) === 4).length,
      }
    }),
    insight: {
      priorityGridCount: gridRows.length,
      highPriorityGridCount: highRiskGridCount,
      topCandidateGridId: top[0]?.gridId ?? null,
      topCandidatePriority: top[0] ? top[0].candidatePriority : null,
      topCandidatePriorityLabel: top[0]
        ? riskClassificationText[top[0].riskLevel].label
        : null,
      recommendedActionTitles: ['优先核查高风险网格', '结合热点分布安排现场复核'],
      title: '天河区风险态势',
      summary: `当前 Q${query.quarter} 的历史重建平均 Rmax 为 ${meanRiskScore.toFixed(2)}；${monitoredCount} 个网格有同期监测记录。`,
      evidence: '风险来自历史重建结果，热点和决策事实来自对应季度处理资产。',
    },
  }
}

function makePoiCatalog(data: DemoData): DashboardPoiCatalogVM {
  const pois = data.pois.map((poi) => ({
    poiId: String(poi.poi_id),
    name: typeof poi.name === 'string' ? poi.name : null,
    poiType: (poi.poi_type === 'hospital'
      ? 'hospital'
      : poi.poi_type === 'market'
        ? 'market'
        : 'school') as 'school' | 'hospital' | 'market',
    longitude: Number(poi.wgs84_lon),
    latitude: Number(poi.wgs84_lat),
    districtId: 'district-440106' as RegionId,
    districtName: data.metadata.district,
    gridId: String(poi.grid_id),
  }))
  const typeCounts = { school: 0, hospital: 0, market: 0 }
  pois.forEach((poi) => { typeCounts[poi.poiType] += 1 })
  const noPublishedCitywideCounts = { school: 0, hospital: 0, market: 0 }
  return {
    totalCount: pois.length,
    typeCounts,
    districtTypeCounts: {
      guangzhou: noPublishedCitywideCounts,
      'district-440106': typeCounts,
    },
    pois,
  }
}

export const pagesDemoAdapter: DataAdapter = {
  async loadDashboard(query) {
    return createReadyResult(
      makeDashboard(await loadData(), query),
      'processed',
      '已加载天河区精选历史重建数据',
    )
  },
  async loadDashboardPoiCatalog() {
    return createReadyResult(
      makePoiCatalog(await loadData()),
      'processed',
      '已加载天河区静态 POI 目录',
    )
  },
  async loadDataCenter() {
    return createEmptyResult('processed', '当前静态演示提供风险态势首页')
  },
  async loadDataManagement() {
    return createEmptyResult('processed', '当前静态演示提供风险态势首页')
  },
  async loadRiskForecast() {
    return createEmptyResult('processed', '当前静态演示提供风险态势首页')
  },
  async loadRiskGridDetail() {
    return createEmptyResult('processed', '请从首页地图查看网格信息')
  },
  async loadHotspotAnalysis() {
    return createEmptyResult('processed', '当前静态演示提供风险态势首页')
  },
  async loadMicrohabitat() {
    return createEmptyResult('processed', '当前静态演示提供风险态势首页')
  },
  async loadAiDecision() {
    return createEmptyResult('processed', '静态演示不连接在线决策服务')
  },
  async loadRiskScene() {
    return createEmptyResult('processed', '静态演示不加载三维场景')
  },
}
