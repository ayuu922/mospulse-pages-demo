export type DataCategoryVM =
  | '基础地理'
  | '环境气象'
  | '人类活动'
  | '微生境'
  | '蚊媒监测'

export type DataResourceStatusVM = 'normal' | 'processing' | 'error'
export type ProcessingTaskStatusVM = 'completed' | 'running' | 'queued' | 'failed'
export type ServiceHealthStatusVM = 'healthy' | 'checking' | 'unavailable'
export type MapServiceTypeVM = '地图服务' | '要素服务' | '影像服务' | '场景服务'
export type ResourceOperationVM =
  | 'preview'
  | 'details'
  | 'field-mapping'
  | 'publish'

export interface DataOverviewVM {
  id: string
  label: string
  value: number
  description: string
  tone: 'primary' | 'success' | 'warning' | 'danger'
  icon: 'resources' | 'normal' | 'processing' | 'error'
}

export interface DataFieldVM {
  sourceField: string
  standardField: string
  dataType: string
  sampleValue: string
}

export interface DataResourceVM {
  id: string
  name: string
  category: DataCategoryVM
  format: string
  timeScale: string
  version: string
  status: DataResourceStatusVM
  updatedAt: string
  source: string
  description: string
  fields: DataFieldVM[]
}

export interface ProcessingTaskVM {
  id: string
  name: string
  progress: number
  status: ProcessingTaskStatusVM
  resourceName: string
  startedAt: string
  updatedAt: string
}

export interface MapServiceEntryVM {
  id: string
  name: string
  serviceType: MapServiceTypeVM
  healthStatus: ServiceHealthStatusVM
  updatedAt: string
  layerCount: number
  endpointLabel: string
}

export interface DataManagementPageVM {
  title: string
  description: string
  overview: DataOverviewVM[]
  categoryOptions: DataCategoryVM[]
  resources: DataResourceVM[]
  tasks: ProcessingTaskVM[]
  services: MapServiceEntryVM[]
  disclaimer: string
}
