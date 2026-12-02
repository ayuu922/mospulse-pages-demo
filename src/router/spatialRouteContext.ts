import { watch } from 'vue'
import type { Pinia } from 'pinia'
import type {
  LocationQuery,
  LocationQueryRaw,
  Router,
} from 'vue-router'
import { quarterOptionsVM, regionOptionsVM } from '@/config/dataSource'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { QuarterNumber, RegionId } from '@/types/viewModels/common'

export interface SpatialRouteContext {
  year: number
  quarter: QuarterNumber
  region: RegionId
  grid: string | null
}

// Scene 与二维分析页共享基础空间上下文；Scene 专题模式和相机状态仍留在页面内部。
const spatialPaths = new Set(['/', '/risk', '/hotspot', '/microhabitat', '/ai', '/scene', '/scene-webclient', '/report'])
const validYears = new Set(quarterOptionsVM.map((option) => option.year))
const validRegions = new Set<RegionId>(regionOptionsVM.map((option) => option.id))
const gridIdPattern = /^R\d{3}_C\d{3}$/

export function isSpatialRoutePath(path: string) {
  return spatialPaths.has(path)
}

function firstQueryValue(value: LocationQuery[string] | LocationQueryRaw[string]) {
  return Array.isArray(value) ? value[0] : value
}

/**
 * URL 只负责恢复轻量空间上下文；网格是否属于当前区域仍由页面加载正式分片后调用
 * reconcileSelectedGrid 校验，避免路由层复制一套 grid geometry 规则。
 */
export function parseSpatialRouteQuery(
  query: LocationQuery | LocationQueryRaw | Record<string, unknown>,
  fallback: SpatialRouteContext,
): SpatialRouteContext {
  const rawYear = firstQueryValue(query.year as LocationQuery[string])
  const rawQuarter = firstQueryValue(query.quarter as LocationQuery[string])
  const rawRegion = firstQueryValue(query.region as LocationQuery[string])
  const rawGrid = firstQueryValue(query.grid as LocationQuery[string])
  const year = Number(rawYear)
  const quarter = Number(rawQuarter)
  const region = typeof rawRegion === 'string' && validRegions.has(rawRegion as RegionId)
    ? rawRegion as RegionId
    : fallback.region

  return {
    year: validYears.has(year) ? year : fallback.year,
    quarter: [1, 2, 3, 4].includes(quarter) ? quarter as QuarterNumber : fallback.quarter,
    region,
    grid: typeof rawGrid === 'string' && gridIdPattern.test(rawGrid) ? rawGrid : null,
  }
}

export function serializeSpatialRouteContext(context: SpatialRouteContext): LocationQueryRaw {
  const query: LocationQueryRaw = {
    year: String(context.year),
    quarter: String(context.quarter),
    region: context.region,
  }
  if (context.grid && gridIdPattern.test(context.grid)) query.grid = context.grid
  return query
}

export function buildSpatialRoute(
  path: string,
  context: SpatialRouteContext,
) {
  return { path, query: serializeSpatialRouteContext(context) }
}

export function spatialContextFromStore(store: ReturnType<typeof useSpatialContextStore>): SpatialRouteContext {
  const quarter = store.selectedQuarter
  return {
    year: quarter?.year ?? 2025,
    quarter: quarter?.quarter ?? 3,
    region: store.selectedRegionId,
    grid: store.selectedGridId,
  }
}

function sameSpatialQuery(query: LocationQuery, context: SpatialRouteContext) {
  const expected = serializeSpatialRouteContext(context)
  return String(firstQueryValue(query.year)) === expected.year
    && String(firstQueryValue(query.quarter)) === expected.quarter
    && String(firstQueryValue(query.region)) === expected.region
    && (firstQueryValue(query.grid) ?? null) === (expected.grid ?? null)
    && Object.keys(query).every((key) => ['year', 'quarter', 'region', 'grid'].includes(key))
}

/**
 * 导航守卫先完成 URL→Store，保证页面 immediate watch 首次读取的就是深链时间片。
 * Store→URL 仅在非 hydration 阶段执行 replace，并通过规范化比较去重，阻断双向 watch 循环。
 */
export function installSpatialRouteSync(router: Router, pinia: Pinia) {
  const store = useSpatialContextStore(pinia)
  let skipHydrationEcho = false

  router.beforeEach((to) => {
    if (!isSpatialRoutePath(to.path)) return true
    const currentContext = spatialContextFromStore(store)
    const context = parseSpatialRouteQuery(to.query, currentContext)
    const contextChanged = currentContext.year !== context.year
      || currentContext.quarter !== context.quarter
      || currentContext.region !== context.region
      || currentContext.grid !== context.grid
    if (contextChanged) skipHydrationEcho = true
    store.setSpatialContext(context.region, `${context.year}-Q${context.quarter}`)
    store.selectGrid(context.grid)

    if (!sameSpatialQuery(to.query, context)) {
      return { path: to.path, query: serializeSpatialRouteContext(context), hash: to.hash, replace: true }
    }
    return true
  })

  return watch(
    () => [store.selectedRegionId, store.selectedQuarterId, store.selectedGridId] as const,
    () => {
      if (skipHydrationEcho) {
        skipHydrationEcho = false
        return
      }
      const route = router.currentRoute.value
      if (!isSpatialRoutePath(route.path)) return
      const context = spatialContextFromStore(store)
      if (sameSpatialQuery(route.query, context)) return
      void router.replace({ path: route.path, query: serializeSpatialRouteContext(context), hash: route.hash })
    },
    // post 会把 setSpatialContext 内的 region/quarter 原子更新合并成一次 replace，避免中间态竞争。
    { flush: 'post' },
  )
}
