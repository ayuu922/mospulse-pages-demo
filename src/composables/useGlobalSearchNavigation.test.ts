import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { ProcessedGridContext, ProcessedGridFeature } from '@/types/processedRisk'
import { createGlobalGridValidator, useGlobalSearchNavigation } from './useGlobalSearchNavigation'
import type { GlobalGridContextLoader } from './useGlobalSearchNavigation'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type {
  GlobalGridValidator,
  GlobalSearchDistrictEntry,
  GlobalSearchFeatureMetricEntry,
  GlobalSearchGridResult,
} from '@/types/globalSearch'

function feature(gridId: string, quarter: 1 | 2 | 3 | 4, districtCode: string): ProcessedGridFeature {
  return {
    grid_id: gridId,
    quarter,
    grid_row: 1,
    grid_col: 1,
    wgs84_lon: 113.2,
    wgs84_lat: 23.1,
    district: districtCode === '440103' ? '荔湾区' : '越秀区',
    district_code: districtCode,
    area_km2: 1,
    temperature: 1,
    relative_humidity: 1,
    precipitation: 1,
    fvc: 1,
    population_count: 1,
    population_density_km2: 1,
    ground_impervious: 1,
    ground_permeable: 1,
    infrastructure_light: 1,
    shelters: 1,
    structure_general: 1,
    structure_high_risk: 1,
    vegetation_high: 1,
    vegetation_low: 1,
    waste_containers: 1,
    water_accumulated: 1,
    water_artificial: 1,
    water_natural: 1,
    road_length_km: 1,
    road_density_km2: 1,
    access_distance_m: 1,
    access_cost: 1,
    poi_school_count: 1,
    poi_hospital_count: 1,
    poi_park_count: 1,
    poi_square_count: 1,
    poi_market_count: 1,
    poi_total_count: 5,
  }
}

function context(quarter: 1 | 2 | 3 | 4): ProcessedGridContext {
  return {
    manifest: {
      regions: [
        { id: 'district-440103', label: '荔湾区', districtCode: '440103' },
        { id: 'district-440104', label: '越秀区', districtCode: '440104' },
      ],
    },
    geometry: { type: 'FeatureCollection', features: [] },
    features: [
      feature('R087_C036', quarter, '440103'),
      feature('R088_C036', quarter, '440104'),
    ],
  }
}

describe('global grid validator', () => {
  it('loads one ProcessedGridContext per quarter and independently resolves grid IDs', async () => {
    const loadGridContext = vi.fn<GlobalGridContextLoader>(async (quarter) => context(quarter))
    const validator = createGlobalGridValidator(loadGridContext)

    const first = await validator.validate({ gridId: 'R087_C036', year: 2025, quarter: 3 })
    const second = await validator.validate({ gridId: 'R088_C036', year: 2025, quarter: 3 })
    const otherQuarter = await validator.validate({ gridId: 'R087_C036', year: 2026, quarter: 4 })

    expect(loadGridContext).toHaveBeenCalledTimes(2)
    expect(first).toEqual({
      gridId: 'R087_C036',
      regionId: 'district-440103',
      regionName: '荔湾区',
      year: 2025,
      quarter: 3,
    })
    expect(second?.gridId).toBe('R088_C036')
    expect(second?.regionId).toBe('district-440104')
    expect(otherQuarter?.quarter).toBe(4)
  })

  it('returns null for an unknown grid or an unmapped district', async () => {
    const loadGridContext = vi.fn<GlobalGridContextLoader>(async (quarter) => context(quarter))
    const validator = createGlobalGridValidator(loadGridContext)

    expect(await validator.validate({ gridId: 'R999_C999', year: 2025, quarter: 3 })).toBeNull()

    const unmappedContext = context(3)
    const firstFeature = unmappedContext.features[0]
    if (!firstFeature) throw new Error('test context has no features')
    firstFeature.district_code = '440999'
    const unmappedLoader = vi.fn<GlobalGridContextLoader>(async () => unmappedContext)
    const unmappedValidator = createGlobalGridValidator(unmappedLoader)
    expect(await unmappedValidator.validate({ gridId: 'R087_C036', year: 2025, quarter: 3 })).toBeNull()
  })

  it('evicts a rejected quarter Promise and allows a retry without loading record shards', async () => {
    let attempt = 0
    const repository = {
      loadGridContext: vi.fn<GlobalGridContextLoader>(async (quarter) => {
        attempt += 1
        if (attempt === 1) throw new Error('quarter unavailable')
        return context(quarter)
      }),
      loadForecastDataset: vi.fn(() => {
        throw new Error('loadForecastDataset must not be called')
      }),
    }
    const validator = createGlobalGridValidator(repository.loadGridContext)

    await expect(validator.validate({ gridId: 'R087_C036', year: 2025, quarter: 3 })).rejects.toThrow('quarter unavailable')
    const result = await validator.validate({ gridId: 'R087_C036', year: 2025, quarter: 3 })

    expect(result?.gridId).toBe('R087_C036')
    expect(repository.loadGridContext).toHaveBeenCalledTimes(2)
    expect(repository.loadForecastDataset).not.toHaveBeenCalled()
  })

  it('shares a pending context Promise for concurrent IDs without sharing a result', async () => {
    let resolveContext!: (value: ProcessedGridContext) => void
    const pendingContext = new Promise<ProcessedGridContext>((resolve) => {
      resolveContext = resolve
    })
    const loadGridContext = vi.fn<GlobalGridContextLoader>(() => pendingContext)
    const validator = createGlobalGridValidator(loadGridContext)
    const first = validator.validate({ gridId: 'R087_C036', year: 2025, quarter: 3 })
    const second = validator.validate({ gridId: 'R088_C036', year: 2025, quarter: 3 })

    resolveContext(context(3))
    await expect(first).resolves.toMatchObject({ gridId: 'R087_C036' })
    await expect(second).resolves.toMatchObject({ gridId: 'R088_C036' })
    expect(loadGridContext).toHaveBeenCalledOnce()
  })
})

const riskEntry: GlobalSearchFeatureMetricEntry = {
  id: 'feature-risk',
  kind: 'feature',
  title: '风险预测',
  description: '风险页面',
  aliases: ['风险'],
  stableOrder: 1,
  icon: 'risk',
  routePath: '/risk',
}

const dataEntry: GlobalSearchFeatureMetricEntry = {
  id: 'feature-data',
  kind: 'feature',
  title: '数据管理',
  description: '数据页面',
  aliases: ['数据'],
  stableOrder: 2,
  icon: 'data',
  routePath: '/data',
}

const districtEntry: GlobalSearchDistrictEntry = {
  id: 'district:district-440104',
  kind: 'district',
  title: '越秀区',
  description: '区县',
  aliases: ['越秀区'],
  stableOrder: 1001,
  icon: 'district',
  regionId: 'district-440104',
}

const validatedGrid: GlobalSearchGridResult = {
  id: 'grid:R088_C036',
  kind: 'grid',
  title: 'R088_C036',
  description: '越秀区 · 2025 Q3',
  gridId: 'R088_C036',
  regionId: 'district-440104',
  regionName: '越秀区',
  year: 2025,
  quarter: 3,
  stableOrder: 0,
}

function createStore() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useSpatialContextStore(pinia)
  store.setSpatialContext('district-440103', '2025-Q3')
  store.selectGrid('R087_C036')
  return store
}

function createRouterStub(path: string, query: Record<string, string> = {}, push = vi.fn(async () => undefined)) {
  return {
    currentRoute: ref({ path, query }),
    push,
  } as unknown as Parameters<typeof useGlobalSearchNavigation>[0]['router']
}

function createValidator(result: GlobalSearchGridResult | null = validatedGrid): GlobalGridValidator {
  return { validate: vi.fn(async () => result ? {
    gridId: result.gridId,
    regionId: result.regionId,
    regionName: result.regionName,
    year: result.year,
    quarter: result.quarter,
  } : null) }
}

describe('global search navigation', () => {
  it('uses target-path classification and preserves spatial context for feature/metric results', async () => {
    const store = createStore()
    const push = vi.fn(async () => undefined)
    const router = createRouterStub('/data', {}, push)
    const navigation = useGlobalSearchNavigation({ router, store, gridValidator: createValidator() })

    await navigation.navigate(riskEntry)
    expect(push).toHaveBeenCalledWith({
      path: '/risk',
      query: { year: '2025', quarter: '3', region: 'district-440103', grid: 'R087_C036' },
    })

    const dataPush = vi.fn(async () => undefined)
    const dataNavigation = useGlobalSearchNavigation({
      router: createRouterStub('/risk', {}, dataPush),
      store,
      gridValidator: createValidator(),
    })
    await dataNavigation.navigate(dataEntry)
    expect(dataPush).toHaveBeenLastCalledWith('/data')
    navigation.dispose()
    dataNavigation.dispose()
  })

  it('keeps the current spatial path for a district and returns to home from non-spatial paths', async () => {
    const store = createStore()
    const spatialPush = vi.fn(async () => undefined)
    const spatialNavigation = useGlobalSearchNavigation({
      router: createRouterStub('/risk', { year: '2025', quarter: '3', region: 'district-440103', grid: 'R087_C036' }, spatialPush),
      store,
      gridValidator: createValidator(),
    })
    await spatialNavigation.navigate(districtEntry)
    expect(spatialPush).toHaveBeenCalledWith({
      path: '/risk',
      query: { year: '2025', quarter: '3', region: 'district-440104' },
    })

    const nonSpatialPush = vi.fn(async () => undefined)
    const nonSpatialNavigation = useGlobalSearchNavigation({
      router: createRouterStub('/data', {}, nonSpatialPush),
      store,
      gridValidator: createValidator(),
    })
    await nonSpatialNavigation.navigate(districtEntry)
    expect(nonSpatialPush).toHaveBeenCalledWith({
      path: '/',
      query: { year: '2025', quarter: '3', region: 'district-440104' },
    })
    spatialNavigation.dispose()
    nonSpatialNavigation.dispose()
  })

  it('routes a validated grid to risk with its region and current period', async () => {
    const store = createStore()
    const push = vi.fn(async () => undefined)
    const navigation = useGlobalSearchNavigation({
      router: createRouterStub('/hotspot', {}, push),
      store,
      gridValidator: createValidator(validatedGrid),
    })

    await navigation.navigate(validatedGrid)
    expect(push).toHaveBeenCalledWith({
      path: '/risk',
      query: { year: '2025', quarter: '3', region: 'district-440104', grid: 'R088_C036' },
    })
    expect(store.selectedRegionId).toBe('district-440103')
    expect(store.selectedGridId).toBe('R087_C036')
    navigation.dispose()
  })

  it('treats an identical target location as a successful no-op', async () => {
    const store = createStore()
    const push = vi.fn(async () => undefined)
    const navigation = useGlobalSearchNavigation({
      router: createRouterStub('/risk', { year: '2025', quarter: '3', region: 'district-440103', grid: 'R087_C036' }, push),
      store,
      gridValidator: createValidator(),
    })

    await expect(navigation.navigate(riskEntry)).resolves.toBeUndefined()
    expect(push).not.toHaveBeenCalled()
    navigation.dispose()
  })

  it('does not write Store before Router resolves and exposes navigation failures', async () => {
    const store = createStore()
    let resolvePush!: (value: undefined) => void
    const push = vi.fn(() => new Promise<undefined>((resolve) => { resolvePush = resolve }))
    const navigation = useGlobalSearchNavigation({
      router: createRouterStub('/risk', {}, push),
      store,
      gridValidator: createValidator(),
    })

    const pending = navigation.navigate(districtEntry)
    expect(store.selectedRegionId).toBe('district-440103')
    expect(store.selectedGridId).toBe('R087_C036')
    resolvePush(undefined)
    await pending
    expect(store.selectedRegionId).toBe('district-440103')

    const rejected = vi.fn(async () => { throw new Error('navigation aborted') })
    const failedNavigation = useGlobalSearchNavigation({
      router: createRouterStub('/risk', {}, rejected),
      store,
      gridValidator: createValidator(),
    })
    await expect(failedNavigation.navigate(districtEntry)).rejects.toThrow('navigation aborted')
    expect(store.selectedGridId).toBe('R087_C036')
    navigation.dispose()
    failedNavigation.dispose()
  })

  it('keeps only the latest grid validation epoch and suppresses updates after dispose', async () => {
    const store = createStore()
    type GridValidation = Awaited<ReturnType<GlobalGridValidator['validate']>>
    const deferred = new Map<string, { resolve: (value: GridValidation) => void }>()
    const validator: GlobalGridValidator = {
      validate: vi.fn<GlobalGridValidator['validate']>((input) => new Promise<GridValidation>((resolve) => {
        deferred.set(input.gridId, { resolve })
      })),
    }
    const navigation = useGlobalSearchNavigation({
      router: createRouterStub('/risk'),
      store,
      gridValidator: validator,
    })

    const first = navigation.validateGrid('R087_C036')
    const second = navigation.validateGrid('R088_C036')
    deferred.get('R088_C036')?.resolve({
      gridId: 'R088_C036', regionId: 'district-440104', regionName: '越秀区', year: 2025, quarter: 3,
    })
    deferred.get('R087_C036')?.resolve({
      gridId: 'R087_C036', regionId: 'district-440103', regionName: '荔湾区', year: 2025, quarter: 3,
    })
    await Promise.all([first, second])
    expect(navigation.gridValidationState.value.query).toBe('R088_C036')
    expect(navigation.gridValidationState.value.result?.gridId).toBe('R088_C036')

    const late = navigation.validateGrid('R087_C036')
    const stateBeforeDispose = { ...navigation.gridValidationState.value }
    navigation.dispose()
    deferred.get('R087_C036')?.resolve({
      gridId: 'R087_C036', regionId: 'district-440103', regionName: '荔湾区', year: 2025, quarter: 3,
    })
    await late
    expect(navigation.gridValidationState.value).toEqual(stateBeforeDispose)
  })
})
