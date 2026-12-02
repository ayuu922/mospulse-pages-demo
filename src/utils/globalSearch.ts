import type {
  GlobalSearchCatalogEntry,
  GlobalSearchDistrictEntry,
  GlobalSearchFeatureMetricEntry,
  GlobalSearchGridResult,
} from '@/types/globalSearch'

const GRID_PATTERN = /^R\d{3}_C\d{3}$/
const MAX_RESULTS = 8

export interface GlobalSearchMatchGroups {
  featureMetric: GlobalSearchFeatureMetricEntry[]
  district: GlobalSearchDistrictEntry[]
  grid: GlobalSearchGridResult[]
}

export function normalizeGlobalQuery(input: string): string {
  const normalized = input.normalize('NFKC').trim().replace(/\s+/gu, ' ')
  const lowered = normalized.toLowerCase()
  if (lowered.replace(/\s+/gu, '') === 'gi*') return 'Gi*'
  return lowered === 'rmax' ? 'rmax' : lowered
}

export function normalizeGridQuery(input: string): string {
  return input.normalize('NFKC').replace(/\s+/gu, '').toUpperCase()
}

export function isCompleteGridQuery(input: string): boolean {
  return GRID_PATTERN.test(normalizeGridQuery(input))
}

function matchScore(query: string, entry: GlobalSearchCatalogEntry): number | null {
  let best: number | null = null
  for (const value of [entry.title, ...entry.aliases]) {
    const normalized = normalizeGlobalQuery(value)
    const score = normalized === query
      ? 0
      : normalized.startsWith(query)
        ? 1
        : normalized.includes(query)
          ? 2
          : null
    if (score !== null && (best === null || score < best)) best = score
  }
  return best
}

function isFeatureMetric(entry: GlobalSearchCatalogEntry | GlobalSearchGridResult): entry is GlobalSearchFeatureMetricEntry {
  return entry.kind === 'feature' || entry.kind === 'metric'
}

function isDistrict(entry: GlobalSearchCatalogEntry | GlobalSearchGridResult): entry is GlobalSearchDistrictEntry {
  return entry.kind === 'district'
}

export function searchGlobalCatalog(
  query: string,
  catalog: readonly GlobalSearchCatalogEntry[],
  gridResult?: GlobalSearchGridResult | null,
): GlobalSearchMatchGroups {
  const normalizedQuery = normalizeGlobalQuery(query)
  const empty: GlobalSearchMatchGroups = { featureMetric: [], district: [], grid: [] }
  if (!normalizedQuery) return empty

  const candidates: Array<{
    entry: GlobalSearchCatalogEntry | GlobalSearchGridResult
    score: number
    category: number
  }> = []

  catalog.forEach((entry) => {
    const score = matchScore(normalizedQuery, entry)
    if (score === null) return
    candidates.push({
      entry,
      score,
      category: entry.kind === 'district' ? 1 : 0,
    })
  })

  const normalizedGrid = normalizeGridQuery(query)
  if (
    gridResult
    && isCompleteGridQuery(query)
    && normalizeGridQuery(gridResult.gridId) === normalizedGrid
  ) {
    candidates.push({ entry: gridResult, score: 0, category: -1 })
  }

  const selected = candidates
    .sort((left, right) =>
      left.score - right.score
      || left.category - right.category
      || left.entry.stableOrder - right.entry.stableOrder
      || left.entry.id.localeCompare(right.entry.id),
    )
    .slice(0, MAX_RESULTS)
    .map(({ entry }) => entry)

  return {
    featureMetric: selected.filter(isFeatureMetric),
    district: selected.filter(isDistrict),
    grid: selected.filter((entry): entry is GlobalSearchGridResult => entry.kind === 'grid'),
  }
}
