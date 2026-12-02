/**
 * @deprecated 旧演示 CSV 的统计转换函数。
 * 正式监测统计已集中在 processedRiskMapper，并严格只以有效观测网格作为分母。
 */
import type {
  CsvRiskForecastSnapshot,
  ForecastDataOverview,
  ForecastMetric,
  ForecastTopGrid,
  ForecastTrendPoint,
  RiskDistributionItem,
} from '@/types/riskForecast'
import type {
  MosquitoRiskGridRecord,
  MosquitoRiskLevel,
  MosquitoRiskQuarter,
  MosquitoRiskRecord,
} from '@/types/mosquitoRisk'
import { classifyRiskScore, riskClassificationText } from '@/config/riskClassification'

const riskLevelMeta: Array<{ level: MosquitoRiskLevel; label: string; color: string }> = [
  { level: 1, label: riskClassificationText[1].label, color: '#98cdbd' },
  { level: 2, label: riskClassificationText[2].label, color: '#e6d580' },
  { level: 3, label: riskClassificationText[3].label, color: '#ef9a60' },
  { level: 4, label: riskClassificationText[4].label, color: '#e95d55' },
]

export function getMosquitoRiskLevel(riskScoreMax: number): MosquitoRiskLevel {
  return classifyRiskScore(riskScoreMax)
}

export function addRiskLevels(records: MosquitoRiskRecord[]): MosquitoRiskGridRecord[] {
  return records.map((record) => ({
    ...record,
    riskLevel: getMosquitoRiskLevel(record.risk_score_max),
  }))
}

function average(values: number[]) {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}

function createMetrics(records: MosquitoRiskGridRecord[]): ForecastMetric[] {
  const averageRisk = average(records.map((record) => record.risk_score_max))
  const maximumRisk = records.length
    ? Math.max(...records.map((record) => record.risk_score_max))
    : 0
  const highRiskGridCount = records.filter((record) => record.riskLevel === 4).length
  const monitoredGridCount = records.filter((record) => record.point_count > 0).length
  const pointCount = records.reduce((sum, record) => sum + record.point_count, 0)

  return [
    {
      id: 'average-risk',
      label: '平均风险值',
      value: averageRisk.toFixed(2),
      unit: '',
      description: '当前时间片 risk_score_max 均值',
      tone: 'primary',
      icon: 'average',
    },
    {
      id: 'high-risk-grids',
      label: '高风险网格数量',
      value: String(highRiskGridCount),
      unit: '个',
      description: 'risk_score_max > 3',
      tone: 'danger',
      icon: 'high-risk',
    },
    {
      id: 'maximum-risk',
      label: '最大风险值',
      value: maximumRisk.toFixed(2),
      unit: '',
      description: `当前 ${records.length} 个网格最大值`,
      tone: 'warning',
      icon: 'maximum',
    },
    {
      id: 'monitoring-points',
      label: '监测点位总数',
      value: String(pointCount),
      unit: '个',
      description: `${monitoredGridCount} 个网格有监测点`,
      tone: 'primary',
      icon: 'monitoring',
    },
  ]
}

function createDistribution(records: MosquitoRiskGridRecord[]): RiskDistributionItem[] {
  return riskLevelMeta.map((item) => ({
    ...item,
    value: records.filter((record) => record.riskLevel === item.level).length,
  }))
}

/** 季度趋势始终按当前年份聚合，避免切换季度时图表混入其他年份的数据。 */
function createTrend(
  yearRecords: MosquitoRiskRecord[],
  quarters: MosquitoRiskQuarter[],
): ForecastTrendPoint[] {
  return quarters.map((quarter) => {
    const quarterRecords = yearRecords.filter((record) => record.quarter === quarter)
    return {
      quarter: `Q${quarter}`,
      value: Number(average(quarterRecords.map((record) => record.risk_score_max)).toFixed(3)),
      forecast: false,
    }
  })
}

function createTopGrids(records: MosquitoRiskGridRecord[]): ForecastTopGrid[] {
  return [...records]
    .sort((first, second) => second.risk_score_max - first.risk_score_max)
    .slice(0, 5)
    .map((record, index) => ({
      rank: index + 1,
      gridId: record.grid_id,
      riskScoreMax: record.risk_score_max,
      riskLevel: record.riskLevel,
      pointCount: record.point_count,
    }))
}

function createOverview(records: MosquitoRiskRecord[]): ForecastDataOverview {
  return {
    averageNemerow: average(records.map((record) => record.risk_score_nemerow)),
    averageTemperature: average(records.map((record) => record.temperature)),
    averagePrecipitation: average(records.map((record) => record.precipitation)),
    averagePopulationDensity: average(records.map((record) => record.pop_density)),
  }
}

/**
 * 将当前时间片和当前年份记录转换成页面视图模型。
 * 统计层保持纯函数，未来数据源替换为 FastAPI 时无需修改图表和业务组件。
 */
export function createCsvRiskForecastSnapshot(
  records: MosquitoRiskGridRecord[],
  yearRecords: MosquitoRiskRecord[],
  quarters: MosquitoRiskQuarter[],
): CsvRiskForecastSnapshot {
  return {
    metrics: createMetrics(records),
    distribution: createDistribution(records),
    trend: createTrend(yearRecords, quarters),
    overview: createOverview(records),
    topGrids: createTopGrids(records),
  }
}
