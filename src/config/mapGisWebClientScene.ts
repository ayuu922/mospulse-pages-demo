import type { MapLayerGroupVM } from '@/types/viewModels/map'

export const MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS = {
  flatGrid: 'risk:grid',
  columns: 'risk:columns',
  districts: 'risk:districts',
} as const

export type SceneRiskMode = 'grid' | 'columns'

export const mapGisWebClientSceneLayerGroups: MapLayerGroupVM[] = [
  {
    id: 'risk-scene-webclient-layers',
    label: '三维业务图层',
    layers: [
      { id: MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid, label: '二维风险网格', kind: 'grid', visible: true },
      { id: MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns, label: '三维风险柱体', kind: 'grid', visible: true },
      { id: MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts, label: '区县边界与名称', kind: 'label', visible: true },
    ],
  },
]

export function resolveSceneRiskMode(
  visibility: Readonly<Record<string, boolean | undefined>>,
): SceneRiskMode {
  return visibility[MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns] === false ? 'grid' : 'columns'
}

export function createSceneRiskModeVisibility(mode: SceneRiskMode) {
  return {
    [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: mode === 'grid',
    [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: mode === 'columns',
  }
}

export function resolveMapGisWebClientSceneLayerGroups(
  visibility: Readonly<Record<string, boolean | undefined>>,
): MapLayerGroupVM[] {
  const mode = resolveSceneRiskMode(visibility)
  const modeVisibility = createSceneRiskModeVisibility(mode)
  const districtVisible = visibility[MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts] ?? true

  return mapGisWebClientSceneLayerGroups.map((group) => ({
    ...group,
    layers: group.layers.map((layer) => ({
      ...layer,
      visible: layer.id === MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts
        ? mode === 'grid' && districtVisible
        : modeVisibility[layer.id as keyof typeof modeVisibility],
      disabled: layer.id === MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts && mode === 'columns',
      label: layer.id === MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts && mode === 'columns'
        ? '区县边界与名称（二维模式可用）'
        : layer.label,
    })),
  }))
}
