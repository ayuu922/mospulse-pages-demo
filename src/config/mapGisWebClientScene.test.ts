import { describe, expect, it } from 'vitest'
import {
  MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS,
  createSceneRiskModeVisibility,
  resolveSceneRiskMode,
  resolveMapGisWebClientSceneLayerGroups,
} from './mapGisWebClientScene'

describe('MapGIS WebClient formal Scene layer configuration', () => {
  it('defaults the formal Scene to mutually exclusive columns mode', () => {
    const groups = resolveMapGisWebClientSceneLayerGroups({})
    const layers = groups[0]!.layers

    expect(layers.map(layer => layer.id)).toEqual([
      MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid,
      MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns,
      MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts,
    ])
    expect(layers.map(layer => layer.visible)).toEqual([false, true, false])
    expect(layers[2]!.disabled).toBe(true)
  })

  it('normalizes both risk controls to columns mode', () => {
    const groups = resolveMapGisWebClientSceneLayerGroups({
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: true,
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: true,
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts]: false,
    })
    const layers = groups[0]!.layers

    expect(layers.map(layer => layer.visible)).toEqual([false, true, false])
    expect(layers[2]!.disabled).toBe(true)
  })

  it('normalizes a grid-only selection without changing district visibility', () => {
    const groups = resolveMapGisWebClientSceneLayerGroups({
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: true,
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: false,
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.districts]: true,
    })

    expect(groups[0]!.layers.map(layer => layer.visible)).toEqual([true, false, true])
  })

  it.each([
    [{}, 'columns'],
    [{ [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: false, [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: false }, 'grid'],
    [{ [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: true }, 'columns'],
    [{ [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: true, [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: true }, 'columns'],
    [{ [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: true, [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: false }, 'grid'],
  ] as const)('resolves %j to %s mode', (visibility, expected) => {
    expect(resolveSceneRiskMode(visibility)).toBe(expected)
  })

  it('creates exactly one active risk visibility for each mode', () => {
    expect(createSceneRiskModeVisibility('columns')).toEqual({
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: false,
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: true,
    })
    expect(createSceneRiskModeVisibility('grid')).toEqual({
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.flatGrid]: true,
      [MAP_GIS_WEBCLIENT_SCENE_LAYER_IDS.columns]: false,
    })
  })
})
