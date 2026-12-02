import type { QuarterNumber, RegionId } from './common'

export type ExportPeriodTypeVM = 'historical_reconstruction' | 'future_outlook'

export interface ExportContextQueryVM {
  year: number
  quarter: QuarterNumber
  regionId: RegionId
  regionName: string
  gridId?: string | null
}

export interface ExportContextVM extends ExportContextQueryVM {
  periodType: ExportPeriodTypeVM
  periodLabel: string
  generatedAt: string
}

export interface DecisionBriefVM {
  header: { title: string; subtitle: string }
  context: ExportContextVM
  conclusion: string
  risk: { value: number; level: string; valueSourceLabel: string; summary: string }
  hotspot: { formalHotspot: boolean; formalHotspotCount: number; giClass: string | null; lisaCluster: string | null; persistence: string | null; summary: string }
  exposure: { population: number; schools: number; hospitals: number; markets: number }
  microhabitat: { profile: Record<string, number>; attribution: Array<{ label: string; strength: number; direction: string }> | null } | null
  decision: { priorityLabel: string; priorityMeaning: string; actions: Array<{ id: string; title: string; description: string }>; hasMoreActions: boolean }
  sources: string[]
  limitations: string[]
  generatedAt: string
}
