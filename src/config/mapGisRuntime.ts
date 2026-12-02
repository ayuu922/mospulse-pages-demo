import type { MapLayerGroupVM } from '@/types/viewModels/map'
import type { SceneLayerVisibilityVM } from '@/types/viewModels/riskScene'

export type MapGisBasemapId = 'standard' | 'imagery'

export interface MapGisBasemapConfig {
  id: MapGisBasemapId
  label: string
  sourceId: string
  layerId: string
  tiles: string[]
  attribution: string
  opacity: number
}

/**
 * 底图仅提供空间背景，不进入 processed 数据链或任何风险计算。
 * URL 集中在配置层，后续取得比赛 MapGIS 服务后可在这里替换而无需改业务页面。
 */
export const mapGisBasemaps: MapGisBasemapConfig[] = [
  {
    id: 'standard',
    label: '标准地图',
    sourceId: 'mosquito-basemap-standard',
    layerId: 'mosquito-basemap-standard',
    tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'Tiles © Esri',
    opacity: 0.66,
  },
  {
    id: 'imagery',
    label: '影像地图',
    sourceId: 'mosquito-basemap-imagery',
    layerId: 'mosquito-basemap-imagery',
    tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    opacity: 0.74,
  },
]

export const riskOperationalLayerGroups: MapLayerGroupVM[] = [
  {
    id: 'risk-operational-layers',
    label: '业务图层',
    layers: [
      { id: 'risk:grid', label: '风险网格', kind: 'grid', visible: true },
      { id: 'risk:hotspots', label: '正式热点（H95 / H99）', kind: 'label', visible: true },
      { id: 'risk:districts', label: '区县边界', kind: 'label', visible: true },
      { id: 'risk:pois', label: '重点 POI', kind: 'poi', visible: true },
    ],
  },
]

export function resolveRiskOperationalLayerGroups(
  visibility: Readonly<Record<string, boolean>>,
): MapLayerGroupVM[] {
  return riskOperationalLayerGroups.map((group) => ({
    ...group,
    layers: group.layers.map((layer) => ({
      ...layer,
      visible: visibility[layer.id] ?? layer.visible,
    })),
  }))
}

/** 风险页图层面板直接投影到 Runtime props，唯一真源仍是 spatialContext.layerVisibility。 */
export function toSceneLayerVisibility(
  visibility: Readonly<Record<string, boolean>>,
): SceneLayerVisibilityVM {
  return {
    grids: visibility['risk:grid'] ?? true,
    hotspots: visibility['risk:hotspots'] ?? true,
    districts: visibility['risk:districts'] ?? true,
    pois: visibility['risk:pois'] ?? true,
    poiTypes: { school: true, hospital: true, market: true },
  }
}
