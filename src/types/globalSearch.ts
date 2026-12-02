import type { QuarterNumber, RegionId } from '@/types/viewModels/common'

export type GlobalSearchKind = 'feature' | 'metric' | 'district' | 'grid'

export interface GlobalSearchCatalogBase {
  id: string
  title: string
  description: string
  aliases: readonly string[]
  stableOrder: number
  icon: string
}

export interface GlobalSearchFeatureMetricEntry extends GlobalSearchCatalogBase {
  kind: 'feature' | 'metric'
  routePath: string
}

export interface GlobalSearchDistrictEntry extends GlobalSearchCatalogBase {
  kind: 'district'
  regionId: RegionId
}

export type GlobalSearchCatalogEntry =
  | GlobalSearchFeatureMetricEntry
  | GlobalSearchDistrictEntry

export interface GlobalSearchGridResult {
  id: string
  kind: 'grid'
  title: string
  description: string
  gridId: string
  regionId: RegionId
  regionName: string
  year: number
  quarter: QuarterNumber
  stableOrder: number
}

export type GlobalSearchResult = GlobalSearchCatalogEntry | GlobalSearchGridResult

export interface GlobalGridValidator {
  validate(input: {
    gridId: string
    year: number
    quarter: QuarterNumber
  }): Promise<{
    gridId: string
    regionId: RegionId
    regionName: string
    year: number
    quarter: QuarterNumber
  } | null>
}

export type GlobalSearchGridValidationStatus = 'idle' | 'loading' | 'success' | 'error'

export interface GlobalSearchGridValidationState {
  status: GlobalSearchGridValidationStatus
  query: string
  result: GlobalSearchGridResult | null
  message: string | null
}
