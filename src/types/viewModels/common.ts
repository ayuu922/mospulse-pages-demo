/** 页面资源统一状态；offline 专门表示远程数据源不可用，不与普通错误混用。 */
export type AsyncDataStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error' | 'offline'

export type DataSourceKind = 'mock' | 'processed' | 'api'

/** 区域使用稳定 ID，中文名称仅作为展示标签，避免后端名称变化影响页面状态。 */
export type RegionId = 'guangzhou' | `district-${string}`

export type QuarterNumber = 1 | 2 | 3 | 4
export type QuarterId = `${number}-Q${QuarterNumber}`

export interface RegionOptionVM {
  id: RegionId
  label: string
}

export interface QuarterOptionVM {
  id: QuarterId
  label: string
  year: number
  quarter: QuarterNumber
  forecast: boolean
}

export interface SpatialQueryVM {
  regionId: RegionId
  quarterId: QuarterId
  revision?: number
}

export type StatusToneVM =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'

export interface StatusBadgeVM {
  id: string
  label: string
  tone: StatusToneVM
}

export interface DetailItemVM {
  id: string
  label: string
  value: string
  unit?: string
  emphasis?: boolean
}

export interface DetailGroupVM {
  id: string
  title: string
  items: DetailItemVM[]
}

export interface MetricVM {
  id: string
  label: string
  value: string
  unit?: string
  description?: string
  tone?: StatusToneVM
}
