export const quarterOptions = [
  '2022 Q1',
  '2022 Q2',
  '2022 Q3',
  '2022 Q4',
  '2023 Q1',
  '2023 Q2',
  '2023 Q3',
  '2023 Q4',
  '2024 Q1',
  '2024 Q2',
  '2024 Q3',
  '2024 Q4',
  '2025 Q1',
  '2025 Q2',
  '2025 Q3',
  '2025 Q4',
] as const

export type QuarterOption = (typeof quarterOptions)[number]
export type MetricTone = 'danger' | 'primary'
export type MetricIconName = 'warning' | 'hotspot' | 'population' | 'trend'
export type RiskLevel = 1 | 2 | 3 | 4

export interface DashboardMetric {
  id: string
  label: string
  value: string
  note: string
  change: string
  tone: MetricTone
  icon: MetricIconName
  sparkline: number[]
}

export interface RiskRegion {
  rank: number
  name: string
  score: number
  gridCount: number
  trend: 'up' | 'flat'
}

export interface RiskTrendPoint {
  quarter: string
  value: number
  forecast: boolean
}

export interface DemoRiskCell {
  id: string
  level: RiskLevel
}

export interface MapLabel {
  name: string
  x: number
  y: number
}

export interface AiInsight {
  title: string
  summary: string
  evidence: string
}
