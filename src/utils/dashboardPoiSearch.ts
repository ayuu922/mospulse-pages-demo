import type {
  DashboardPoiCatalogVM,
  DashboardPoiTypeVM,
  DashboardPoiVM,
} from '@/types/viewModels/dashboard'
import type { RegionId } from '@/types/viewModels/common'

const typeLabels: Record<DashboardPoiTypeVM, string> = {
  school: '学校',
  hospital: '医院',
  market: '市场',
}

export interface DashboardPoiSearchIndexEntry {
  poi: DashboardPoiVM
  sourceIndex: number
  normalizedName: string
  normalizedDisplayName: string
  normalizedDistrictName: string
  normalizedTypeLabel: string
}

export interface DashboardPoiSearchIndex {
  entries: DashboardPoiSearchIndexEntry[]
}

export function normalizeDashboardPoiQuery(value: string): string {
  return value
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('zh-CN')
}

export function dashboardPoiDisplayName(poi: DashboardPoiVM): string {
  return poi.name?.trim() || `未命名${typeLabels[poi.poiType]}`
}

export function createDashboardPoiSearchIndex(catalog: DashboardPoiCatalogVM): DashboardPoiSearchIndex {
  return {
    entries: catalog.pois.map((poi, sourceIndex) => ({
      poi,
      sourceIndex,
      normalizedName: normalizeDashboardPoiQuery(poi.name ?? ''),
      normalizedDisplayName: normalizeDashboardPoiQuery(dashboardPoiDisplayName(poi)),
      normalizedDistrictName: normalizeDashboardPoiQuery(poi.districtName),
      normalizedTypeLabel: normalizeDashboardPoiQuery(typeLabels[poi.poiType]),
    })),
  }
}

function matchScore(entry: DashboardPoiSearchIndexEntry, query: string): number | null {
  if (entry.normalizedName === query && query.length > 0) return 0
  if (entry.normalizedName.startsWith(query) && query.length > 0) return 1
  if (entry.normalizedName.includes(query) && query.length > 0) return 2
  const districtShortName = entry.normalizedDistrictName.endsWith('区')
    ? entry.normalizedDistrictName.slice(0, -1)
    : entry.normalizedDistrictName
  const combined = `${entry.normalizedDistrictName} ${districtShortName} ${entry.normalizedTypeLabel} ${entry.normalizedDisplayName}`
  if (combined.includes(query) && query.length > 0) return 3
  return null
}

export function searchDashboardPoi(
  index: DashboardPoiSearchIndex,
  query: string,
  regionId: RegionId,
  limit = 20,
): DashboardPoiVM[] {
  const normalizedQuery = normalizeDashboardPoiQuery(query)
  if (!normalizedQuery) return []
  const boundedLimit = Math.max(0, Math.min(20, Math.floor(limit)))
  return index.entries
    .filter((entry) => regionId === 'guangzhou' || entry.poi.districtId === regionId)
    .map((entry) => ({ entry, score: matchScore(entry, normalizedQuery) }))
    .filter((item): item is { entry: DashboardPoiSearchIndexEntry; score: number } => item.score !== null)
    .sort((first, second) => first.score - second.score || first.entry.sourceIndex - second.entry.sourceIndex)
    .slice(0, boundedLimit)
    .map(({ entry }) => entry.poi)
}
