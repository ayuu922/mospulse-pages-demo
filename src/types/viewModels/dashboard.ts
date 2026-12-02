import type { DecisionPriorityKey } from '@/types/processedDecision'
import type { GiStarClass } from '@/types/processedHotspot'
import type { QuarterNumber, RegionId } from './common'
import type { GridGeometryCollectionVM, RiskLevelVM } from './map'

export interface DashboardQueryVM {
  year: number
  quarter: QuarterNumber
  regionId: RegionId
  gridId?: string
}

export type DashboardPeriodTypeVM = 'historical_reconstruction' | 'future_outlook'

export interface DashboardKpiVM {
  highRiskGridCount: number
  persistentHotspotCount: number
  formalHotspotExposedPopulation: number
  meanRiskScore: number
}

export interface DashboardGridVM {
  gridId: string
  districtId: RegionId
  districtName: string
  riskValue: number
  riskLevel: RiskLevelVM
  formalHotspot: boolean
  gistarClass: GiStarClass
  candidatePriority: DecisionPriorityKey
}

export type DashboardPoiTypeVM = 'school' | 'hospital' | 'market'

export interface DashboardPoiVM {
  poiId: string
  name: string | null
  poiType: DashboardPoiTypeVM
  longitude: number
  latitude: number
  districtId: RegionId
  districtName: string
  gridId: string
}

export interface DashboardPoiCatalogVM {
  totalCount: number
  typeCounts: Record<DashboardPoiTypeVM, number>
  districtTypeCounts: Record<RegionId, Record<DashboardPoiTypeVM, number>>
  pois: DashboardPoiVM[]
}

export type DashboardMapMode = 'risk-level' | 'rmax' | 'hotspot'

export interface DashboardMapVM {
  grids: DashboardGridVM[]
  geometry: GridGeometryCollectionVM
  /** 全市正式 geometry 仅供地址范围判定；地图仍渲染当前 region 的 geometry。 */
  analysisGeometry?: GridGeometryCollectionVM
  selectedGridId: string | null
  defaultSelectedGridId: string | null
}

export interface DashboardDistrictRankVM {
  rank: number
  districtId: RegionId
  districtName: string
  formalHotspotCount: number
  hotspotExposedPopulation: number
}

export interface DashboardTrendPointVM {
  quarter: QuarterNumber
  meanRiskScore: number
  highRiskGridCount: number
}

export interface DashboardInsightVM {
  priorityGridCount: number
  highPriorityGridCount: number
  topCandidateGridId: string | null
  topCandidatePriority: DecisionPriorityKey | null
  topCandidatePriorityLabel: string | null
  recommendedActionTitles: string[]
  title: string
  summary: string
  evidence: string
}

/** 首页只消费此契约；processed 原始字段、跨模块关联和统计口径均停留在 Adapter 层。 */
export interface DashboardPageVM {
  query: DashboardQueryVM
  regionLabel: string
  periodType: DashboardPeriodTypeVM
  periodLabel: string
  sourceNote: string
  kpis: DashboardKpiVM
  map: DashboardMapVM
  ranking: DashboardDistrictRankVM[]
  trend: DashboardTrendPointVM[]
  insight: DashboardInsightVM
}
