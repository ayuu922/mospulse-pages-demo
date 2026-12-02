import type {
  AsyncDataStatus,
  DataSourceKind,
  DetailGroupVM,
  DetailItemVM,
  StatusBadgeVM,
} from './common'

export type RiskLevelVM = 1 | 2 | 3 | 4
export type MapToolAction = 'zoom-in' | 'zoom-out' | 'reset' | 'fit'

export interface MapToolVM {
  id: MapToolAction
  label: string
  disabled?: boolean
}

export interface MapLegendItemVM {
  id: string
  label: string
  color: string
  valueLabel?: string
}

export interface MapLegendVM {
  title?: string
  mode: 'discrete' | 'continuous'
  items: MapLegendItemVM[]
  minimumLabel?: string
  maximumLabel?: string
  gradient?: string
}

export type MapLayerKindVM = 'basemap' | 'grid' | 'poi' | 'label'

export interface MapLayerVM {
  id: string
  label: string
  kind: MapLayerKindVM
  visible: boolean
  opacity?: number
  disabled?: boolean
}

export interface MapLayerGroupVM {
  id: string
  label: string
  layers: MapLayerVM[]
}

export interface MapStatusVM {
  status: AsyncDataStatus
  title?: string
  description?: string
  source?: DataSourceKind
  retryable?: boolean
}

export interface MapCellValueVM {
  label: string
  value: string
  unit?: string
}

/**
 * 轻量网格渲染只消费连续的视图行列，不关心原始数据字段名。
 * geoCenter 为后续 MapGIS 点选定位保留，但当前 mock 渲染不依赖它。
 */
export interface MockGridCellVM {
  id: string
  row: number
  column: number
  fillColor: string
  riskLevel?: RiskLevelVM
  title: string
  tooltip: DetailItemVM[]
  value?: MapCellValueVM
  geoCenter?: {
    longitude: number
    latitude: number
  }
}

export interface MapLabelVM {
  id: string
  label: string
  xPercent: number
  yPercent: number
}

export interface GridDetailVM {
  id: string
  title: string
  subtitle?: string
  badges: StatusBadgeVM[]
  groups: DetailGroupVM[]
}

export type GeoCoordinateVM = [longitude: number, latitude: number]
export type PolygonCoordinatesVM = GeoCoordinateVM[][]
export type MultiPolygonCoordinatesVM = GeoCoordinateVM[][][]

export type GridGeometryVM =
  | { type: 'Polygon'; coordinates: PolygonCoordinatesVM }
  | { type: 'MultiPolygon'; coordinates: MultiPolygonCoordinatesVM }

export interface GridGeometryFeatureVM {
  id: string
  geometry: GridGeometryVM
}

export interface GridGeometryCollectionVM {
  type: 'FeatureCollection'
  features: GridGeometryFeatureVM[]
}

export interface MapViewModel {
  grids: MockGridCellVM[]
  geometry?: GridGeometryCollectionVM
  labels: MapLabelVM[]
  layerGroups: MapLayerGroupVM[]
  legend: MapLegendVM
  status: MapStatusVM
  defaultSelectedGridId: string | null
}
