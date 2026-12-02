import type {
  GridGeometryVM,
  MapViewModel,
} from '@/types/viewModels/map'
import type { HotspotAnalysisModeVM } from '@/types/viewModels/hotspot'

export interface MapGisHotspotGridProperties {
  gridId: string
  district: string
  fillColor: string
}

export interface MapGisHotspotGridFeature {
  type: 'Feature'
  id: string
  geometry: GridGeometryVM
  properties: MapGisHotspotGridProperties
}

export interface MapGisHotspotGridCollection {
  type: 'FeatureCollection'
  features: MapGisHotspotGridFeature[]
  contentSignature?: string
}

function updateContentHash(hash: number, value: unknown) {
  const text = String(value ?? '')
  let next = hash
  for (let index = 0; index < text.length; index += 1) {
    next ^= text.charCodeAt(index)
    next = Math.imul(next, 16777619)
  }
  next ^= 124
  return Math.imul(next, 16777619)
}

function createGridContentSignature(
  features: MapGisHotspotGridFeature[],
  mode: HotspotAnalysisModeVM,
) {
  let hash = 2166136261
  features.forEach((feature) => {
    ;[
      mode,
      feature.id,
      feature.properties.gridId,
      feature.properties.district,
      feature.properties.fillColor,
      JSON.stringify(feature.geometry.coordinates),
    ].forEach((value) => {
      hash = updateContentHash(hash, value)
    })
  })
  return `hotspot-grid:${mode}:${features.length}:${(hash >>> 0).toString(16)}`
}

/**
 * 把热点页已经生成的 MapViewModel 投影成 MapGIS 的二维专题 source。
 * 这里不重算 Gi*、LISA、迁移分类，只搬运页面确定的几何和填充色。
 */
export function createHotspotGridCollection(
  map: MapViewModel,
  mode: HotspotAnalysisModeVM,
): MapGisHotspotGridCollection {
  const cellById = new Map(map.grids.map((cell) => [cell.id, cell]))
  const features = (map.geometry?.features ?? []).flatMap((geometryFeature) => {
    const cell = cellById.get(geometryFeature.id)
    if (!cell) return []
    return [{
      type: 'Feature' as const,
      id: geometryFeature.id,
      geometry: geometryFeature.geometry,
      properties: {
        gridId: geometryFeature.id,
        district: cell.tooltip.find((item) => item.id === 'district')?.value ?? '未知区县',
        fillColor: cell.fillColor,
      },
    }]
  })

  return {
    type: 'FeatureCollection',
    features,
    contentSignature: createGridContentSignature(features, mode),
  }
}
