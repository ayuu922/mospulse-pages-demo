import {
  ClassBreakRenderer,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SimpleRenderer,
  UniqueValueRenderer,
} from '@mapgis/webclient-common'
import { formalHotspotPresentation, riskLevelPresentation } from '@/config/mapPresentation'
import type { GiStarClass } from '@/types/processedHotspot'
import type {
  DashboardMapMode,
  DashboardMapVM,
  DashboardPoiTypeVM,
  DashboardPoiVM,
} from '@/types/viewModels/dashboard'
import type { RegionId } from '@/types/viewModels/common'
import type { GridGeometryVM, RiskLevelVM } from '@/types/viewModels/map'

export type { DashboardMapMode }

export interface DashboardRuntimeGridProperties {
  gridId: string
  districtId: RegionId
  districtName: string
  riskValue: number
  riskLevel: RiskLevelVM
  gistarClass: GiStarClass
  formalHotspot: boolean
}

export interface DashboardRuntimeGridFeature {
  type: 'Feature'
  id: string
  geometry: GridGeometryVM
  properties: DashboardRuntimeGridProperties
}

export interface DashboardRuntimeGridCollection {
  type: 'FeatureCollection'
  features: DashboardRuntimeGridFeature[]
}

export interface DashboardRuntimePoiFeature {
  type: 'Feature'
  id: string
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: {
    poiId: string
    poiType: DashboardPoiTypeVM
    name: string
    gridId: string
    districtId: RegionId
  }
}

export type DashboardRuntimeSelectedFeature = DashboardRuntimeGridFeature | DashboardRuntimePoiFeature

function fillSymbol(color: string) {
  return new SimpleFillSymbol({
    color,
    outline: new SimpleLineSymbol({ color: '#ffffff', width: 0.6 }),
  })
}

function riskLevelRenderer(): UniqueValueRenderer {
  return new UniqueValueRenderer({
    field: 'riskLevel',
    defaultSymbol: fillSymbol('#dfe7e4'),
    uniqueValueInfos: ([1, 2, 3, 4] as const).map((level) => ({
      value: level,
      label: riskLevelPresentation[level].label,
      symbol: fillSymbol(riskLevelPresentation[level].color),
    })),
  })
}

function hotspotRenderer(): UniqueValueRenderer {
  return new UniqueValueRenderer({
    field: 'gistarClass',
    defaultSymbol: fillSymbol('#dfe7e4'),
    uniqueValueInfos: (['hotspot_95', 'hotspot_99'] as const).map((hotspotClass) => ({
      value: hotspotClass,
      label: formalHotspotPresentation[hotspotClass].label,
      symbol: fillSymbol(formalHotspotPresentation[hotspotClass].color),
    })),
  })
}

function rmaxRenderer(collection: DashboardRuntimeGridCollection): ClassBreakRenderer {
  const values = collection.features
    .map((feature) => feature.properties.riskValue)
    .filter((value): value is number => Number.isFinite(value))

  const defaultSymbol = fillSymbol('#dfe7e4')
  if (values.length === 0) {
    return new ClassBreakRenderer({ field: 'riskValue', classBreakInfos: [], defaultSymbol })
  }

  const minimum = Math.min(...values)
  const maximum = Math.max(...values)
  if (minimum === maximum) {
    return new ClassBreakRenderer({
      field: 'riskValue',
      classBreakInfos: [{ minValue: minimum, maxValue: maximum, symbol: fillSymbol(riskLevelPresentation[2].color) }],
      defaultSymbol,
    })
  }

  const width = (maximum - minimum) / 4
  const classBreakInfos = ([1, 2, 3, 4] as const).map((level, index) => ({
    minValue: index === 0 ? minimum : minimum + width * index,
    maxValue: index === 3 ? maximum : minimum + width * (index + 1),
    symbol: fillSymbol(riskLevelPresentation[level].color),
  }))
  return new ClassBreakRenderer({ field: 'riskValue', classBreakInfos, defaultSymbol })
}

export function createDashboardRiskRenderer(
  mode: DashboardMapMode,
  collection: DashboardRuntimeGridCollection,
): SimpleRenderer | UniqueValueRenderer | ClassBreakRenderer {
  if (mode === 'rmax') return rmaxRenderer(collection)
  if (mode === 'hotspot') return hotspotRenderer()
  return riskLevelRenderer()
}

export function createDashboardRuntimeGridCollection(map: DashboardMapVM): DashboardRuntimeGridCollection {
  const geometryById = new Map(map.geometry.features.map((feature) => [feature.id, feature.geometry]))
  const features = map.grids.flatMap((grid): DashboardRuntimeGridFeature[] => {
    const geometry = geometryById.get(grid.gridId)
    if (!geometry) return []
    return [{
      type: 'Feature',
      id: grid.gridId,
      geometry,
      properties: {
        gridId: grid.gridId,
        districtId: grid.districtId,
        districtName: grid.districtName,
        riskValue: Number.isFinite(grid.riskValue) ? grid.riskValue : 0,
        riskLevel: grid.riskLevel,
        gistarClass: grid.gistarClass,
        formalHotspot: grid.formalHotspot,
      },
    }]
  })
  return { type: 'FeatureCollection', features }
}

export function createDashboardSelectedGridFeature(
  collection: DashboardRuntimeGridCollection,
  gridId: string | null,
): DashboardRuntimeGridFeature | null {
  if (!gridId) return null
  return collection.features.find((feature) => feature.id === gridId) ?? null
}

export function createDashboardSelectedPoiFeature(poi: DashboardPoiVM | null): DashboardRuntimePoiFeature | null {
  if (!poi) return null
  return {
    type: 'Feature',
    id: poi.poiId,
    geometry: { type: 'Point', coordinates: [poi.longitude, poi.latitude] },
    properties: {
      poiId: poi.poiId,
      poiType: poi.poiType,
      name: poi.name ?? '未命名POI',
      gridId: poi.gridId,
      districtId: poi.districtId,
    },
  }
}
