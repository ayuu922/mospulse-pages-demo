import { processedRiskAssetManifestUrl } from '@/generated/processedRiskManifest'
import { createProcessedRiskRepository } from '@/repositories/processedRiskRepository'
import {
  buildSpatialRoute,
  isSpatialRoutePath,
  spatialContextFromStore,
} from '@/router/spatialRouteContext'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { ProcessedGridContext } from '@/types/processedRisk'
import type {
  GlobalGridValidator,
  GlobalSearchCatalogEntry,
  GlobalSearchDistrictEntry,
  GlobalSearchFeatureMetricEntry,
  GlobalSearchGridResult,
  GlobalSearchGridValidationState,
  GlobalSearchResult,
} from '@/types/globalSearch'
import type { QuarterNumber } from '@/types/viewModels/common'
import { ref, type Ref } from 'vue'
import type { LocationQueryRaw, RouteLocationRaw, Router } from 'vue-router'
import { isCompleteGridQuery, normalizeGridQuery } from '@/utils/globalSearch'

export type GlobalGridContextLoader = (
  quarter: QuarterNumber,
) => Promise<ProcessedGridContext>

export function createGlobalGridValidator(
  loadGridContext: GlobalGridContextLoader,
): GlobalGridValidator {
  const contextCache = new Map<QuarterNumber, Promise<ProcessedGridContext>>()

  function loadCachedContext(quarter: QuarterNumber) {
    const cached = contextCache.get(quarter)
    if (cached) return cached
    const pending = loadGridContext(quarter).catch((error: unknown) => {
      contextCache.delete(quarter)
      throw error
    })
    contextCache.set(quarter, pending)
    return pending
  }

  return {
    async validate({ gridId, year, quarter }) {
      const context = await loadCachedContext(quarter)
      const feature = context.features.find((candidate) => candidate.grid_id === gridId)
      if (!feature) return null
      const region = context.manifest.regions.find(
        (candidate) => candidate.districtCode === feature.district_code,
      )
      if (!region) return null
      return {
        gridId,
        regionId: region.id,
        regionName: region.label,
        year,
        quarter,
      }
    },
  }
}

const defaultRiskRepository = createProcessedRiskRepository(processedRiskAssetManifestUrl)

export function createDefaultGlobalGridValidator(): GlobalGridValidator {
  return createGlobalGridValidator((quarter) => defaultRiskRepository.loadGridContext(quarter))
}

export interface GlobalSearchNavigationOptions {
  router: Router
  store: ReturnType<typeof useSpatialContextStore>
  gridValidator: GlobalGridValidator
  isSpatialPath?: (path: string) => boolean
}

export interface GlobalSearchNavigationController {
  readonly gridValidationState: Readonly<Ref<GlobalSearchGridValidationState>>
  validateGrid(gridId: string): Promise<GlobalSearchGridResult | null>
  navigate(result: GlobalSearchResult): Promise<void>
  resetGridValidation(): void
  dispose(): void
}

const initialGridValidationState = (): GlobalSearchGridValidationState => ({
  status: 'idle',
  query: '',
  result: null,
  message: null,
})

type NavigationLocation = RouteLocationRaw

function queryValue(value: unknown): string | null {
  if (Array.isArray(value)) return value.length > 0 ? String(value[0]) : null
  return value === undefined || value === null ? null : String(value)
}

function hasSameQuery(
  currentQuery: Record<string, unknown>,
  targetQuery: LocationQueryRaw,
) {
  const currentKeys = Object.keys(currentQuery).sort()
  const targetKeys = Object.keys(targetQuery).sort()
  if (currentKeys.length !== targetKeys.length) return false
  return targetKeys.every((key, index) =>
    key === currentKeys[index] && queryValue(currentQuery[key]) === targetQuery[key],
  )
}

function toGridResult(value: {
  gridId: string
  regionId: GlobalSearchGridResult['regionId']
  regionName: string
  year: number
  quarter: QuarterNumber
}): GlobalSearchGridResult {
  return {
    id: 'grid:' + value.gridId,
    kind: 'grid',
    title: value.gridId,
    description: value.regionName + ' · ' + value.year + ' Q' + value.quarter,
    gridId: value.gridId,
    regionId: value.regionId,
    regionName: value.regionName,
    year: value.year,
    quarter: value.quarter,
    stableOrder: -1,
  }
}

export function useGlobalSearchNavigation(
  options: GlobalSearchNavigationOptions,
): GlobalSearchNavigationController {
  const gridValidationState = ref<GlobalSearchGridValidationState>(initialGridValidationState())
  const spatialPathPredicate = options.isSpatialPath ?? isSpatialRoutePath
  let validationEpoch = 0
  let disposed = false

  function isCurrentLocation(location: NavigationLocation) {
    const currentRoute = options.router.currentRoute.value
    if (typeof location === 'string') {
      return currentRoute.path === location && Object.keys(currentRoute.query).length === 0
    }
    if (!('path' in location) || typeof location.path !== 'string') return false
    return currentRoute.path === location.path
      && hasSameQuery(currentRoute.query, location.query ?? {})
  }

  function locationForFeature(entry: GlobalSearchFeatureMetricEntry): NavigationLocation {
    const current = spatialContextFromStore(options.store)
    return spatialPathPredicate(entry.routePath)
      ? buildSpatialRoute(entry.routePath, current)
      : entry.routePath
  }

  function locationForDistrict(entry: GlobalSearchDistrictEntry): NavigationLocation {
    const current = spatialContextFromStore(options.store)
    const target = { ...current, region: entry.regionId, grid: null }
    const currentPath = options.router.currentRoute.value.path
    return spatialPathPredicate(currentPath)
      ? buildSpatialRoute(currentPath, target)
      : buildSpatialRoute('/', target)
  }

  function locationForGrid(result: GlobalSearchGridResult): NavigationLocation {
    const current = spatialContextFromStore(options.store)
    return buildSpatialRoute('/risk', {
      ...current,
      region: result.regionId,
      grid: result.gridId,
    })
  }

  async function navigate(result: GlobalSearchResult) {
    const location = result.kind === 'district'
      ? locationForDistrict(result)
      : result.kind === 'grid'
        ? locationForGrid(result)
        : locationForFeature(result)
    if (isCurrentLocation(location)) return
    const failure = await options.router.push(location)
    if (failure) throw failure
  }

  async function validateGrid(input: string): Promise<GlobalSearchGridResult | null> {
    const gridId = normalizeGridQuery(input)
    if (!isCompleteGridQuery(input) || disposed) {
      if (!disposed) gridValidationState.value = initialGridValidationState()
      return null
    }

    const epoch = ++validationEpoch
    const current = spatialContextFromStore(options.store)
    gridValidationState.value = {
      status: 'loading',
      query: gridId,
      result: null,
      message: null,
    }

    try {
      const value = await options.gridValidator.validate({
        gridId,
        year: current.year,
        quarter: current.quarter,
      })
      const result = value ? toGridResult(value) : null
      if (disposed || epoch !== validationEpoch) return result
      gridValidationState.value = result
        ? { status: 'success', query: gridId, result, message: null }
        : { status: 'error', query: gridId, result: null, message: '无法验证该网格' }
      return result
    } catch (error: unknown) {
      if (!disposed && epoch === validationEpoch) {
        gridValidationState.value = {
          status: 'error',
          query: gridId,
          result: null,
          message: error instanceof Error ? error.message : '网格验证失败',
        }
      }
      throw error
    }
  }

  function resetGridValidation() {
    validationEpoch += 1
    if (!disposed) gridValidationState.value = initialGridValidationState()
  }

  function dispose() {
    disposed = true
    validationEpoch += 1
  }

  return {
    gridValidationState,
    validateGrid,
    navigate,
    resetGridValidation,
    dispose,
  }
}
