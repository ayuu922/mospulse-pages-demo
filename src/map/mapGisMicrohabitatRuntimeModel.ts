import type { GridGeometryVM, MapViewModel } from '@/types/viewModels/map'

export interface MapGisMicrohabitatGridProperties {
  gridId: string
  district: string
  fillColor: string
}

export interface MapGisMicrohabitatGridFeature {
  type: 'Feature'
  id: string
  geometry: GridGeometryVM
  properties: MapGisMicrohabitatGridProperties
}

export interface MapGisMicrohabitatGridCollection {
  type: 'FeatureCollection'
  features: MapGisMicrohabitatGridFeature[]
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

function createGridContentSignature(features: MapGisMicrohabitatGridFeature[]) {
  let hash = 2166136261
  features.forEach((feature) => {
    ;[
      feature.id,
      feature.properties.gridId,
      feature.properties.district,
      feature.properties.fillColor,
      JSON.stringify(feature.geometry.coordinates),
    ].forEach((value) => {
      hash = updateContentHash(hash, value)
    })
  })
  return `microhabitat-grid:${features.length}:${(hash >>> 0).toString(16)}`
}

/**
 * 将页面已经确定的全年主导因素颜色和网格几何投影成 MapGIS 二维专题 source。
 * 主导因素、归因值和审计字段均由页面 VM 提供，这里不重新计算业务语义。
 */
export function createMicrohabitatGridCollection(
  map: MapViewModel,
): MapGisMicrohabitatGridCollection {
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
    contentSignature: createGridContentSignature(features),
  }
}
