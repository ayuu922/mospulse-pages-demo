import type {
  AiInsight,
  DashboardMetric,
  DemoRiskCell,
  MapLabel,
  RiskRegion,
  RiskTrendPoint,
} from '@/types/dashboard'

export const dashboardMeta = {
  updateDate: '2026-07-21',
  modelLabel: '前端演示模式',
  disclaimer: '本页数据为界面演示数据，不代表真实监测或预测结果',
}

export const regionOptions = ['广州市', '越秀区', '海珠区', '荔湾区', '白云区', '番禺区']

export const dashboardMetrics: DashboardMetric[] = [
  {
    id: 'high-risk-grid',
    label: '高风险网格',
    value: '286',
    note: '较上季度 +18.7%',
    change: '+18.7%',
    tone: 'danger',
    icon: 'warning',
    sparkline: [18, 24, 21, 29, 27, 33, 37],
  },
  {
    id: 'persistent-hotspot',
    label: '持续热点',
    value: '42',
    note: '连续 ≥ 2 个季度',
    change: '+6 个',
    tone: 'danger',
    icon: 'hotspot',
    sparkline: [15, 18, 17, 22, 20, 26, 29],
  },
  {
    id: 'exposed-population',
    label: '暴露人口',
    value: '38.6万',
    note: '高风险区估算人口',
    change: '+4.2%',
    tone: 'primary',
    icon: 'population',
    sparkline: [17, 19, 21, 23, 26, 29, 33],
  },
  {
    id: 'average-rmax',
    label: '本季度平均 Rmax',
    value: '2.74',
    note: '演示模型输出',
    change: '+0.18',
    tone: 'primary',
    icon: 'trend',
    sparkline: [17, 19, 18, 23, 22, 28, 31],
  },
]

export const highRiskRegions: RiskRegion[] = [
  { rank: 1, name: '越秀区', score: 0.86, gridCount: 286, trend: 'up' },
  { rank: 2, name: '海珠区', score: 0.81, gridCount: 251, trend: 'up' },
  { rank: 3, name: '荔湾区', score: 0.74, gridCount: 207, trend: 'up' },
  { rank: 4, name: '白云区', score: 0.61, gridCount: 173, trend: 'flat' },
  { rank: 5, name: '番禺区', score: 0.58, gridCount: 156, trend: 'up' },
]

export const riskTrend: RiskTrendPoint[] = [
  { quarter: '2024 Q1', value: 1.82, forecast: false },
  { quarter: '2024 Q2', value: 2.04, forecast: false },
  { quarter: '2024 Q3', value: 2.27, forecast: false },
  { quarter: '2024 Q4', value: 2.48, forecast: false },
  { quarter: '2025 Q1', value: 2.69, forecast: false },
  { quarter: '2025 Q2', value: 2.74, forecast: false },
  { quarter: '2025 Q3', value: 2.91, forecast: false },
  { quarter: '2025 Q4', value: 2.76, forecast: false },
]

const riskPattern = [1, 1, 2, 1, 2, 3, 2, 1, 1, 2, 1, 1, 2, 3, 4, 3, 2, 1, 2, 1]

export const demoRiskCells: DemoRiskCell[] = Array.from({ length: 70 }, (_, index) => ({
  id: `demo-grid-${index + 1}`,
  level: riskPattern[(index * 7 + Math.floor(index / 10) * 3) % riskPattern.length] as 1 | 2 | 3 | 4,
}))

export const demoMapLabels: MapLabel[] = [
  { name: '花都区', x: 20, y: 25 },
  { name: '白云区', x: 42, y: 31 },
  { name: '荔湾区', x: 31, y: 54 },
  { name: '越秀区', x: 49, y: 48 },
  { name: '黄埔区', x: 66, y: 42 },
  { name: '海珠区', x: 55, y: 63 },
  { name: '番禺区', x: 67, y: 75 },
  { name: '南沙区', x: 78, y: 87 },
]

export const aiInsight: AiInsight = {
  title: '中心城区与南部建成区风险持续升高',
  summary: '演示分析提示，应优先关注孳生地清理与重点公共区域巡查。',
  evidence: '依据：演示风险网格、热点趋势与暴露对象汇总',
}
