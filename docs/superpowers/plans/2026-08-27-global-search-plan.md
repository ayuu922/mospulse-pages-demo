# MosquitoAI 右上角全局搜索实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在应用壳层的 AppHeader 中交付一个只覆盖正式页面功能、业务指标、11 个正式区县和精确网格 ID 的全局搜索；保持首页正式 POI 搜索独立，复用现有空间路由与 Store 同步，不增加后端搜索或第二份业务数据资产。

**Architecture:** 静态目录由 globalSearchCatalog.ts 从正式页面映射和 regionOptionsVM 生成；globalSearch.ts 只做纯归一化、匹配、排序和分组；GlobalSearch.vue 只管理输入、移动入口、下拉、键盘/IME 和 ARIA；useGlobalSearchNavigation.ts 是唯一的路由与精确网格验证编排边界。网格验证通过 createProcessedRiskRepository.loadGridContext(quarter) 按季度缓存上下文 Promise，并在每次查询中独立查找 grid_id 与 district_code。AppHeader 只负责把目录、验证状态和选择事件连接起来，Router 守卫继续负责 URL → Store hydration。

**Tech Stack:** Vue 3 Composition API、TypeScript、Pinia、Vue Router、Vitest/jsdom、现有 Element Plus 图标与控件；不新增依赖，不使用搜索 SDK 或后端端点。

**Spec:** docs/superpowers/specs/2026-08-26-global-search-design.md

## Planned file map

| File | Responsibility in this plan |
| --- | --- |
| src/types/globalSearch.ts | Discriminated catalog/grid result, validator and UI validation-state contracts. |
| src/config/globalSearchCatalog.ts | Explicit feature/metric catalog and district entries derived from regionOptionsVM. |
| src/utils/globalSearch.ts | Pure normalization, exact/prefix/contains scoring, stable ranking, grouping and result limit. |
| src/composables/useGlobalSearchNavigation.ts | Quarter-safe validator, Router-first target-context construction, validation epoch and disposal. |
| src/components/layout/GlobalSearch.vue | Input/mobile trigger, local query, dropdown, keyboard/IME, focus, outside click and ARIA. |
| src/components/layout/AppHeader.vue | Header wiring, controller lifecycle, Promise rejection handling and header layout integration. |
| src/router/spatialRouteContext.ts | Only a public wrapper around the existing spatialPaths Set, if the current private set has no reusable predicate. |
| Task test files | Contract, unit, component, router and regression coverage alongside each implementation unit. |
| Existing AppLayout, Store, Risk, POI and MapGIS files | Read-only regression surface; unchanged by default. |

## Global Constraints

- 所有实施步骤针对 Frontend 仓库 D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend；不得操作 Root 仓库。开始实施前先记录当前分支、HEAD、完整 dirty/untracked 列表和空暂存区，既有内容属于用户并受保护。
- 本计划生成阶段只写本计划文档，不执行下面任何源码、测试、浏览器、服务或 Git 写操作；后续实施必须获得单独授权。
- 只新增或修改预计文件范围中的内容。不得修改首页 DashboardPoiSearch、POI Repository/Mapper/Catalog、MapGIS Runtime/Risk Layer/WMTS、Risk 业务加载语义、DeepSeek/Decision Assistant、后端、Vite 配置、依赖、lockfile 或 Root 文件。
- 全局搜索不读取 11,820 条 POI，不触碰首页 selectedPoi，不建立第二份网格几何或数据资产，不展示 /scene-webclient 或 DEV probe 路由。
- 严格 RED → GREEN：每个行为任务先补最小失败测试并运行确认失败原因属于缺失行为，再写最小实现并重新运行同一测试。不得为了测试先制造无法编译的 unresolved import 或破坏既有 dirty hunk。
- 区县与网格导航始终先构造目标 context 并执行 Router 导航；不在导航前调用 Store 写入。已有 installSpatialRouteSync 路由守卫负责 hydration、区域/季度原子更新及旧网格清理。
- 网格验证只能使用 createProcessedRiskRepository 的 loadGridContext(quarter)。按 quarter 缓存 ProcessedGridContext Promise；不同 gridId 每次在同一 context.features 中重新查找，若缓存单个结果，键必须同时包含 quarter 和 gridId。加载失败删除 quarter cache 以便重试；不得调用 loadForecastDataset 或加载四个风险记录分片。
- 生产代码不得使用 any、innerHTML、首页 POI 搜索状态、重复的空间路径集合、浏览器持久化搜索词或新的网络搜索端点。GlobalSearch.vue 不直接读取 Router、Pinia、Repository、地图或页面组件。
- 输入法必须有 compositionstart/compositionend 契约，并同时检查本地组合态和 event.isComposing；组合态中的 Enter、ArrowUp、ArrowDown 不确认、不移动活动项、不阻断为选择事件。
- 单元测试不得以真实墙钟时间作为 PASS/FAIL。性能验收固定浏览器版本、分辨率和数据集，每项至少运行三次并记录中位数；未达目标时记录为性能门禁失败，不得放宽测试断言。
- 任何范围外 dirty/untracked 文件只分类为既有用户修改并排除在本功能暂存/提交建议之外；不得删除、回退、restore、clean、覆盖、整理或修复它们。每个未来提交只显式列出本计划允许的文件。

---

### Task 0: 建立只读基线与实现边界

**Files:**

- No file changes.

**Interfaces:**

- Consumes only the current Frontend Git metadata and the approved design document.
- Produces a recorded baseline for branch, HEAD, staged state and protected dirty/untracked paths.

- [ ] **Step 1: Record the protected baseline.**

  Run:

  ~~~powershell
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' status --short --branch
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' rev-parse HEAD
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' diff --cached --name-status
  ~~~

  Expected baseline: branch feature/m8-2-m8-3-integration, HEAD e7a1b3e288076edc8ef839235d8bd96a74c56763, and an empty staged list. A mismatch stops implementation before any file is touched.

- [ ] **Step 2: Map the current call graph read-only.**

  Confirm App.vue → AppLayout.vue → AppHeader.vue → RouterView, the private spatialPaths Set in spatialRouteContext.ts, the existing useSpatialContextStore mutation methods, regionOptionsVM, generated processedRiskAssetManifestUrl, and createProcessedRiskRepository.loadGridContext. Confirm that no GlobalSearch component, globalSearch catalog, matcher, navigation composable or AppHeader test already exists.

- [ ] **Step 3: Record the allowed implementation boundary.**

  The expected production surface is the new global-search types/catalog/matcher/navigation/component plus AppHeader wiring and, only because the current path predicate is private, a minimal public isSpatialRoutePath export with its existing test. AppLayout and all Risk, POI and MapGIS files remain unchanged unless an integration test proves a direct blocker; any such exception requires its own review before editing.

Task 0 has no commit and must leave the working tree exactly as found.

### Task 1: Add discriminated search types and the formal catalog

**Files:**

- Create: src/types/globalSearch.ts
- Create: src/config/globalSearchCatalog.ts
- Create: src/config/globalSearchCatalog.test.ts

**Interfaces:**

~~~typescript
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
~~~

- [ ] **Step 1: Write failing catalog and type-contract tests.**

  Import the not-yet-created catalog and types, then assert that feature/metric entries have a routePath, district entries have a regionId and no routePath, and the union narrows without casts. Assert the catalog exposes all nine user-visible feature routes and the four metric destinations, never exposes /scene-webclient or a /dev route, and keeps explicit stableOrder values.

  Assert that the district portion is generated from regionOptionsVM.filter(option => option.id !== 'guangzhou'), contains exactly the 11 formal district IDs, and does not manually duplicate an administrative code, geometry or grid count. Assert that the catalog has no POI entries and that aliases include the approved Chinese and English forms for risk, Rmax, Gi*, LISA, SHAP, PSPNet, AI, MapGIS, data, report and home.

- [ ] **Step 2: Run the catalog tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/config/globalSearchCatalog.test.ts
  ~~~

  Expected RED cause: the new modules and exported discriminated contracts do not exist yet. Do not modify unrelated files to make this failure pass.

- [ ] **Step 3: Implement the type module and catalog with one formal source for districts.**

  Add the imports for QuarterNumber, RegionId and regionOptionsVM. Define feature and metric records with explicit stableOrder, routePath and immutable aliases. Generate district records from regionOptionsVM and filter out the city-wide default. Export a readonly globalSearchCatalog without loading network data, POIs, grid files or component state.

  ~~~typescript
  export const globalSearchCatalog: readonly GlobalSearchCatalogEntry[] = [
    ...featureEntries,
    ...metricEntries,
    ...regionOptionsVM
      .filter((option) => option.id !== 'guangzhou')
      .map((option, index) => ({
        id: 'district:' + option.id,
        kind: 'district' as const,
        title: option.label,
        description: '正式区县空间范围',
        aliases: [option.label] as const,
        stableOrder: 1000 + index,
        icon: 'district',
        regionId: option.id,
      })),
  ]
  ~~~

- [ ] **Step 4: Run the same tests in GREEN and inspect the diff.**

  ~~~powershell
  npm run test:unit -- --run src/config/globalSearchCatalog.test.ts
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' diff --check
  ~~~

  Confirm that only the three task files are new and that the district type has no routePath property.

- [ ] **Step 5: Future execution commit boundary.**

  After user authorization and a clean GREEN result, commit only:

  ~~~powershell
  git add src/types/globalSearch.ts src/config/globalSearchCatalog.ts src/config/globalSearchCatalog.test.ts
  git commit -m "feat(global-search): add catalog contracts"
  ~~~

  These commands are instructions for a future implementation session and are not executed while generating this plan.

### Task 2: Implement pure normalization, matching, ranking and grouping

**Files:**

- Create: src/utils/globalSearch.ts
- Create: src/utils/globalSearch.test.ts

**Interfaces:**

~~~typescript
export interface GlobalSearchMatchGroups {
  featureMetric: GlobalSearchFeatureMetricEntry[]
  district: GlobalSearchDistrictEntry[]
  grid: GlobalSearchGridResult[]
}

export function normalizeGlobalQuery(input: string): string
export function normalizeGridQuery(input: string): string
export function isCompleteGridQuery(input: string): boolean
export function searchGlobalCatalog(
  query: string,
  catalog: readonly GlobalSearchCatalogEntry[],
  gridResult?: GlobalSearchGridResult | null,
): GlobalSearchMatchGroups
~~~

- [ ] **Step 1: Write failing pure-function tests.**

  Cover NFKC, trim and whitespace collapsing; case-insensitive English; preserved Gi* and canonical Rmax; grid-only uppercase normalization that retains the underscore; empty query; exact/prefix/contains ranking; feature/metric priority over district; explicit stableOrder and id tie-break; global maximum of eight results; non-empty featureMetric, district and grid groups in their required order.

  Assert that R087_C036 is a complete grid query, R087 and malformed/partial inputs are not, and that matcher functions never call Router, Pinia, fetch, a repository or DOM API. Pass a validated grid result to verify it can be ranked before catalog entries without changing the static catalog.

- [ ] **Step 2: Run the matcher tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/utils/globalSearch.test.ts
  ~~~

  Expected RED cause: the pure matcher module and its exports are absent.

- [ ] **Step 3: Implement the smallest pure matcher.**

  Normalize ordinary text with String.prototype.normalize('NFKC'), trim and whitespace collapse. Normalize grid candidates separately, test the exact pattern R followed by three digits, underscore, C followed by three digits, and rank each alias at exact, prefix or contains level. Sort using the specified priority tuple, then slice globally to eight and split into the three groups. Do not add fuzzy, pinyin, semantic or edit-distance behavior.

  ~~~typescript
  const GRID_PATTERN = /^R\d{3}_C\d{3}$/

  export function isCompleteGridQuery(input: string) {
    return GRID_PATTERN.test(normalizeGridQuery(input))
  }
  ~~~

- [ ] **Step 4: Run GREEN and verify deterministic output.**

  ~~~powershell
  npm run test:unit -- --run src/utils/globalSearch.test.ts
  ~~~

  Run the test file twice and compare the serialized groups to prove ordering does not depend on object enumeration or a clock.

- [ ] **Step 5: Future execution commit boundary.**

  ~~~powershell
  git add src/utils/globalSearch.ts src/utils/globalSearch.test.ts
  git commit -m "feat(global-search): add deterministic matcher"
  ~~~

### Task 3: Expose the existing spatial path predicate without duplicating route state

**Files:**

- Modify: src/router/spatialRouteContext.ts
- Modify: src/router/spatialRouteContext.test.ts

**Interfaces:**

~~~typescript
export function isSpatialRoutePath(path: string): boolean
~~~

- [ ] **Step 1: Add the failing public-predicate test.**

  Import isSpatialRoutePath and assert true for /, /risk, /hotspot, /microhabitat, /ai, /scene, /scene-webclient and /report; assert false for /data, /about and a DEV probe path. Also retain existing hydration and Store synchronization assertions.

- [ ] **Step 2: Run the focused router test in RED.**

  ~~~powershell
  npm run test:unit -- --run src/router/spatialRouteContext.test.ts
  ~~~

  Expected RED cause: the existing spatialPaths Set is private and no public predicate is exported.

- [ ] **Step 3: Implement the minimal wrapper around spatialPaths.**

  Export a function that returns spatialPaths.has(path), replace internal direct checks only where doing so avoids two implementations of the same rule, and do not change query serialization, hydration, route guards or Store mutations.

  ~~~typescript
  export function isSpatialRoutePath(path: string) {
    return spatialPaths.has(path)
  }
  ~~~

- [ ] **Step 4: Run the router tests in GREEN.**

  ~~~powershell
  npm run test:unit -- --run src/router/spatialRouteContext.test.ts
  ~~~

  Confirm no URL fields or Store behavior changed.

- [ ] **Step 5: Future execution commit boundary.**

  ~~~powershell
  git add src/router/spatialRouteContext.ts src/router/spatialRouteContext.test.ts
  git commit -m "refactor(router): expose spatial path predicate"
  ~~~

### Task 4: Build the formal grid validator with quarter-context caching

**Files:**

- Create: src/composables/useGlobalSearchNavigation.ts
- Create: src/composables/useGlobalSearchNavigation.test.ts

**Interfaces:**

~~~typescript
export type GlobalGridContextLoader = (
  quarter: QuarterNumber,
) => Promise<ProcessedGridContext>

export function createGlobalGridValidator(
  loadGridContext: GlobalGridContextLoader,
): GlobalGridValidator

export function createDefaultGlobalGridValidator(): GlobalGridValidator
~~~

- [ ] **Step 1: Write failing validator tests around structured ProcessedGridContext fixtures.**

  Create a small context fixture whose manifest regions contain two district codes and whose features contain two distinct grid_id values. Assert that a valid grid returns the normalized gridId, the region ID/name resolved from district_code, and the input year/quarter; an unknown grid or unmapped district returns null.

  Assert that two grid IDs in one quarter call loadGridContext only once but are looked up independently, while a different quarter calls it once more. Include a loader whose loadForecastDataset member throws if invoked and a URL-aware loader that rejects any record-shard request; the validator must never touch either path.

  Add a rejected quarter load followed by a successful retry and assert the rejected Promise is removed from the quarter cache. Assert concurrent calls share the pending context Promise without sharing an individual grid result.

- [ ] **Step 2: Run validator tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/composables/useGlobalSearchNavigation.test.ts -t "grid validator"
  ~~~

  Expected RED cause: createGlobalGridValidator and the composable module do not yet exist.

- [ ] **Step 3: Implement quarter-level caching and structured lookup.**

  Keep a Map keyed only by QuarterNumber for ProcessedGridContext Promises. On rejection delete that quarter entry before rethrowing. For every validate call, find the feature by exact grid_id, find its district_code in context.manifest.regions, and construct the validator result from structured fields; do not inspect geometry labels or display strings.

  ~~~typescript
  const contextCache = new Map<QuarterNumber, Promise<ProcessedGridContext>>()

  function loadCachedContext(quarter: QuarterNumber) {
    const cached = contextCache.get(quarter)
    if (cached) return cached
    const pending = loadGridContext(quarter).catch((error) => {
      contextCache.delete(quarter)
      throw error
    })
    contextCache.set(quarter, pending)
    return pending
  }
  ~~~

  The default factory must construct the existing formal risk repository with processedRiskAssetManifestUrl and pass only its loadGridContext method. It must not alter processedRiskRepository or add a second asset directory.

- [ ] **Step 4: Run GREEN and inspect loading calls.**

  ~~~powershell
  npm run test:unit -- --run src/composables/useGlobalSearchNavigation.test.ts -t "grid validator"
  ~~~

  Confirm tests prove no loadForecastDataset call, no four-record-shard load, quarter cache eviction after failure, and independent lookup for each grid ID.

- [ ] **Step 5: Future execution commit boundary.**

  ~~~powershell
  git add src/composables/useGlobalSearchNavigation.ts src/composables/useGlobalSearchNavigation.test.ts
  git commit -m "feat(global-search): add grid validator"
  ~~~

### Task 5: Implement Router-first navigation and epoch-safe validation state

**Files:**

- Modify: src/composables/useGlobalSearchNavigation.ts
- Modify: src/composables/useGlobalSearchNavigation.test.ts

**Interfaces:**

~~~typescript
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

export function useGlobalSearchNavigation(
  options: GlobalSearchNavigationOptions,
): GlobalSearchNavigationController
~~~

- [ ] **Step 1: Add failing navigation and epoch tests.**

  Use a memory router or a typed Router stub and a real testing Pinia store. Assert:

  - A feature/metric whose target path is spatial calls Router with buildSpatialRoute(targetPath, spatialContextFromStore(store)) and preserves year, quarter, region and grid, even when the current path is /data or /about.
  - A feature/metric whose target path is /data or /about uses its plain path without spatial query.
  - A district on a spatial path keeps the current path with a new region and grid null.
  - A district on /data or /about goes to / with the new region and grid null.
  - A validated grid goes to /risk with its validated region/grid and current year/quarter.
  - Router is called before any Store mutation; when a real route guard is installed, the guard is the only writer.
  - A rejected Router navigation propagates a finite error while Store and URL remain unchanged.
  - Two rapid validation calls leave only the last epoch’s loading/success/error state visible; dispose suppresses late Promise writes.

- [ ] **Step 2: Run navigation tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/composables/useGlobalSearchNavigation.test.ts -t "navigation|epoch"
  ~~~

  Expected RED cause: the navigation controller is not implemented.

- [ ] **Step 3: Implement target-context construction and Router-first execution.**

  Read spatialContextFromStore at selection time. For feature/metric results, classify the result.routePath with isSpatialRoutePath and use buildSpatialRoute only for spatial targets. For district results, classify the current path, replace region and clear grid. For grid results, use the validated region and grid and route to /risk. Never call setRegionId, setSpatialContext or selectGrid from the controller.

  ~~~typescript
  const current = spatialContextFromStore(options.store)
  const target = { ...current, region: entry.regionId, grid: null }
  const location = isSpatialRoutePath(currentPath)
    ? buildSpatialRoute(currentPath, target)
    : buildSpatialRoute('/', target)
  const failure = await options.router.push(location)
  if (failure) throw failure
  ~~~

  validateGrid first rejects non-complete grid input without loading data, then increments an epoch for each normalized complete query, stores loading, awaits the injected validator with the current year/quarter, and only the current epoch may publish success/error. resetGridValidation and dispose invalidate pending epochs. A feature/metric branch uses result.routePath as the buildSpatialRoute path; the district branch uses currentPath as shown above.

  The feature/metric branch must use this target-path distinction explicitly:

  ~~~typescript
  const current = spatialContextFromStore(options.store)
  const location = isSpatialRoutePath(entry.routePath)
    ? buildSpatialRoute(entry.routePath, current)
    : entry.routePath
  const failure = await options.router.push(location)
  if (failure) throw failure
  ~~~

- [ ] **Step 4: Run GREEN and verify Store-first regressions are impossible.**

  ~~~powershell
  npm run test:unit -- --run src/composables/useGlobalSearchNavigation.test.ts
  ~~~

  Include an assertion that Store values remain unchanged immediately before a Router stub resolves, and that a route guard updates them only after navigation.

- [ ] **Step 5: Future execution commit boundary.**

  ~~~powershell
  git add src/composables/useGlobalSearchNavigation.ts src/composables/useGlobalSearchNavigation.test.ts
  git commit -m "feat(global-search): add validated navigation"
  ~~~

### Task 6: Implement GlobalSearch input, results, IME and accessibility behavior

**Files:**

- Create: src/components/layout/GlobalSearch.vue
- Create: src/components/layout/GlobalSearch.test.ts

**Interfaces:**

~~~typescript
const props = defineProps<{
  catalog: readonly GlobalSearchCatalogEntry[]
  gridState?: GlobalSearchGridValidationState
  navigationError?: string | null
}>()

const emit = defineEmits<{
  select: [result: GlobalSearchResult]
  'validate-grid': [gridId: string]
}>()
~~~

- [ ] **Step 1: Write failing component tests.**

  Mount GlobalSearch with a small catalog and controlled gridState. Assert empty query renders no listbox and does not emit validation; a non-empty query renders at most eight grouped options; a successful grid state adds exactly one validated grid result; loading/error states occupy a compact status region; and no-match state uses only a visual-hidden aria-live notification without a visible “未找到匹配的正式 POI” row or empty dropdown panel.

  Assert the input has role combobox, correct aria-expanded/aria-controls/aria-activedescendant, the list has role listbox, each option has role option and aria-selected, and option IDs are unique. Cover mouse selection, ArrowUp/ArrowDown wrapping, Enter confirmation, Escape close/focus return, Tab natural order, outside click close, clear, and retry by re-emitting validate-grid for the same complete grid query.

  Add IME tests: compositionstart marks composing, keydown with either local composing or event.isComposing ignores Enter/ArrowUp/ArrowDown and emits no selection, compositionend commits text and reschedules matching/validation, and normal keyboard behavior resumes after compositionend. Add tests that selecting clears query, closes the list and emits one selection event without touching Router, Pinia or Repository.

- [ ] **Step 2: Run component tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/components/layout/GlobalSearch.test.ts
  ~~~

  Expected RED cause: GlobalSearch.vue and its behavior do not exist.

- [ ] **Step 3: Implement state and event handling without navigation dependencies.**

  Keep query, open state, active index, composing flag and last requested complete-grid query local to the component. Call only searchGlobalCatalog for synchronous matches. Emit validate-grid for a newly recognized complete grid query; consume gridState as props; use the same selection function for click and keyboard paths.

  ~~~typescript
  function onKeydown(event: KeyboardEvent) {
    if (isComposing.value || event.isComposing) {
      if (['Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    }
    if (event.key === 'ArrowDown') moveActive(1)
    else if (event.key === 'ArrowUp') moveActive(-1)
    else if (event.key === 'Enter') selectActive()
    else if (event.key === 'Escape') closeAndRestoreFocus()
  }
  ~~~

  Register compositionstart/compositionend and a document pointer listener that closes only when the target is outside the GlobalSearch root. Clear query and active state before emitting select, then restore focus after the parent finishes navigation handling.

- [ ] **Step 4: Implement the semantic template and compact status branches.**

  Use one input and one listbox rooted in the component. Render the listbox only when there is at least one visible result whose validation query matches the current normalized query. Render loading, grid error/retry, navigation-error and no-match announcements as compact status content; no permanent help sentence and no visible empty result row. Keep mobile trigger and expanded input in the same root so there is never a second floating search surface.

- [ ] **Step 5: Run GREEN and inspect event warnings.**

  ~~~powershell
  npm run test:unit -- --run src/components/layout/GlobalSearch.test.ts
  ~~~

  Fail the task if Vue reports an unhandled Promise, duplicate ID, focus trap, or event emitted during IME composition.

- [ ] **Step 6: Future execution commit boundary.**

  ~~~powershell
  git add src/components/layout/GlobalSearch.vue src/components/layout/GlobalSearch.test.ts
  git commit -m "feat(global-search): add accessible search component"
  ~~~

### Task 7: Add responsive GlobalSearch presentation and result-layer containment

**Files:**

- Modify: src/components/layout/GlobalSearch.vue
- Modify: src/components/layout/GlobalSearch.test.ts

**Interfaces:**

- Consumes the GlobalSearch props, events, result groups and ARIA structure from Task 6.
- Produces a root-relative result layer with a desktop width/scroll contract and a mobile expansion contract; it does not change matching, validation or navigation semantics.

- [ ] **Step 1: Add failing presentation-contract tests.**

  Assert the component exposes stable data attributes/classes for its root, input column, mobile trigger and result layer. Assert the result layer is positioned relative to the component root, has a desktop width in the 420–480px range with an internal max-height/scroll contract, and has a stacking level above ordinary content. Assert the mobile trigger can expand the same input without creating another listbox.

  Assert CSS text includes min-width: 0 for shrinkable content, a flex-capable input width, no fixed page coordinates, and a narrow-screen rule that allows the result layer to escape the input’s own box without being clipped by the header. These tests are contract checks; they must not assert a real wall-clock layout measurement in jsdom.

- [ ] **Step 2: Run the presentation tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/components/layout/GlobalSearch.test.ts -t "responsive|result layer"
  ~~~

- [ ] **Step 3: Implement the smallest responsive CSS.**

  Set the root to position: relative and min-width: 0; let the input wrapper flex within AppHeader; size the desktop result layer from the component root with a compact max-height and overflow-y: auto; use the existing header z-index without covering notification/user controls. At the mobile breakpoint show the trigger, expand the input in the header’s available width, keep the result layer in the same stacking context, and preserve natural keyboard tab order.

  ~~~css
  .global-search {
    position: relative;
    min-width: 0;
  }

  .global-search__results {
    position: absolute;
    inset: calc(100% + 8px) 0 auto auto;
    width: clamp(420px, 32vw, 480px);
    max-height: 420px;
    overflow-y: auto;
    z-index: 40;
  }

  @media (max-width: 767px) {
    .global-search__results {
      inset-inline: 0 auto;
      width: min(calc(100vw - 32px), 420px);
    }
  }
  ~~~

- [ ] **Step 4: Run GREEN.**

  ~~~powershell
  npm run test:unit -- --run src/components/layout/GlobalSearch.test.ts
  ~~~

  Do not modify AppLayout or introduce a page-level fixed/teleported search layer unless a browser check proves clipping and the change is separately reviewed.

- [ ] **Step 5: Future execution commit boundary.**

  ~~~powershell
  git add src/components/layout/GlobalSearch.vue src/components/layout/GlobalSearch.test.ts
  git commit -m "style(global-search): make result layer responsive"
  ~~~

### Task 8: Wire GlobalSearch into AppHeader and handle all Promise outcomes

**Files:**

- Modify: src/components/layout/AppHeader.vue
- Create: src/components/layout/AppHeader.test.ts

**Interfaces:**

~~~typescript
const navigation = useGlobalSearchNavigation({
  router: useRouter(),
  store: useSpatialContextStore(),
  gridValidator: createDefaultGlobalGridValidator(),
  isSpatialPath: isSpatialRoutePath,
})
const navigationError = ref<string | null>(null)

function handleGridValidation(gridId: string) {
  navigationError.value = null
  void navigation.validateGrid(gridId).catch(() => undefined)
}

function handleSearchSelection(result: GlobalSearchResult) {
  navigationError.value = null
  void navigation.navigate(result).catch(() => {
    navigationError.value = '导航失败，请稍后重试'
  })
}
~~~

- [ ] **Step 1: Write failing AppHeader integration tests.**

  Stub Router, Pinia and the validator/controller boundary, mount AppHeader and assert the header-actions order is GlobalSearch, notification, user. Assert the old inert pill is gone, the search input is reachable on desktop, the mobile trigger expands the same component, and selection calls navigation exactly once.

  Assert a grid validation Promise rejection is caught by the wrapper, a Router rejection is caught without an unhandled-rejection warning, and AppHeader disposal invalidates late validation state. Assert GlobalSearch itself has no direct Router/Pinia/Repository import.

- [ ] **Step 2: Run AppHeader tests in RED.**

  ~~~powershell
  npm run test:unit -- --run src/components/layout/AppHeader.test.ts
  ~~~

  Expected RED cause: AppHeader still renders the inert global-search pill and has no controller wiring or test file.

- [ ] **Step 3: Implement AppHeader wiring and CSS integration.**

  Replace the inert pill with GlobalSearch, pass the readonly catalog, controller gridValidationState and navigationError, handle validate-grid and select with explicit void/catch wrappers, and dispose the controller on unmount. Keep notification and user controls unchanged. Remove mobile CSS that hides the old search pill; allow the GlobalSearch root to shrink while preserving the existing header grid and user controls. Clear the compact navigation error when a new validation or selection starts.

  Do not change AppLayout, Router routes, Store methods, Risk components, POI components or MapGIS files. If a browser test proves header overflow clipping, first prefer an AppHeader overflow/stacking correction and only then propose a minimally scoped shared layout change with all caller tests.

- [ ] **Step 4: Run GREEN and the existing layout callers.**

  ~~~powershell
  npm run test:unit -- --run src/components/layout/AppHeader.test.ts src/components/layout/GlobalSearch.test.ts
  npm run test:unit -- --run src/views/HomeView.test.ts src/router/spatialRouteContext.test.ts
  ~~~

  Confirm no unhandled Promise is logged and no existing AppLayout caller contract changes.

- [ ] **Step 5: Future execution commit boundary.**

  ~~~powershell
  git add src/components/layout/AppHeader.vue src/components/layout/AppHeader.test.ts
  git commit -m "feat(global-search): add header search"
  ~~~

### Task 9: Exercise end-to-end route, Store, Risk and homepage boundaries

**Files:**

- Modify only when an assertion needs an existing regression test: src/router/spatialRouteContext.test.ts, src/views/HomeView.test.ts
- Otherwise no additional production files.

**Interfaces:**

- Consumes the GlobalSearchNavigationController, the real spatial route guard and testing Pinia from Tasks 3–5, plus the existing Risk and Dashboard POI regression fixtures.
- Produces route/Store/POI boundary evidence without adding a new route, Store mutation or business data source.

- [ ] **Step 1: Add failing integration assertions before changing any production boundary.**

  With the real memory router, installSpatialRouteSync and a testing Pinia, cover:

  - selecting a feature from /risk preserves the current year, quarter, region and grid query;
  - selecting a district from /data navigates to / with the target region and null grid, then the guard writes the Store;
  - selecting a valid grid navigates to /risk with validated region/grid and current period, and Risk deep-link hydration/highlight receives it;
  - invalid or failed grid validation leaves URL and Store unchanged;
  - route navigation failure closes the search without a permanent loading state;
  - changing a complete grid query rapidly leaves the last query as the only visible result;
  - homepage DashboardPoiSearch still owns its 20-result POI behavior and selectedPoi state independently;
  - the catalog excludes /scene-webclient and DEV probes while /scene remains the only three-dimensional result.

- [ ] **Step 2: Run the focused regression suite in RED if a new contract is missing.**

  ~~~powershell
  npm run test:unit -- --run src/router/spatialRouteContext.test.ts src/views/HomeView.test.ts src/components/layout/AppHeader.test.ts src/components/layout/GlobalSearch.test.ts
  ~~~

  Classify any failure before editing: a missing global-search contract may be fixed only in the planned files; an existing Risk/POI failure is a protected regression and stops this task for review.

- [ ] **Step 3: Make only the minimum test-harness adjustment needed for GREEN.**

  Do not add alternate URL serialization, Store writes, POI imports or route records. If a real-router test requires a public test hook, use the already planned isSpatialRoutePath export or a test-only injected validator rather than changing production semantics.

- [ ] **Step 4: Run the complete targeted matrix.**

  ~~~powershell
  npm run test:unit -- --run src/config/globalSearchCatalog.test.ts src/utils/globalSearch.test.ts src/composables/useGlobalSearchNavigation.test.ts src/components/layout/GlobalSearch.test.ts src/components/layout/AppHeader.test.ts src/router/spatialRouteContext.test.ts src/stores/spatialContext.test.ts src/views/HomeView.test.ts src/components/dashboard/DashboardPoiSearch.test.ts src/utils/dashboardPoiSearch.test.ts
  ~~~

  Record each file’s pass/fail result without altering timeouts or suppressing errors.

- [ ] **Step 5: Future execution commit boundary when regression assertions were added.**

  If Step 1 required changes, commit only the explicitly allowed regression-test files; otherwise leave this task uncommitted:

  ~~~powershell
  git add src/router/spatialRouteContext.test.ts src/views/HomeView.test.ts
  git commit -m "test(global-search): cover route and homepage boundaries"
  ~~~

### Task 10: Perform browser accessibility, boundary and performance acceptance

**Files:**

- No production file changes; save browser evidence outside the repository or in an explicitly excluded temporary directory.

**Interfaces:**

- Consumes the rendered AppHeader/GlobalSearch and the navigation contracts already covered by unit tests.
- Produces browser screenshots, accessibility observations, boundary-scan output and fixed-protocol performance notes only; it does not alter application files.

- [ ] **Step 1: Verify desktop and narrow-screen layout in ordinary Chrome and Edge.**

  Start the existing Frontend development entrypoint only in the authorized implementation session. Check that the header displays GlobalSearch → notification → user, the input is not clipped, the dropdown is anchored to the search component, and the result layer never covers the notification/user controls. At a narrow viewport, verify the icon-to-input expansion, title/user/menu visibility, natural tab order, Escape focus return, and no clipping by Header, AppLayout or page content.

- [ ] **Step 2: Verify keyboard and IME behavior manually.**

  Exercise ArrowUp/ArrowDown wrapping, Enter, Escape, Tab, outside click, clear, retry and Chinese composition in both browsers. Confirm no selection or active-index movement occurs while composing and that the committed text is matched exactly once after compositionend.

- [ ] **Step 3: Verify route and data boundaries in the browser.**

  Select a feature, metric, district and valid grid from different starting paths. Confirm spatial query continuity, Router-first Store hydration, Risk deep-link behavior, invalid-grid non-navigation, last-epoch-wins behavior, unchanged homepage POI search and absence of /scene-webclient/DEV probe results. Search terms must not appear in URL, Pinia, SessionStorage or LocalStorage.

- [ ] **Step 4: Execute the fixed performance protocol.**

  Record browser version, viewport, catalog size and a fixed set of Chinese, English, district and exact-grid queries. Run each scenario at least three times, record median input-to-render and navigation observations, result count, scroll smoothness, console long tasks and memory/instance observations. Treat “no obvious jank and no layout jump” as the qualitative product gate; do not convert a measurement into a Vitest wall-clock assertion.

- [ ] **Step 5: Run the production-path boundary scan.**

  Scan only the GlobalSearch, catalog, matcher, navigation and AppHeader production files for imports or calls to DashboardPoiSearch, POI catalog, MapGIS/Mapbox, innerView, DeepSeek, backend search endpoints, duplicate spatial path literals, storage APIs, innerHTML and unhandled Promise expressions. Any hit is a boundary failure requiring code review, not a test suppression.

Task 10 is evidence-only and has no commit.

### Task 11: Run full verification and prepare (but do not perform) delivery boundaries

**Files:**

- No additional production files.

**Interfaces:**

- Consumes all task outputs and the protected Git baseline.
- Produces a verification record and an explicit future commit boundary; it does not stage or commit files during this planning session.

- [ ] **Step 1: Run all automated verification commands in order.**

  ~~~powershell
  npm run test:unit -- --run src/config/globalSearchCatalog.test.ts src/utils/globalSearch.test.ts src/composables/useGlobalSearchNavigation.test.ts src/components/layout/GlobalSearch.test.ts src/components/layout/AppHeader.test.ts src/router/spatialRouteContext.test.ts src/stores/spatialContext.test.ts src/views/HomeView.test.ts src/components/dashboard/DashboardPoiSearch.test.ts src/utils/dashboardPoiSearch.test.ts
  npm run test:unit -- --run
  npm run type-check
  npm run build-only
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' diff --check
  ~~~

  A failure is first classified as a new global-search regression, a protected existing dirty-worktree regression, or an environment failure. Do not edit timeout configuration, dependencies or unrelated files to force a pass.

- [ ] **Step 2: Verify the final file and API surface.**

  Check that the only new production/test files are src/types/globalSearch.ts, src/config/globalSearchCatalog.ts and its test, src/utils/globalSearch.ts and its test, src/composables/useGlobalSearchNavigation.ts and its test, src/components/layout/GlobalSearch.vue and its test, and src/components/layout/AppHeader.test.ts; AppHeader.vue and spatialRouteContext.ts are the only planned production modifications. Confirm GlobalGridValidator uses loadGridContext, caches by quarter, never calls loadForecastDataset, and that navigation writes no Store before Router resolution.

- [ ] **Step 3: Perform the read-only dirty-worktree audit.**

  ~~~powershell
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' status --short --branch
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' diff --name-only
  git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' diff --cached --name-status
  ~~~

  Classify every range-outside path as pre-existing and leave it untouched. The staged list must remain empty for the no-commit handoff requested for this planning session.

- [ ] **Step 4: Keep future commit boundaries explicit.**

  If implementation is subsequently authorized, use the three implementation boundaries already listed:

  1. Types, catalog and pure matcher.
  2. Spatial predicate, grid validator and navigation controller.
  3. GlobalSearch component, AppHeader wiring and their tests.

  Design and plan documents are not repeated in the third implementation boundary. Documentation changes require an independent explicit authorization and boundary. No commit, push, merge, rebase, stash, reset, restore, clean or Root operation is part of this plan-generation turn.

Task 11 is a verification/handoff task and has no commit of its own.

## Final self-review checklist

- [ ] Every design requirement has a corresponding task or acceptance assertion: scope, catalog, discriminated types, pure matching, quarter-safe grid validation, Router-first navigation, IME, ARIA, responsive layout, no persistence, no backend, no POI reuse and regression boundaries.
- [ ] All async paths have explicit Promise ownership: validator/cache rejection eviction, validation epoch suppression, navigation rejection handling, and controller disposal.
- [ ] No component reaches across the stated boundaries; only AppHeader connects GlobalSearch to the navigation controller.
- [ ] No task introduces a second spatial path set, calls loadForecastDataset for validation, or modifies Risk/POI/MapGIS behavior.
- [ ] No test uses a real wall-clock threshold, creates an unresolved import intentionally, or relies on a hidden timeout change.
- [ ] Completion-marker scan, trailing-whitespace scan and git diff --check are clean after the authorized implementation session; this plan itself contains no unfinished implementation marker.
