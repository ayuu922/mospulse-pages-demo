import type { ProcessedScenePoiCatalog } from '@/types/processedScene'
import type {
  DashboardPoiCatalogVM,
  DashboardPoiTypeVM,
  DashboardPoiVM,
} from '@/types/viewModels/dashboard'

const dashboardPoiTypes: readonly DashboardPoiTypeVM[] = ['school', 'hospital', 'market']

function isDashboardPoiType(value: string): value is DashboardPoiTypeVM {
  return dashboardPoiTypes.includes(value as DashboardPoiTypeVM)
}

function emptyTypeCounts(): Record<DashboardPoiTypeVM, number> {
  return { school: 0, hospital: 0, market: 0 }
}

export function createProcessedDashboardPoiCatalog(
  catalog: ProcessedScenePoiCatalog,
): DashboardPoiCatalogVM {
  const typeCounts = emptyTypeCounts()
  const districtTypeCounts: DashboardPoiCatalogVM['districtTypeCounts'] = {
    guangzhou: emptyTypeCounts(),
  }
  const seenIds = new Set<string>()

  const pois = catalog.pois.map<DashboardPoiVM>((poi) => {
    if (seenIds.has(poi.poi_id)) {
      throw new Error(`正式POI存在重复poi_id：${poi.poi_id}`)
    }
    seenIds.add(poi.poi_id)
    if (!isDashboardPoiType(poi.poi_type)) {
      throw new Error(`正式POI存在未知类型：${String(poi.poi_type)}`)
    }
    if (!Number.isFinite(poi.wgs84_lon) || !Number.isFinite(poi.wgs84_lat)) {
      throw new Error(`正式POI坐标不是有限数值：${poi.poi_id}`)
    }
    const region = catalog.manifest.regions.find((item) => item.districtCode === poi.district_code)
    if (!region || region.id === 'guangzhou' || region.districtCode === null) {
      throw new Error(`正式POI未知区县编码：${poi.district_code}`)
    }
    const districtCounts = districtTypeCounts[region.id] ?? emptyTypeCounts()
    districtCounts[poi.poi_type] += 1
    districtTypeCounts[region.id] = districtCounts
    typeCounts[poi.poi_type] += 1

    return {
      poiId: poi.poi_id,
      name: poi.name,
      poiType: poi.poi_type,
      longitude: poi.wgs84_lon,
      latitude: poi.wgs84_lat,
      districtId: region.id,
      districtName: region.label,
      gridId: poi.grid_id,
    }
  })

  return {
    totalCount: pois.length,
    typeCounts,
    districtTypeCounts: {
      ...districtTypeCounts,
      guangzhou: { ...typeCounts },
    },
    pois,
  }
}
