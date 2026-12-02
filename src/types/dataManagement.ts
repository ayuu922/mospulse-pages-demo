export type DataCategory =
  | '基础地理'
  | '环境气象'
  | '人类活动'
  | '微生境'
  | '蚊媒监测'

export type DataResourceStatus = 'normal' | 'processing' | 'error'
export type DataOverviewTone = 'primary' | 'success' | 'warning' | 'danger'
export type DataOverviewIcon = 'resources' | 'normal' | 'processing' | 'error'
export type ResourceOperation = 'preview' | 'details' | 'field-mapping' | 'publish'
export type ProcessingTaskStatus = 'completed' | 'running' | 'queued' | 'failed'
export type MapServiceType = '地图服务' | '要素服务' | '影像服务' | '场景服务'
export type ServiceHealthStatus = 'healthy' | 'checking' | 'unavailable'

export interface DataOverviewItem {
  id: string
  label: string
  value: number
  description: string
  tone: DataOverviewTone
  icon: DataOverviewIcon
}

export interface DataFieldDefinition {
  sourceField: string
  standardField: string
  dataType: string
  sampleValue: string
}

export interface DataResource {
  id: string
  name: string
  description: string
  category: DataCategory
  format: string
  timeScale: string
  version: string
  status: DataResourceStatus
  updatedAt: string
  source: string
  fields: DataFieldDefinition[]
}

export interface ProcessingTask {
  id: string
  name: string
  resourceName: string
  progress: number
  status: ProcessingTaskStatus
  startedAt: string
  updatedAt: string
}

export interface MapServiceEntry {
  id: string
  name: string
  serviceType: MapServiceType
  layerCount: number
  healthStatus: ServiceHealthStatus
  updatedAt: string
  endpointLabel: string
}
