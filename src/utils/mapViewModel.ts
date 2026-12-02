import type {
  AsyncDataStatus,
  DataSourceKind,
} from '@/types/viewModels/common'
import type {
  MapLayerKindVM,
  MapStatusVM,
  MapViewModel,
} from '@/types/viewModels/map'

const statusTitles: Record<AsyncDataStatus, string> = {
  idle: '等待加载',
  loading: '正在加载页面数据',
  ready: '前端演示地图',
  empty: '当前筛选暂无数据',
  error: '页面数据加载失败',
  offline: '远程数据源当前离线',
}

const dataSourceLabels: Record<DataSourceKind, string> = {
  mock: '前端演示数据',
  processed: '正式业务数据',
  api: 'API 数据源',
}

/**
 * 地图状态栏只展示统一数据源类型，避免 processed 静态资产因二元判断被误标为 API。
 */
export function getDataSourceLabel(source: DataSourceKind) {
  return dataSourceLabels[source]
}

export function createMapStatus(
  status: AsyncDataStatus,
  message: string | null,
  source: DataSourceKind | null,
): MapStatusVM {
  return {
    status,
    title: statusTitles[status],
    description: message ?? undefined,
    source: source ?? undefined,
    retryable: status === 'error' || status === 'offline',
  }
}

/**
 * 页面状态与图层状态都在此合并到稳定 MapViewModel。
 * renderer 因而不需要知道 Pinia，也不会在切换区域后继续显示旧图层。
 */
export function resolveMapViewModel(
  map: MapViewModel | null,
  status: AsyncDataStatus,
  message: string | null,
  source: DataSourceKind | null,
  layerVisibility: Readonly<Record<string, boolean>>,
  options: { preserveLayerData?: boolean } = {},
): MapViewModel {
  const layerGroups =
    map?.layerGroups.map((group) => ({
      ...group,
      layers: group.layers.map((layer) => ({
        ...layer,
        visible: layerVisibility[layer.id] ?? layer.visible,
      })),
    })) ?? []
  const layers = layerGroups.flatMap((group) => group.layers)

  function isLayerKindVisible(kind: MapLayerKindVM) {
    const matchingLayers = layers.filter((layer) => layer.kind === kind)
    return (
      matchingLayers.length === 0 ||
      matchingLayers.some((layer) => layer.visible)
    )
  }

  return {
    // MapGIS Runtime通过layout切换显隐，source必须保留完整数据；轻量Canvas仍沿用旧的裁剪行为。
    grids: options.preserveLayerData || isLayerKindVisible('grid') ? (map?.grids ?? []) : [],
    geometry: map?.geometry,
    labels: options.preserveLayerData || isLayerKindVisible('label') ? (map?.labels ?? []) : [],
    layerGroups,
    legend:
      map?.legend ?? {
        mode: 'discrete',
        items: [],
      },
    status:
      status === 'ready' && map
        ? map.status
        : createMapStatus(status, message, source),
    defaultSelectedGridId: map?.defaultSelectedGridId ?? null,
  }
}
