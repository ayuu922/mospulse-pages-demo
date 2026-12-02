import { describe, expect, it } from 'vitest'
import {
  mapGisBasemaps,
  resolveRiskOperationalLayerGroups,
  toSceneLayerVisibility,
} from './mapGisRuntime'

describe('MapGIS Runtime presentation config', () => {
  it('提供标准与影像两套互斥底图配置', () => {
    expect(mapGisBasemaps.map((item) => item.id)).toEqual(['standard', 'imagery'])
    expect(new Set(mapGisBasemaps.map((item) => item.sourceId)).size).toBe(2)
    expect(new Set(mapGisBasemaps.map((item) => item.layerId)).size).toBe(2)
  })

  it('把同一layerVisibility映射为四类业务图层，不建立第二套状态', () => {
    const visibility = {
      'risk:grid': false,
      'risk:hotspots': true,
      'risk:districts': false,
      'risk:pois': true,
    }

    const groups = resolveRiskOperationalLayerGroups(visibility)
    expect(groups[0]?.layers.map((layer) => [layer.id, layer.visible])).toEqual([
      ['risk:grid', false],
      ['risk:hotspots', true],
      ['risk:districts', false],
      ['risk:pois', true],
    ])
    expect(toSceneLayerVisibility(visibility)).toEqual({
      grids: false,
      hotspots: true,
      districts: false,
      pois: true,
      poiTypes: { school: true, hospital: true, market: true },
    })
  })
})
