import type {
  ForecastFilters,
  ForecastGrid,
  ForecastMapLabel,
  ForecastModelVersion,
  ForecastQuarter,
  ForecastRegion,
  ForecastRiskLevel,
  ForecastSnapshot,
  ForecastTopRegion,
  ForecastTrendPoint,
  RiskDistributionItem,
} from '@/types/riskForecast'
import { classifyRiskScore, riskClassificationText } from '@/config/riskClassification'
import { quarterOptionsVM } from '@/config/dataSource'

export const forecastRegionOptions: ForecastRegion[] = [
  '广州市',
  '越秀区',
  '海珠区',
  '天河区',
  '白云区',
  '番禺区',
]

export const forecastQuarterOptions: ForecastQuarter[] = quarterOptionsVM.map(
  (option) => option.label as ForecastQuarter,
)

export const forecastModelOptions: ForecastModelVersion[] = [
  'Tweedie-OptGES-SC v3.2',
  'Tweedie GLM v2.4',
  'XGBoost v1.8',
]

export const forecastMapLabels: ForecastMapLabel[] = [
  { name: '花都区', x: 21, y: 26 },
  { name: '白云区', x: 43, y: 31 },
  { name: '荔湾区', x: 31, y: 55 },
  { name: '越秀区', x: 49, y: 48 },
  { name: '黄埔区', x: 68, y: 42 },
  { name: '海珠区', x: 55, y: 64 },
  { name: '番禺区', x: 68, y: 76 },
  { name: '南沙区', x: 79, y: 87 },
]

export const riskForecastDisclaimer =
  '当前结果为前端联动演示，不代表真实预测精度、监测结果或 MapGIS 服务状态'

const districts = ['越秀区', '海珠区', '天河区', '白云区', '番禺区', '荔湾区', '黄埔区']
const driverPool = ['平均温度', '累计降水', '植被覆盖度', '人口密度', '道路密度', '市场 POI', '历史 Rmax']
const trendQuarters = [
  '2024 Q1',
  '2024 Q2',
  '2024 Q3',
  '2024 Q4',
  '2025 Q1',
  '2025 Q2',
  '2025 Q3',
  '2025 Q4',
]

function round(value: number, digits = 2) {
  return Number(value.toFixed(digits))
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

function createSeed(filters: ForecastFilters, revision: number) {
  const source = `${filters.region}-${filters.quarter}-${filters.modelVersion}-${revision}`
  return [...source].reduce((total, character, index) => total + character.charCodeAt(0) * (index + 3), 0)
}

function getRiskLevel(rmax: number): ForecastRiskLevel {
  return classifyRiskScore(rmax)
}

function createGrids(filters: ForecastFilters, seed: number): ForecastGrid[] {
  const quarterIndex = forecastQuarterOptions.indexOf(filters.quarter)
  const modelIndex = forecastModelOptions.indexOf(filters.modelVersion)
  const regionIndex = forecastRegionOptions.indexOf(filters.region)

  return Array.from({ length: 70 }, (_, index) => {
    const spatialSignal = ((index * 37 + seed * 11 + Math.floor(index / 10) * 23) % 340) / 100
    const centerBoost = index > 23 && index < 49 ? 0.42 : 0
    const filterSignal = quarterIndex * 0.055 + modelIndex * 0.04 + regionIndex * 0.025
    const rmax = round(clamp(0.72 + spatialSignal + centerBoost + filterSignal, 0.68, 4.86))
    const driverOffset = (index + seed) % driverPool.length
    const district =
      filters.region === '广州市'
        ? (districts[index % districts.length] ?? '越秀区')
        : filters.region

    return {
      id: `GZ-${String(440000 + ((seed + index * 97) % 9999)).padStart(6, '0')}`,
      district,
      rmax,
      riskLevel: getRiskLevel(rmax),
      riskProbability: round(clamp(0.31 + rmax * 0.135 + ((index + seed) % 8) * 0.012, 0.35, 0.96), 3),
      modelVersion: filters.modelVersion,
      drivers: [
        driverPool[driverOffset],
        driverPool[(driverOffset + 2) % driverPool.length],
        driverPool[(driverOffset + 4) % driverPool.length],
      ].filter((driver): driver is string => Boolean(driver)),
      updatedAt: `2026-07-22 10:${String((seed + index) % 60).padStart(2, '0')}`,
    }
  })
}

function createDistribution(grids: ForecastGrid[]): RiskDistributionItem[] {
  const levelMeta: Array<{ level: ForecastRiskLevel; label: string; color: string }> = [
    { level: 1, label: riskClassificationText[1].label, color: '#98cdbd' },
    { level: 2, label: riskClassificationText[2].label, color: '#e6d580' },
    { level: 3, label: riskClassificationText[3].label, color: '#ef9a60' },
    { level: 4, label: riskClassificationText[4].label, color: '#e95d55' },
  ]

  return levelMeta.map((item) => ({
    ...item,
    value: grids.filter((grid) => grid.riskLevel === item.level).length,
  }))
}

function createTrend(seed: number, currentAverage: number): ForecastTrendPoint[] {
  return trendQuarters.map((quarter, index) => ({
    quarter,
    value: round(clamp(currentAverage - 0.76 + index * 0.13 + ((seed + index * 3) % 9) * 0.025, 1.1, 4.2)),
    forecast: index >= 6,
  }))
}

function createTopRegions(seed: number): ForecastTopRegion[] {
  const names = ['越秀区', '海珠区', '天河区', '荔湾区', '白云区']
  return names.map((name, index) => ({
    rank: index + 1,
    name,
    averageRmax: round(3.72 - index * 0.24 + ((seed + index * 5) % 7) * 0.018),
    highRiskGrids: 48 - index * 6 + ((seed + index) % 5),
  }))
}

export function createForecastSnapshot(filters: ForecastFilters, revision = 0): ForecastSnapshot {
  const seed = createSeed(filters, revision)
  const grids = createGrids(filters, seed)
  const averageRmax = grids.reduce((total, grid) => total + grid.rmax, 0) / grids.length
  const highRiskGrids = grids.filter((grid) => grid.riskLevel === 4).length
  const maximumRmax = Math.max(...grids.map((grid) => grid.rmax))
  const quarterChange = round(4.6 + (seed % 83) / 10, 1)
  const modelIndex = forecastModelOptions.indexOf(filters.modelVersion)

  return {
    grids,
    metrics: [
      {
        id: 'average-rmax',
        label: '平均 Rmax',
        value: averageRmax.toFixed(2),
        unit: '',
        description: '当前筛选范围均值',
        tone: 'primary',
        icon: 'average',
      },
      {
        id: 'high-risk-grids',
        label: '高风险网格数量',
        value: String(highRiskGrids),
        unit: '个',
        description: 'Ⅳ级风险演示网格',
        tone: 'danger',
        icon: 'high-risk',
      },
      {
        id: 'maximum-rmax',
        label: '最高风险值',
        value: maximumRmax.toFixed(2),
        unit: '',
        description: '当前范围最大 Rmax',
        tone: 'warning',
        icon: 'maximum',
      },
      {
        id: 'quarter-change',
        label: '较上一季度变化',
        value: `+${quarterChange.toFixed(1)}`,
        unit: '%',
        description: '演示同比变化率',
        tone: 'danger',
        icon: 'change',
      },
    ],
    distribution: createDistribution(grids),
    trend: createTrend(seed, averageRmax),
    evaluation: {
      rmse: round(0.172 + modelIndex * 0.026 + (seed % 9) * 0.002, 3),
      mae: round(0.118 + modelIndex * 0.019 + (seed % 7) * 0.002, 3),
      rSquared: round(0.768 - modelIndex * 0.035 + (seed % 8) * 0.004, 3),
      meanOrdinalAuc: round(0.691 - modelIndex * 0.028 + (seed % 6) * 0.005, 3),
    },
    topRegions: createTopRegions(seed),
    generatedAt: `2026-07-22 10:${String(seed % 60).padStart(2, '0')}`,
  }
}
