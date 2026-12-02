import { describe, expect, it, vi } from 'vitest'
import type { DashboardMapVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { GridGeometryVM } from '@/types/viewModels/map'

const sdk = vi.hoisted(() => {
  class FakeValueObject {
    constructor(public readonly options: Record<string, unknown>) {}
  }

  return {
    FakeValueObject,
    FakeSimpleFillSymbol: class extends FakeValueObject {},
    FakeSimpleLineSymbol: class extends FakeValueObject {},
    FakeSimpleRenderer: class extends FakeValueObject {},
    FakeUniqueValueRenderer: class extends FakeValueObject {},
    FakeClassBreakRenderer: class extends FakeValueObject {},
  }
})

vi.mock('@mapgis/webclient-common', () => ({
  ClassBreakRenderer: sdk.FakeClassBreakRenderer,
  SimpleFillSymbol: sdk.FakeSimpleFillSymbol,
  SimpleLineSymbol: sdk.FakeSimpleLineSymbol,
  SimpleRenderer: sdk.FakeSimpleRenderer,
  UniqueValueRenderer: sdk.FakeUniqueValueRenderer,
}))

import {
  createDashboardRiskRenderer,
  createDashboardRuntimeGridCollection,
  createDashboardSelectedGridFeature,
  createDashboardSelectedPoiFeature,
} from './mapGisDashboardRuntimeModel'

const rectangle = (x: number): GridGeometryVM => ({
  type: 'Polygon',
  coordinates: [[[x, 23], [x + 0.01, 23], [x + 0.01, 23.01], [x, 23.01], [x, 23]]],
})

const makeMap = (count = 3): DashboardMapVM => ({
  grids: Array.from({ length: count }, (_, index) => ({
    gridId: `grid-${index}`,
    districtId: 'district-440106',
    districtName: '天河区',
    riskValue: index + 0.25,
    riskLevel: ((index % 4) + 1) as 1 | 2 | 3 | 4,
    formalHotspot: index === 2,
    gistarClass: index === 2 ? 'hotspot_99' : index === 1 ? 'hotspot_95' : 'not_significant',
    candidatePriority: 'routine_attention',
  })),
  geometry: {
    type: 'FeatureCollection',
    features: Array.from({ length: count }, (_, index) => ({
      id: `grid-${index}`,
      geometry: rectangle(113 + index / 1000),
    })),
  },
  selectedGridId: null,
  defaultSelectedGridId: 'grid-0',
})

const poi: DashboardPoiVM = {
  poiId: 'poi-1',
  name: null,
  poiType: 'hospital',
  longitude: 113.3,
  latitude: 23.2,
  districtId: 'district-440106',
  districtName: '天河区',
  gridId: 'grid-1',
}

describe('mapGisDashboardRuntimeModel', () => {
  it('joins grid values to geometry by gridId and skips geometry misses', () => {
    const map = makeMap()
    const firstGrid = map.grids[0]
    if (!firstGrid) throw new Error('fixture grid missing')
    map.grids.push({ ...firstGrid, gridId: 'without-geometry' })

    const collection = createDashboardRuntimeGridCollection(map)

    expect(collection.features).toHaveLength(3)
    expect(collection.features[1]).toMatchObject({
      id: 'grid-1',
      geometry: rectangle(113.001),
      properties: {
        gridId: 'grid-1',
        districtId: 'district-440106',
        districtName: '天河区',
        riskValue: 1.25,
        riskLevel: 2,
        gistarClass: 'hotspot_95',
        formalHotspot: false,
      },
    })
  })

  it('keeps the full official grid shape at the dashboard boundary', () => {
    const collection = createDashboardRuntimeGridCollection(makeMap(7866))

    expect(collection.features).toHaveLength(7866)
    expect(collection.features.every((feature) => Number.isFinite(feature.properties.riskValue))).toBe(true)
  })

  it('creates selected grid and POI GeoJSON features or null', () => {
    const collection = createDashboardRuntimeGridCollection(makeMap())
    const selectedGrid = createDashboardSelectedGridFeature(collection, 'grid-1')
    const selectedPoi = createDashboardSelectedPoiFeature(poi)

    expect(selectedGrid).toMatchObject({ type: 'Feature', id: 'grid-1', geometry: rectangle(113.001) })
    expect(selectedGrid?.properties.gridId).toBe('grid-1')
    expect(createDashboardSelectedGridFeature(collection, 'missing')).toBeNull()
    expect(selectedPoi).toEqual({
      type: 'Feature',
      id: 'poi-1',
      geometry: { type: 'Point', coordinates: [113.3, 23.2] },
      properties: {
        poiId: 'poi-1',
        poiType: 'hospital',
        name: '未命名POI',
        gridId: 'grid-1',
        districtId: 'district-440106',
      },
    })
    expect(createDashboardSelectedPoiFeature(null)).toBeNull()
  })

  it('creates the three public renderer contracts without unsafe numeric values', () => {
    const collection = createDashboardRuntimeGridCollection(makeMap())
    const riskRenderer = createDashboardRiskRenderer('risk-level', collection)
    const rmaxRenderer = createDashboardRiskRenderer('rmax', collection)
    const hotspotRenderer = createDashboardRiskRenderer('hotspot', collection)

    expect(riskRenderer).toBeInstanceOf(sdk.FakeUniqueValueRenderer)
    const riskOptions = (riskRenderer as unknown as { options: Record<string, unknown> }).options
    expect(riskOptions).toMatchObject({ field: 'riskLevel' })
    expect((riskOptions.uniqueValueInfos as Array<{ value: number }>).map((item) => item.value)).toEqual([1, 2, 3, 4])

    expect(rmaxRenderer).toBeInstanceOf(sdk.FakeClassBreakRenderer)
    const rmaxOptions = (rmaxRenderer as unknown as { options: Record<string, unknown> }).options
    expect(rmaxOptions).toMatchObject({ field: 'riskValue' })
    const breaks = rmaxOptions.classBreakInfos as Array<{ minValue: number; maxValue: number }>
    expect(breaks.length).toBeGreaterThan(0)
    expect(breaks.every((item) => Number.isFinite(item.minValue) && Number.isFinite(item.maxValue))).toBe(true)
    expect(breaks.every((item, index) => index === 0 || item.minValue >= breaks[index - 1]!.minValue)).toBe(true)

    expect(hotspotRenderer).toBeInstanceOf(sdk.FakeUniqueValueRenderer)
    const hotspotOptions = (hotspotRenderer as unknown as { options: Record<string, unknown> }).options
    expect(hotspotOptions).toMatchObject({ field: 'gistarClass' })
    expect((hotspotOptions.uniqueValueInfos as Array<{ value: string }>).map((item) => item.value)).toEqual(['hotspot_95', 'hotspot_99'])

    const safe = createDashboardRiskRenderer('rmax', { type: 'FeatureCollection', features: [] })
    expect(safe).toBeInstanceOf(sdk.FakeClassBreakRenderer)
    const safeOptions = (safe as unknown as { options: Record<string, unknown> }).options
    expect(JSON.stringify(safeOptions)).not.toMatch(/NaN|Infinity/)
  })
})
