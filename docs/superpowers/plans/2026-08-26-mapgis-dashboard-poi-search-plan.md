# 首页 MapGIS WebClient 底图与正式 POI 搜索 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将首页自绘 Canvas 地图替换为单一 MapGIS WebClient v17.8.1 地图 Runtime，并用本地正式 POI Catalog 提供可访问搜索、网格定位、选中高亮和硬门禁截图。

**Architecture:** 首页使用独立的 `MapGisDashboardRuntime` 与 Dashboard Layer Adapter，只管理标准 WMTS、当前风险 `GeoJSONLayer`、selected grid `GraphicsLayer` 和 selected POI `GraphicsLayer`。POI 数据走 `ProcessedSceneRepository → Dashboard POI Mapper → DataAdapter → HomeView`，搜索索引是同步纯函数；共享 Risk Runtime、Risk Layer Adapter 和现有 `innerView` 声明默认保持不变。

**Tech Stack:** Vue 3 Composition API、TypeScript、Vite、Pinia、Vitest/jsdom、`@mapgis/webclient-common@17.8.1`、`@mapgis/webclient-mapboxgl-plugin@17.8.1`、Chrome/Edge 本地浏览器验收。

**Spec:** `docs/superpowers/specs/2026-08-26-mapgis-dashboard-poi-search-design.md`

## Global Constraints

- Frontend 仓库固定为 `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend`，分支 `feature/m8-2-m8-3-integration`，已知 HEAD `e7a1b3e288076edc8ef839235d8bd96a74c56763`；开始和结束均只读核对，不操作 Root 仓库。
- 既有 tracked dirty、`mapgis-cesium-probe.html`、`src/probes/` 必须保留，不清理、回退、覆盖或纳入本功能边界。
- Task 0 必须先通过；任一关键公开 API 探针失败时停止 Task 1 之后的任务，并报告对应阻断状态。
- 首页正式路径只使用 Task 0 证明过的公开 MapGIS API；禁止 `any`、`innerView`、直接 Mapbox、Cesium、shader、expression、读取底层 canvas、重建 MapView 和主动派发全局 `window.resize`。
- 首页布局提供稳定地图容器尺寸；`ResizeObserver` 只检测尺寸，`ViewEventType.resize` 只作为通知监听。公开 resize 能力不通过时使用 `BLOCKED_BY_PUBLIC_RESIZE_API` 停止实现。
- 正常联网且 WMTS 已加载时截图必须包含 WMTS、风险网格、selected grid 和 selected POI；WMTS 加载失败时只有在 UI 明确提示“底图不可用，本次仅导出业务图层”后才允许导出纯业务 Layer Blob，不声称 PNG 内自动写入文字；WMTS 跨域导致完整截图失败时不得声称截图通过。
- 首页默认只新增/修改首页专用 Runtime、Layer Adapter、POI 数据链、Home/Store/组件和必要配置；共享 Runtime、Risk Layer Adapter、ambient declarations 只有在证明无法隔离时才可最小修改，并强制执行 Task 11 共享回归。
- 正式数据契约固定为 11,820 条 POI、`school=7,983`、`hospital=1,807`、`market=2,030`、11 个区县计数、唯一 `poi_id`、有限 WGS84 坐标和有效 `grid_id`；当前 ViewModel/Repository 契约缺少派生计数元数据，但正式 POI 原始数据没有缺口。
- 任意时刻只有一个活跃 Map、MapView、Runtime 和地图 canvas；正常组件生命周期各创建一次，用户主动重试必须先完整销毁旧实例后按序创建第二实例，旧实例不得残留 canvas、监听或 WebGL context。risk Layer 最多 7,866 个当前区域 Feature，selected grid 和 selected POI 各最多一个 Feature，不创建常驻全量 POI Layer。
- 模式固定为 `risk-level | rmax | hotspot`；模式切换只替换同一 risk Layer 的 Renderer 并刷新，不重建 Runtime 或 Layer，不重新计算风险或 Gi*。
- 每个实现任务先写失败测试并运行 RED，再写最小实现运行 GREEN；Task 10 是调用图确认后的机械清理，不人为制造编译错误；本轮计划生成不运行正式实现、不启动服务、不执行 Git 写操作。
- 计划不授权 `git add`、commit、push、merge、rebase、stash、restore、reset、clean 或 Root 操作；Task 13 只记录建议提交边界，不执行提交。
- `src/map/mapGisWebClientRiskLayerAdapter.ts` 只有在能证明复用不会引入首页不需要的热点、区县或全量 POI 生命周期时才可考虑修改；证明不成立时必须继续使用首页专用 Dashboard Layer Adapter。
- 删除 `innerView` 类型声明以及清理旧 Risk 私有调用属于单独技术债切片，不纳入本功能实施计划。

---

### Task 0: MapGIS v17.8.1 公开 API disposable probe 硬门禁

**Files:**
- Create temporarily, never commit: tmp/mapgis-dashboard-public-api-probe/logs/chrome.json
- Create temporarily, never commit: tmp/mapgis-dashboard-public-api-probe/logs/edge.json
- Create temporarily, never commit: tmp/mapgis-dashboard-public-api-probe/screenshots/chrome-normal.png
- Create temporarily, never commit: tmp/mapgis-dashboard-public-api-probe/screenshots/edge-normal.png
- Create temporarily, never commit: `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend\tmp\mapgis-dashboard-public-api-probe\index.html`
- Create temporarily, never commit: `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend\tmp\mapgis-dashboard-public-api-probe\main.ts`
- Create temporarily, never commit: `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend\tmp\mapgis-dashboard-public-api-probe\probe.css`
- Create temporarily, never commit: `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend\tmp\mapgis-dashboard-public-api-probe\evidence.json`
- Do not modify or remove: `mapgis-cesium-probe.html`, `src/probes/`

**Interfaces:**
- Consumes: real installed `@mapgis/webclient-common@17.8.1`, `@mapgis/webclient-mapboxgl-plugin@17.8.1`, `src/config/mapGisWebClient.ts` WMTS configuration, and a 3-feature disposable GeoJSON fixture containing risk, selected grid, and selected POI.
- Produces: a local-only probe URL and an evidence object with one explicit status for each of the nine required checks.

```typescript
type ProbeStatus = 'pass' | 'blocked'

interface DashboardPublicApiProbeEvidence {
  sdkVersion: '17.8.1'
  host: '127.0.0.1'
  checks: {
    screenshotSignature: { status: ProbeStatus; invocation: string; resultKeys: string[]; reason?: string }
    screenshotContent: { status: ProbeStatus; includes: string[]; reason?: string }
    wmtsScreenshotCors: { status: ProbeStatus; tainted: boolean; reason?: string }
    extentNavigation: { status: ProbeStatus; method: 'flyTo' | 'goTo'; target: 'Extent'; reason?: string }
    rendererRefresh: {
      status: ProbeStatus
      sameLayer: boolean
      modes: string[]
      sourceUpdate: {
        sourceMode: 'inline' | 'object-url'
        collectionAFeatureCount: number
        collectionBFeatureCount: number
        propertiesUpdated: boolean
        sameLayer: boolean
        settled: 'fulfilled' | 'rejected'
      }
      reason?: string
    }
    wmtsLoad: { status: ProbeStatus; returnedPromise: boolean; settled: 'fulfilled' | 'rejected'; reason?: string }
    publicResize: { status: ProbeStatus; canvasCount: number; dimensions: string[]; reason?: string }
    resizeEventSemantics: { status: ProbeStatus; notificationOnly: boolean; reason?: string }
    lifecycle: {
      status: ProbeStatus
      normalCreateCount: number
      retryCreateCount: number
      maxActiveRuntimeCount: number
      maxActiveMapCount: number
      maxActiveMapViewCount: number
      maxActiveCanvasCount: number
      reason?: string
    }
  }
}
```

- [ ] **Step 1: Record the protected baseline before creating disposable files.**

Run:

```powershell
git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' status --short --branch
git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' rev-parse HEAD
git -c safe.directory='D:/yu/Desktop/MosquitoAI/mosquito-ai-frontend' -C 'D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend' diff --cached --name-status
```

Expected: branch and HEAD match the baseline above, the existing dirty/untracked list is unchanged, and the staged list is empty. A mismatch stops this task before the probe is created.

- [ ] **Step 2: Create the disposable probe without touching Vite configuration or tracked source.**

Use a temporary `index.html` with `<div id="probe-root"></div>` and `main.ts` that imports the actual MapGIS classes, constructs exactly one `Map`, one `MapView`, one risk `GeoJSONLayer`, one selected-grid `GraphicsLayer`, one selected-POI `GraphicsLayer`, and a standard WMTS layer for the normal no-retry path. The renderer check must update the same risk Layer from collection A to collection B, then wait for the proven `load()`/`refresh()` completion and verify feature counts and properties changed without replacing the Layer. The page must expose deterministic selectors `[data-probe-check="screenshot-signature"]`, `[data-probe-check="screenshot-content"]`, `[data-probe-check="wmts-cors"]`, `[data-probe-check="extent-navigation"]`, `[data-probe-check="renderer-refresh"]`, `[data-probe-check="wmts-load"]`, `[data-probe-check="public-resize"]`, `[data-probe-check="resize-event"]`, and `[data-probe-check="lifecycle"]`.

The temporary page must serve only on the loopback address. Its Vite invocation is:

```powershell
npm run dev -- --host 127.0.0.1 --port 5202
```

If port 5202 is occupied, choose the first free port at or above 5202 and record it in `evidence.json`; never bind `0.0.0.0` or a LAN address.

- [ ] **Step 3: Run the automatic browser probe against the real MapGIS page.**

Open `http://127.0.0.1:<port>/tmp/mapgis-dashboard-public-api-probe/index.html` in Chrome and Edge automation. The automation must click each check control, wait for its settled status, and assert that the nine selectors expose `pass`; it must also count `document.querySelectorAll('canvas')` and record the `Map`, `MapView`, and layer IDs visible in the page diagnostics.

Expected: a failure is reported as `blocked` with a concrete reason. No failure may be converted to pass by changing the declaration, casting to `any`, reading a canvas, dispatching an internal event, calling `innerView`, calling Mapbox `resize()`, or reconstructing MapView. For the normal no-retry path, the lifecycle selector must report normalCreateCount=1 and maxActiveRuntimeCount=maxActiveMapCount=maxActiveMapViewCount=maxActiveCanvasCount=1. A controlled retry may record retryCreateCount=1 only after destroy completes; total instances are sequential, and active counts remain one with no old canvas/listener/context.

- [ ] **Step 4: Complete the required manual visual confirmation.**

For each browser, inspect the exported screenshot at native pixels and verify visible WMTS tiles, risk polygons, the selected-grid outline/fill, and the selected POI marker. Resize through 1920×1080, 1366×768, and one responsive breakpoint; verify the sole map canvas follows the container without stretch or crop. If a screenshot contains only business layers, mark `screenshotContent` blocked even if a `dataUrl` was returned.

- [ ] **Step 5: Write evidence and enforce the hard stop.**

Write all nine statuses, exact invocation strings, observed result keys, screenshot content findings, CORS/taint finding, navigation method, Renderer identity, sourceMode and collection A/B update result, WMTS Promise settlement, resize dimensions, and normal/retry instance counts to the temporary `evidence.json`. Any blocked check stops the plan at Task 0; resize failure must use `BLOCKED_BY_PUBLIC_RESIZE_API`, while screenshot/CORS/navigation/Renderer/WMTS failures use a specific `BLOCKED_BY_*` reason.

- [ ] **Step 6: Stop the local service and remove only the disposable directory.**

Terminate the process bound to the chosen loopback port, remove `tmp/mapgis-dashboard-public-api-probe/`, and verify that `mapgis-cesium-probe.html` and every file under `src/probes/` still exists. Do not remove or edit any existing probe asset. If any browser automation tool fails twice, keep the local service running and report `NEEDS_MANUAL_QA` with the URL and checklist instead of claiming Task 0 passed.

**GREEN gate:** all nine evidence statuses are `pass`, the screenshot contains all four required visual classes, the CORS check is clean, and the normal no-retry lifecycle has exactly one active Runtime/Map/MapView/canvas. A user retry is validated as a second ordered sequence only after complete destroy, never as simultaneous instances. Only then start Task 1.

Task 0 is disposable probe work only; it creates no formal implementation commit.

### Task 1: Processed Scene POI Catalog repository contract

**Files:**
- Modify: `src/types/processedScene.ts`
- Modify: `src/repositories/processedSceneRepository.ts`
- Test: `src/repositories/processedSceneRepository.test.ts`

**Interfaces:**
- Consumes: existing `ProcessedSceneManifest`, `ProcessedScenePoiRecord`, `ProcessedSceneJsonLoader`, `loadCached`, and the manifest fields `poiFile`, `poiCount`, `poiTypeCounts`, and `regions`.
- Produces: `ProcessedScenePoiCatalog` and `repository.loadPoiCatalog(): Promise<ProcessedScenePoiCatalog>` for Task 2.

```typescript
export interface ProcessedSceneManifest {
  // existing fields remain unchanged
  poiTypeCounts: Record<'school' | 'hospital' | 'market', number>
}

export interface ProcessedScenePoiCatalog {
  manifest: ProcessedSceneManifest
  pois: ProcessedScenePoiRecord[]
}

interface ProcessedSceneRepository {
  loadManifest(): Promise<ProcessedSceneManifest>
  loadDataset(year: number, quarter: QuarterNumber): Promise<ProcessedSceneDataset>
  loadPoiCatalog(): Promise<ProcessedScenePoiCatalog>
}
```

- [ ] **Step 1: Add failing repository tests for the manifest+POI-only request.**

Extend the existing small fixture with `poiTypeCounts: { school: 1, hospital: 0, market: 0 }`, then add:

```typescript
it('loadPoiCatalog只请求manifest和poi并缓存成功Promise', async () => {
  const loader = vi.fn(async (url: string) => {
    if (url.endsWith('manifest.json')) return manifest
    if (url.endsWith('poi.json')) return poi
    throw new Error(`unexpected asset ${url}`)
  })
  const repository = createProcessedSceneRepository('/processed-data/scene/manifest.json', loader)

  const first = await repository.loadPoiCatalog()
  const second = await repository.loadPoiCatalog()

  expect(first.pois).toHaveLength(1)
  expect(second).toBe(first)
  expect(loader.mock.calls.map(([url]) => String(url))).toEqual([
    '/processed-data/scene/manifest.json',
    '/processed-data/scene/poi.json',
  ])
})
```

Add a second test where the first `poi.json` load rejects and the next call resolves; assert the URL is requested twice and the failure does not poison the cache. Add a formal-asset contract test that reads `public/processed-data/scene/manifest.json` and `poi.json` through the same loader shape and asserts `11_820`, `7_983`, `1_807`, `2_030`, eleven district codes, unique IDs, finite coordinates, and non-empty `grid_id` values.

- [ ] **Step 2: Run the repository tests in RED.**

Run:

```powershell
npm run test:unit -- src/repositories/processedSceneRepository.test.ts -t "loadPoiCatalog"
```

Expected: FAIL because `loadPoiCatalog` and the catalog contract do not exist yet; the existing `loadDataset` tests must remain green.

- [ ] **Step 3: Implement the smallest repository contract.**

Add `poiTypeCounts` to `ProcessedSceneManifest`, define `ProcessedScenePoiCatalog`, and add `loadPoiCatalog` beside `loadDataset`. It must call `loadManifest()`, resolve only `manifest.poiFile`, decode with the existing compact-table decoder, validate `poiCount`, `poiTypeCounts`, unique `poi_id`, allowed `poi_type`, finite longitude/latitude, non-empty `district_code`, and non-empty `grid_id`, and return `{ manifest, pois }`. It must not read `periodFiles`, geometry, or district boundaries. Reuse the existing URL Promise cache so successes share the same Promise and rejected URLs are evicted for explicit retry.

- [ ] **Step 4: Run the repository tests in GREEN and type-check.**

Run:

```powershell
npm run test:unit -- src/repositories/processedSceneRepository.test.ts -t "loadPoiCatalog"
npm run type-check
```

Expected: all new repository tests PASS, the existing repository tests PASS, and `vue-tsc --build` exits 0.

### Task 2: Dashboard POI ViewModel, mapper, and DataAdapter contract

**Files:**
- Create: `src/adapters/processedDashboardPoiMapper.ts`
- Test: `src/adapters/processedDashboardPoiMapper.test.ts`
- Modify: `src/types/viewModels/dashboard.ts`
- Modify: `src/adapters/dataAdapter.ts`
- Modify: `src/adapters/processedAdapter.ts`
- Modify: `src/adapters/apiAdapter.ts`
- Modify: `src/adapters/mockAdapter.ts`
- Test: `src/adapters/apiAdapter.test.ts`
- Test: `src/adapters/mockAdapter.test.ts`

**Interfaces:**
- Consumes: `ProcessedScenePoiCatalog` from Task 1 and the existing `AdapterResult` helpers.
- Produces: `DashboardPoiTypeVM`, `DashboardPoiVM`, `DashboardPoiCatalogVM`, `createProcessedDashboardPoiCatalog()`, and `DataAdapter.loadDashboardPoiCatalog(): Promise<AdapterResult<DashboardPoiCatalogVM>>`.

```typescript
export type DashboardPoiTypeVM = 'school' | 'hospital' | 'market'

export interface DashboardPoiVM {
  poiId: string
  name: string | null
  poiType: DashboardPoiTypeVM
  longitude: number
  latitude: number
  districtId: RegionId
  districtName: string
  gridId: string
}

export interface DashboardPoiCatalogVM {
  totalCount: number
  typeCounts: Record<DashboardPoiTypeVM, number>
  districtTypeCounts: Record<RegionId, Record<DashboardPoiTypeVM, number>>
  pois: DashboardPoiVM[]
}

export function createProcessedDashboardPoiCatalog(
  catalog: ProcessedScenePoiCatalog,
): DashboardPoiCatalogVM

export interface DataAdapter {
  // existing methods remain unchanged
  loadDashboardPoiCatalog(): Promise<AdapterResult<DashboardPoiCatalogVM>>
}
```

- [ ] **Step 1: Write mapper and adapter RED tests.**

Use a three-row catalog fixture containing one school, one hospital, one market, a null name, two district IDs, and finite coordinates. Assert field preservation, manifest-region mapping to `districtId`/`districtName`, exact type/district counters, and an error for an unknown district code or duplicate ID. In adapter tests assert:

```typescript
expect(await createApiAdapter({ loadDashboardPoiCatalog: vi.fn(async () => createReadyResult(catalog, 'api')) }).loadDashboardPoiCatalog()).toMatchObject({ status: 'ready', data: catalog })
expect(await createApiAdapter().loadDashboardPoiCatalog()).toMatchObject({ status: 'offline', data: null })
expect(await mockAdapter.loadDashboardPoiCatalog()).toMatchObject({ status: 'empty', data: null, source: 'mock' })
```

- [ ] **Step 2: Run the adapter RED commands.**

Run:

```powershell
npm run test:unit -- src/adapters/processedDashboardPoiMapper.test.ts src/adapters/apiAdapter.test.ts src/adapters/mockAdapter.test.ts
```

Expected: FAIL on the missing mapper, DataAdapter method, and adapter implementations; unrelated adapter tests remain green.

- [ ] **Step 3: Implement the mapper and three adapter paths.**

Map the repository record fields without spatial recalculation. Resolve `districtName` from `catalog.manifest.regions` and preserve `name: null`. `processedAdapter` must call the shared `sceneRepository.loadPoiCatalog()` and return `createReadyResult`; `apiAdapter` must accept an injected zero-argument loader and return explicit offline when absent; `mockAdapter` must return explicit empty and never fabricate formal POI. Do not add POI loading to `loadDashboard()`.

- [ ] **Step 4: Run GREEN tests and type-check.**

Run:

```powershell
npm run test:unit -- src/adapters/processedDashboardPoiMapper.test.ts src/adapters/apiAdapter.test.ts src/adapters/mockAdapter.test.ts
npm run type-check
```

Expected: all mapper/adapter tests PASS and the existing `DataAdapter` implementers compile without changes outside the listed files.

### Task 3: Synchronous POI search index and ranking

**Files:**
- Create: `src/utils/dashboardPoiSearch.ts`
- Test: `src/utils/dashboardPoiSearch.test.ts`

**Interfaces:**
- Consumes: `DashboardPoiCatalogVM`, `DashboardPoiVM`, `DashboardPoiTypeVM`, and `RegionId`.
- Produces: one normalized index and a synchronous ranked search function; the 120 ms debounce belongs to Task 4, not this module.

```typescript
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

export function normalizeDashboardPoiQuery(value: string): string
export function dashboardPoiDisplayName(poi: DashboardPoiVM): string
export function createDashboardPoiSearchIndex(catalog: DashboardPoiCatalogVM): DashboardPoiSearchIndex
export function searchDashboardPoi(
  index: DashboardPoiSearchIndex,
  query: string,
  regionId: RegionId,
  limit?: number,
): DashboardPoiVM[]
```

- [ ] **Step 1: Write RED tests for normalization, fallback, filtering, and ranking.**

The tests must assert NFKC conversion, lowercasing, trimming, collapsing consecutive whitespace, three type labels, null-name fallback, Guangzhou/all filtering, each of exact-name/prefix/contains/district-or-type ranking, combined district+type text, stable source order for ties, and a hard maximum of 20 results.

```typescript
expect(normalizeDashboardPoiQuery('  ＡＢＣ\u3000学校  ')).toBe('abc 学校')
expect(dashboardPoiDisplayName({ ...poi, name: null, poiType: 'hospital' })).toBe('未命名医院')
expect(searchDashboardPoi(index, '天河 医院', 'guangzhou')).toEqual([hospitalInTianhe])
expect(searchDashboardPoi(index, poi.name!, 'district-440104')[0]).toEqual(poi)
expect(searchDashboardPoi(index, '学校', 'guangzhou')).toHaveLength(20)
```

- [ ] **Step 2: Run the pure-function RED command.**

Run:

```powershell
npm run test:unit -- src/utils/dashboardPoiSearch.test.ts
```

Expected: FAIL because the index and ranking functions are absent.

- [ ] **Step 3: Implement one-pass indexing and deterministic ranking.**

Normalize with `value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('zh-CN')`. Preserve `sourceIndex`. Filter non-Guangzhou queries by exact `districtId`. Score exact normalized name first, then prefix name, then name contains, then district/type/combined matches; sort by score and `sourceIndex`, then slice to `limit ?? 20`. Never mutate the catalog or re-build the index during a query.

- [ ] **Step 4: Run GREEN tests and type-check.**

Run:

```powershell
npm run test:unit -- src/utils/dashboardPoiSearch.test.ts
npm run type-check
```

Expected: all search tests PASS and the public functions have no implicit `any` or unstable sort behavior.

### Task 4: Accessible DashboardPoiSearch and DashboardPoiSummary components

**Files:**
- Create: `src/components/dashboard/DashboardPoiSearch.vue`
- Test: `src/components/dashboard/DashboardPoiSearch.test.ts`
- Create: `src/components/dashboard/DashboardPoiSummary.vue`
- Test: `src/components/dashboard/DashboardPoiSummary.test.ts`

**Interfaces:**
- Consumes: `DashboardPoiCatalogVM`, `DashboardPoiVM`, `RegionId`, `AsyncDataStatus`, and the Task 3 search functions.
- Produces: search UI events `select`, `clear`, and `retry`; summary rendering with type-specific null-name fallback.

```typescript
const props = defineProps<{
  catalog: DashboardPoiCatalogVM | null
  status: AsyncDataStatus
  message: string | null
  regionId: RegionId
}>()

const emit = defineEmits<{
  select: [poi: DashboardPoiVM]
  clear: []
  retry: []
}>()

const summaryProps = defineProps<{ poi: DashboardPoiVM | null }>()
```

- [ ] **Step 1: Write component RED tests with stable DOM selectors.**

Mount `DashboardPoiSearch` with a catalog fixture and assert `loading`, `error`, `empty`, `ready`, and no-result states. Use `data-poi-search-input`, `data-poi-result`, `data-poi-clear`, and `data-poi-retry` selectors. Assert mouse selection emits the exact POI, ArrowDown/ArrowUp moves the active option, Enter selects it, Escape closes the list, clearing emits only `clear`, and retry emits only `retry`. Use fake timers to assert no search runs before 120 ms and one search runs after advancing exactly 120 ms. Mount `DashboardPoiSummary` with each POI type and a null name and assert the type fallback, district, and `gridId` are shown.

```typescript
await wrapper.get('[data-poi-search-input]').setValue('医院')
await vi.advanceTimersByTimeAsync(119)
expect(wrapper.findAll('[data-poi-result]')).toHaveLength(0)
await vi.advanceTimersByTimeAsync(1)
expect(wrapper.findAll('[data-poi-result]').length).toBeGreaterThan(0)
await wrapper.get('[data-poi-search-input]').trigger('keydown', { key: 'ArrowDown' })
await wrapper.get('[data-poi-search-input]').trigger('keydown', { key: 'Enter' })
expect(wrapper.emitted('select')?.[0]).toEqual([hospitalPoi])
```

- [ ] **Step 2: Run the component RED command.**

Run:

```powershell
npm run test:unit -- src/components/dashboard/DashboardPoiSearch.test.ts src/components/dashboard/DashboardPoiSummary.test.ts
```

Expected: FAIL because both components and their accessible result states do not exist.

- [ ] **Step 3: Implement the search component with the explicit accessibility contract.**

Keep query text local to the component, build the Task 3 index once when `catalog` changes, debounce search by 120 ms, and filter by the current `regionId`. Render an input with `role="combobox"`, `aria-expanded`, `aria-controls`, and `aria-activedescendant`; render results in a `role="listbox"` with `role="option"` children. The component must not import an address/geocoding provider. Render loading/error/empty/ready/no-result copy, and keep the retry button available only for `error` or `offline`.

- [ ] **Step 4: Implement the summary and run GREEN tests.**

`DashboardPoiSummary` displays `dashboardPoiDisplayName(poi)`, Chinese type label, `districtName`, and `gridId`; a null POI renders no summary container. Run:

```powershell
npm run test:unit -- src/components/dashboard/DashboardPoiSearch.test.ts src/components/dashboard/DashboardPoiSummary.test.ts
npm run type-check
```

Expected: all component tests PASS, the fake-timer debounce is deterministic, and the components contain no external service imports.

### Task 5: Dashboard runtime model and three Renderer contracts

**Files:**
- Create: `src/map/mapGisDashboardRuntimeModel.ts`
- Test: `src/map/mapGisDashboardRuntimeModel.test.ts`
- Modify: `src/types/viewModels/dashboard.ts` to export `DashboardMapMode`

**Interfaces:**
- Consumes: `DashboardMapVM`, `DashboardGridVM`, `DashboardPoiVM`, `GridGeometryVM`, `RiskLevelVM`, `GiStarClass`, and presentation constants from `src/config/mapPresentation.ts`.
- Produces: clean Dashboard-only FeatureCollection types, renderer factories, and selected-feature factories. Do not import `src/map/mapGisRiskRuntimeModel.ts` because that file is already dirty and serves the Risk/Scene path.

Task 5 is not executable unless Task 0’s rendererRefresh check proves that one public GeoJSONLayer can switch all three modes with renderer replacement plus refresh.

```typescript
export type DashboardMapMode = 'risk-level' | 'rmax' | 'hotspot'

export interface DashboardRuntimeGridProperties {
  gridId: string
  districtId: RegionId
  districtName: string
  riskValue: number
  riskLevel: RiskLevelVM
  gistarClass: GiStarClass
  formalHotspot: boolean
}

export interface DashboardRuntimeGridFeature {
  type: 'Feature'
  id: string
  geometry: GridGeometryVM
  properties: DashboardRuntimeGridProperties
}

export interface DashboardRuntimeGridCollection {
  type: 'FeatureCollection'
  features: DashboardRuntimeGridFeature[]
}

export interface DashboardRuntimePoiFeature {
  type: 'Feature'
  id: string
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: { poiId: string; poiType: DashboardPoiTypeVM; name: string; gridId: string; districtId: RegionId }
}

export function createDashboardRuntimeGridCollection(map: DashboardMapVM): DashboardRuntimeGridCollection
export function createDashboardRiskRenderer(mode: DashboardMapMode, collection: DashboardRuntimeGridCollection): SimpleRenderer | UniqueValueRenderer | ClassBreakRenderer
export function createDashboardSelectedGridFeature(collection: DashboardRuntimeGridCollection, gridId: string | null): Feature | null
export function createDashboardSelectedPoiFeature(poi: DashboardPoiVM | null): Feature | null
```

- [ ] **Step 1: Write RED model and renderer tests.**

Build a three-grid `DashboardMapVM` fixture and a generated 7,866-grid fixture. Assert geometry joins by `gridId`, no feature is emitted without geometry, all properties retain `riskLevel`, finite `riskValue`, `gistarClass`, and district fields, and the selected grid/POI factories return either one Feature or `null`.

Assert renderer options exactly: risk-level uses field `riskLevel` with values 1–4; Rmax uses field `riskValue` and finite ascending breaks; hotspot uses field `gistarClass` with `hotspot_95` and `hotspot_99`; an empty collection or all-nonfinite Rmax values returns a safe empty/default renderer without `NaN` or `Infinity`.

- [ ] **Step 2: Run the model RED command.**

Run:

```powershell
npm run test:unit -- src/map/mapGisDashboardRuntimeModel.test.ts
```

Expected: FAIL because the Dashboard runtime types, feature factories, and Renderer factories are absent.

- [ ] **Step 3: Implement the Dashboard-only model.**

Join `map.grids` to `map.geometry.features` by feature ID, preserve WGS84 geometry without recalculating risk or Gi*, and map the three presentation modes to public Renderer objects. Build Rmax breaks from finite collection values only; use a safe default for an empty/nonfinite collection. Create selected grid geometry as a public `Feature`/`Polygon` and selected POI as a public `Feature`/`Point` with `name ?? '未命名POI'` only at display-attribute time.

- [ ] **Step 4: Run GREEN tests and type-check.**

Run:

```powershell
npm run test:unit -- src/map/mapGisDashboardRuntimeModel.test.ts
npm run type-check
```

Expected: all model tests PASS, the generated collection is 7,866 features for the full fixture, and no dirty Risk/Scene model is imported.

### Task 6: Dashboard Layer Adapter with stable layer identities

**Files:**
- Create: `src/map/mapGisDashboardLayerAdapter.ts`
- Test: `src/map/mapGisDashboardLayerAdapter.test.ts`

**Interfaces:**
- Consumes: Task 5 collections, renderers, selected Feature factories, and the real `GeoJSONLayer`/`GraphicsLayer` public classes.
- Produces: exactly three Layer references and in-place update functions for Task 7.

```typescript
export interface DashboardLayerAdapter {
  riskLayer: GeoJSONLayer
  selectedGridLayer: GraphicsLayer
  selectedPoiLayer: GraphicsLayer
  selectedGridFeatureCount: number
  selectedPoiFeatureCount: number
  destroy(): void
}

export type DashboardGeoJsonSourceMode = 'inline' | 'object-url'

export interface DashboardObjectUrlPort {
  createObjectURL(blob: Blob): string
  revokeObjectURL(url: string): void
}

export interface DashboardLayerAdapterOptions {
  sourceMode: DashboardGeoJsonSourceMode
  objectUrlPort?: DashboardObjectUrlPort
}

export function createDashboardLayerAdapter(
  collection: DashboardRuntimeGridCollection,
  mode: DashboardMapMode,
  options: DashboardLayerAdapterOptions,
): DashboardLayerAdapter
export function updateDashboardRiskLayer(
  adapter: DashboardLayerAdapter,
  collection: DashboardRuntimeGridCollection,
  mode: DashboardMapMode,
): Promise<void>
export function updateDashboardSelectedGrid(
  adapter: DashboardLayerAdapter,
  collection: DashboardRuntimeGridCollection,
  gridId: string | null,
): void
export function updateDashboardSelectedPoi(
  adapter: DashboardLayerAdapter,
  poi: DashboardPoiVM | null,
): void
```

- [ ] **Step 1: Write RED adapter tests.**

Assert that creation returns risk, selected-grid, and selected-POI layers in that order with stable IDs, that the risk layer is the only GeoJSON business layer, and that both selected layers contain at most one Feature. Capture object references, update the collection and mode, and assert the references are unchanged, `riskLayer.renderer` changes, and `refresh()` is called according to the Task 0 evidence. Assert no import or call to the existing Risk Layer Adapter.

Use the formal Guangzhou 7,866-grid fixture and a district-subset fixture; assert the adapter accepts both without creating any all-POI layer.

The RED tests must consume the Task 0 source-update evidence. If the proven public source is Blob/Object URL, inject DashboardObjectUrlPort and assert initial URL creation, collection A → B creates a new URL, the same risk Layer URL is replaced in place, the old URL is revoked only after the new load/refresh fulfills, a failed update keeps the prior URL and revokes only the failed candidate, rapid A → B → C commits only C, and destroy() revokes the final URL. If Task 0 proves an inline public source instead, inject no URL port and assert zero Object URL calls while the same Layer’s data and properties update. In either branch, a test must assert no URL leak after success, failure, rapid updates, or destroy.

- [ ] **Step 2: Run the adapter RED command.**

Run:

```powershell
npm run test:unit -- src/map/mapGisDashboardLayerAdapter.test.ts
```

Expected: FAIL because the Dashboard adapter module is absent.

- [ ] **Step 3: Implement in-place layer updates.**

Create GeoJSONLayer with the Dashboard collection and the Task 5 Renderer, create two GraphicsLayers, and add/remove only the selected Feature. Use the exact Task 0-proven public data-source form: for Blob/Object URL, require the injected DashboardObjectUrlPort, serialize the FeatureCollection to a Blob, create a candidate URL through the port, replace the existing risk Layer URL in place, await the proven load/refresh Promise, then revoke the previous URL; on failure keep the prior URL active and revoke only the candidate. Epoch/serial-queue updates ensure rapid calls commit only the latest valid URL and stale Promises cannot write adapter state. For an inline source, perform the equivalent in-place data replacement and await its proven load/refresh completion. Update the existing risk layer’s renderer and source without replacing the Layer object. Keep selected counters synchronized, never create an 11,820-feature POI layer, and make destroy() idempotently stop updates and reclaim the last source resource.

- [ ] **Step 4: Run GREEN tests and type-check.**

Run:

```powershell
npm run test:unit -- src/map/mapGisDashboardLayerAdapter.test.ts
npm run type-check
```

Expected: stable-identity, one-feature, mode-switch, async load/refresh, source-update, URL-reclamation, stale-update, destroy, and no-shared-adapter tests PASS. The risk update function returns a Promise that settles only after the latest valid source and renderer update completes.

### Task 7: Homepage-only MapGisDashboardRuntime

**Files:**
- Create: `src/map/mapGisDashboardRuntime.ts`
- Test: `src/map/mapGisDashboardRuntime.test.ts`
- Conditionally modify only if Task 0 and TypeScript prove necessary: `src/types/mapgis-webclient-common.d.ts`, `src/types/mapgis-webclient-mapboxgl-plugin.d.ts`
- Do not modify: `src/map/mapGisWebClientRuntime.ts`, `src/map/mapGisWebClientRiskLayerAdapter.ts`, or any existing `innerView` declaration

**Interfaces:**
- Consumes: Task 0 `evidence.json` result including DashboardGeoJsonSourceMode and load/refresh settlement, `MapGisWebClientConfig`, Task 5 model, Task 6 adapter, `MapToolAction` from `src/types/viewModels/map.ts`, and public MapGIS classes.
- Produces: the lifecycle/runtime handle consumed by Task 8 and no imperative resize method.

```typescript
export type DashboardRuntimeState = 'idle' | 'creating' | 'ready' | 'degraded' | 'error' | 'destroyed'

export interface MapGisDashboardRuntimeOptions {
  viewId: string
  basemap: MapGisWebClientBasemapConfig
  tokenKey: string
  tokenValue: string | null
  spatialReferenceWkid: number
  resetExtent: MapGisWebClientExtent
  collection: DashboardRuntimeGridCollection
  mode: DashboardMapMode
  selectedGridId: string | null
  selectedPoi: DashboardPoiVM | null
  onStateChange?: (state: DashboardRuntimeState, message?: string) => void
  onGridSelected?: (gridId: string) => void
}

export interface MapGisDashboardRuntime {
  create(options: MapGisDashboardRuntimeOptions): Promise<void>
  destroy(): void
  updateGridCollection(collection: DashboardRuntimeGridCollection): Promise<void>
  setMode(mode: DashboardMapMode): Promise<void>
  setSelectedGrid(gridId: string | null): void
  setSelectedPoi(poi: DashboardPoiVM | null): void
  applyMapTool(action: MapToolAction): Promise<void>
  resetView(): Promise<void>
  locateGrid(gridId: string): Promise<boolean>
  capturePng(): Promise<Blob>
}

export function createMapGisDashboardRuntime(): MapGisDashboardRuntime
```

- [ ] **Step 1: Write RED lifecycle tests with fake public SDK classes.**

Mock only public constructors/methods used by the new module. Assert one Map/MapView/runtime/canvas per create cycle, `idle → creating → ready` after `ViewEventType.loaded`, `degraded` when WMTS load rejects while business layers remain, `error` on construction/WebGL failure, one user retry after complete destroy, hitTest filtering to the current risk layer and current grid IDs, and no event after destroy.

Add tests that update mode, grid collection, selected grid, and selected POI repeatedly and assert no new Map, MapView, or Layer object. Add a rapid-selection test that submits `A`, `B`, `C` before the animation frame and observes only `C` being located and emitted.

Assert the four public map-tool actions (zoom-in, zoom-out, reset, fit) delegate to the Task 0-proven MapView camera/extent methods and do not create another MapView or Runtime. Implement applyMapTool with the exact public zoom and extent-navigation overloads recorded by Task 0; reset and fit use the formal collection/reset extent, while year/quarter/mode updates leave the current camera unchanged.

Add async-update tests that await create(), updateGridCollection(), setMode(), resetView(), applyMapTool(), and locateGrid(). Assert the Runtime stores the current pending Layer update, serializes or epochs collection/mode updates so an older Promise cannot overwrite a newer one, and makes capturePng() await the latest valid update. Resolve an old Promise after destroy() and assert it writes no state. Assert one normal create sequence has one Runtime/Map/MapView/canvas; after a user retry, destroy completes before a second ordered sequence, while active instance counts never exceed one and the first canvas/listener/WebGL context is gone.

- [ ] **Step 2: Run the runtime RED command.**

Run:

```powershell
npm run test:unit -- src/map/mapGisDashboardRuntime.test.ts
```

Expected: FAIL because the homepage runtime factory and lifecycle handle are absent.

- [ ] **Step 3: Implement creation, WMTS degradation, hitTest, and lifecycle.**

Create one WGS84 Map and MapView, wait for the Task 0-proven loaded event, add the three Task 6 layers once, and call only the Task 0-proven WMTS loading sequence. A WMTS failure sets a readable degraded state while risk and selected layers remain usable. Register the proven immediate-click event, filter hitTest results by the current risk Layer reference/ID and valid grid Set, and emit only valid grid IDs. Use an epoch plus one animation frame for rapid POI selection; after destroy() suppress late hitTest, WMTS, screenshot, and location completions.

Store a pendingLayerUpdate Promise and an update epoch inside the Runtime. create() awaits the initial risk source/renderer update before reporting ready; updateGridCollection() and setMode() await the Dashboard Layer Adapter Promise, and an older rejection or fulfillment may not write state after a newer epoch or destroy. destroy() is synchronous per the public contract and completes adapter/resource cleanup before returning. A user retry calls full destroy(), including adapter.destroy(), then waits the wrapper teardown tick before constructing the second ordered instance.

Pass the Task 0-proven sourceMode into createDashboardLayerAdapter; when sourceMode is object-url, pass the injected URL factory/revoker port and fail explicitly if it is absent. Do not choose a data-source form from an unverified declaration or cast.

- [ ] **Step 4: Implement the proven screenshot contract.**

Wait for the ready state and await the current pendingLayerUpdate completion, call the exact Task 0-proven MapView.takeScreenshot() invocation with download disabled, require a non-empty dataUrl, fetch it into a PNG Blob, and return that Blob. Runtime validation stops at MapView readiness, latest Layer update settlement, explicit WMTS ready/degraded state, non-empty dataUrl, and PNG Blob conversion; it must not decode pixels, inspect image contents, read a canvas, or assert that WMTS/risk/selected classes appear in the image. Task 0 and Task 12 own the visual-content hard gate. In WMTS degraded state, return the pure business screenshot only after the wrapper has rendered an explicit “底图不可用，本次仅导出业务图层” warning; do not claim that text is embedded in the PNG unless Task 0 proves a public annotation capability.

- [ ] **Step 5: Implement public resize observation without a resize command.**

Do not expose `resize()` and do not call `innerView`, Mapbox `resize()`, or MapView reconstruction. Listen to `ViewEventType.resize` only as a notification and let Task 8’s `ResizeObserver` record container dimensions. If the Task 0 evidence says public automatic response is not reliable, stop this task with `BLOCKED_BY_PUBLIC_RESIZE_API` instead of adding a workaround.

- [ ] **Step 6: Add only conditional public type declarations and run GREEN.**

If the installed declarations cannot express a Task 0-proven public method, add the smallest public signature to the ambient declaration file and keep the existing `innerView` property untouched. Run:

```powershell
npm run test:unit -- src/map/mapGisDashboardRuntime.test.ts
npm run type-check
```

Expected: lifecycle, degradation, async Layer update, screenshot Blob conversion, stale-selection, retry sequencing, and no-resize-command tests PASS. No test may assert PNG pixel classes inside the Runtime. If either ambient declaration file changed, mark Task 11 shared regression as mandatory.

## Task 8: Vue Runtime Wrapper 与 DashboardMapPanel

Files:
- Create: src/components/dashboard/MapGisDashboardRuntime.vue
- Test: src/components/dashboard/MapGisDashboardRuntime.test.ts
- Modify: src/components/dashboard/DashboardMapPanel.vue
- Modify: src/components/dashboard/DashboardMapPanel.test.ts
- Do not import or modify: src/map/mapGisWebClientRuntime.ts, src/map/mapGisWebClientRiskLayerAdapter.ts, src/components/risk-forecast/MapGisWebClientRiskRuntime.vue

Interfaces:

    interface DashboardMapPanelProps {
      map: DashboardMapVM
      selectedGridId: string | null
      selectedPoi: DashboardPoiVM | null
      periodLabel: string
    }

    interface DashboardMapPanelExposed {
      capturePng(): Promise<Blob>
      locateGrid(gridId: string): Promise<boolean>
    }

    const panelEmit = defineEmits<{
      'select-grid': [gridId: string]
      'select-poi': [poi: DashboardPoiVM]
      'clear-poi': []
    }>()

    interface MapGisDashboardRuntimeProps {
      resetExtent: MapGisWebClientExtent
      collection: DashboardRuntimeGridCollection
      mode: DashboardMapMode
      selectedGridId: string | null
      selectedPoi: DashboardPoiVM | null
      ariaLabel?: string
    }

interface MapGisDashboardRuntimeExposed {
  capturePng: () => Promise<Blob>
  applyMapTool: (action: MapToolAction) => Promise<void>
  resetView: () => Promise<void>
  locateGrid: (gridId: string) => Promise<boolean>
}

    const emit = defineEmits<{
      'runtime-ready': []
      'runtime-error': [message: string]
      'select-grid': [gridId: string]
      'basemap-state': [state: 'ready' | 'missing']
    }>()

- [ ] Step 1: Write RED wrapper and panel tests.

Stub createMapGisDashboardRuntime at the module boundary with a public-runtime fake. Assert that the wrapper renders one stable map container, awaits create() before reporting ready, forwards collection/mode/selected grid/selected POI changes without remounting, destroys the Runtime and adapter exactly once, exposes capturePng, and converts the Runtime degraded WMTS state into a visible basemap-missing warning. Assert a runtime error renders retry and that retry calls synchronous destroy(), waits the teardown tick, then creates the second ordered handle; active instances remain one and the old canvas/listeners/context are gone.

Update DashboardMapPanel.test.ts to stub MapGisDashboardRuntime and DashboardPoiSearch instead of AddressGridLocator and GeoJsonGridRenderer. Assert the three supported modes, legend/toolbar actions, grid-selection emission, POI-selection forwarding, stable container dimensions, and screenshot delegation. The RED command must fail while the current panel still mounts the old Canvas/address locator path.

Assert each MapToolbar action is forwarded to the wrapper’s applyMapTool, and assert the rendered map subtree contains no GeoJsonGridRenderer, BaseMap Canvas overlay, or second map canvas.

Add watcher tests that force updateGridCollection(), setMode(), applyMapTool(), resetView(), and locateGrid() to reject. Each rejection must be caught by the wrapper, surfaced as the intended readable error state, and leave no unhandled Promise rejection. Resolve a stale watcher Promise after a newer update and assert the wrapper does not emit a stale error or rebuild the Runtime.

- [ ] Step 2: Run the wrapper RED command.

Run command: npm run test:unit -- src/components/dashboard/MapGisDashboardRuntime.test.ts src/components/dashboard/DashboardMapPanel.test.ts

Expected: FAIL because the dashboard Vue wrapper and the new panel composition are absent.

- [ ] Step 3: Implement one-runtime Vue lifecycle and layout contract.

Mount MapGisDashboardRuntime with a ref<HTMLDivElement> whose parent and map node have explicit non-zero min-height, height, and width styles before runtime creation. Create one MapGisDashboardRuntime in onMounted, update it from Vue watchers, and call destroy() from onBeforeUnmount. Keep WebGL context-loss/error listeners and ResizeObserver cleanup in the same lifecycle scope. ResizeObserver records the latest content rectangle for diagnostics/acceptance only; it never dispatches window.resize, calls a resize method, reads a bottom canvas, or rebuilds the MapView. Listen to ViewEventType.resize only as a notification.

Await the Runtime create() Promise before emitting runtime-ready. Every watcher invokes its async Runtime method through an explicit catch handler scoped to the current component epoch; stale failures are ignored, current failures emit runtime-error, and no watcher leaves a floating Promise. A retry calls synchronous destroy(), waits the wrapper teardown tick before creating the next Runtime, and only then emits ready; normal mount has one sequence, while a retry is a second ordered sequence with one active instance.

- [ ] Step 4: Replace old Canvas map wiring in DashboardMapPanel.

Render the new runtime wrapper as the sole map renderer, retain the existing mode toolbar and legend, and retain the public capturePng delegation. Put DashboardPoiSearch in the panel’s search area and route its select event to the panel’s select-poi event. Remove AddressGridLocator and GeoJsonGridRenderer imports and props from this homepage component; leave GeoJsonGridRenderer available to other pages. Keep grid clicks sourced from the Dashboard runtime hitTest path.

Route MapToolbar actions through the runtime wrapper rather than maintaining a separate local zoom/focus renderer state; the panel must not add an old Canvas overlay.

Define the panel emits as select-grid, select-poi, and clear-poi. Forward DashboardPoiSearch.clear as clear-poi; forward a map click on a different grid as select-grid plus clear-poi, while a click on the currently selected grid does not clear the selected POI.

Implement the DashboardMapPanelExposed contract with defineExpose: capturePng delegates to the wrapper’s capturePng, and locateGrid delegates to the wrapper’s locateGrid and returns its Promise<boolean>. HomeView must only call these Panel methods, never the internal Runtime handle.

- [ ] Step 5: Run GREEN wrapper and panel checks.

Run commands:
    npm run test:unit -- src/components/dashboard/MapGisDashboardRuntime.test.ts src/components/dashboard/DashboardMapPanel.test.ts
    npm run type-check

Expected: all wrapper/panel lifecycle, async update/rejection, mode, POI, error/retry, dimension, and screenshot-delegation tests PASS; capturePng waits for the Runtime’s latest valid Layer update; the type checker reports no private MapGIS API usage.

## Task 9: HomeView、Store、URL 与详情联动

Files:
- Modify: src/views/HomeView.vue
- Modify: src/views/HomeView.test.ts
- Modify: src/stores/spatialContext.ts
- Modify: src/stores/spatialContext.test.ts
- Conditionally modify: src/router/spatialRouteContext.test.ts only when the URL-preservation assertion belongs there

Interfaces:

    export interface PreserveSelectedGridOptions {
      preserveSelectedGrid?: boolean
    }

    setRegionId(regionId: RegionId, options?: PreserveSelectedGridOptions): void
    setQuarterId(quarterId: QuarterId, options?: PreserveSelectedGridOptions): void

- [ ] Step 1: Write RED HomeView and spatial-context tests.

Extend the HomeView adapter mock with loadDashboardPoiCatalog() and assert two independent resources: dashboard/grid loading and POI catalog loading. A catalog failure renders a retryable POI error without preventing the dashboard map, risk summary, or ranking from becoming ready. Assert that selecting a POI validates poi.gridId against the current grid Set, atomically sets local selectedPoi and shared selectedGridId, updates the existing URL grid query, calls dashboardMap Panel ref.locateGrid(poi.gridId) once, and never adds a POI query parameter. Assert clear-search clears only the selected POI and preserves the grid; a map click on a different grid clears the POI, while a click on the POI’s current grid preserves it; the detail panel still follows the selected grid.

Add store tests showing setRegionId() and setQuarterId() keep their current clearing behavior by default, while { preserveSelectedGrid: true } keeps a valid selected grid and still reconciles it when the grid no longer exists. Add HomeView cases for region/time changes, refresh, URL reload, and POI catalog retry.

Stub the DashboardMapPanel ref with the DashboardMapPanelExposed interface and assert one valid POI selection calls panel.locateGrid(poi.gridId) exactly once. A rejected Promise stays rejected/visible; three rapid POI selections resolve only the last grid location, with no calls through an internal Runtime ref.

- [ ] Step 2: Run the HomeView RED command.

Run command: npm run test:unit -- src/views/HomeView.test.ts src/stores/spatialContext.test.ts src/router/spatialRouteContext.test.ts

Expected: FAIL because HomeView does not load the POI catalog, does not own selectedPoi, and spatial-context setters have no preservation option.

- [ ] Step 3: Implement independent catalog loading and selection state.

Create a second useAdapterResource for dataAdapter.loadDashboardPoiCatalog, keep it independent from dashboardResource, and pass its status/message/catalog into DashboardPoiSearch and DashboardPoiSummary. Initialize/retry it on the same page lifecycle without delaying dashboard rendering. Store selectedPoi locally in HomeView; after current-grid validation, set the shared selectedGridId and existing URL grid query, then call the dashboardMap Panel ref’s locateGrid once. HomeView must not access the internal Runtime ref. A rejected locateGrid Promise leaves the selection/error state explicit and never fabricates success. On a different-grid click or clear-search set selectedPoi to null; on a same-grid click leave it unchanged. Pass { preserveSelectedGrid: true } only for HomeView region/quarter changes, preserve both POI and grid when the new region contains that POI, clear an out-of-region POI after the new catalog/map validates it, and keep default store semantics for Risk and Forecast consumers.

- [ ] Step 4: Preserve detail and refresh behavior.

Render DashboardPoiSummary above the existing grid detail/risk ranking area, derive its counts from DashboardPoiCatalogVM.typeCounts and districtTypeCounts, and retain the existing selected-grid detail query. Year/quarter data changes preserve selectedPoi and selectedGridId while validating the new grid set; an invalid POI grid clears only selectedPoi. A full page refresh restores only the grid from URL and explicitly clears selectedPoi. A URL reload may restore a grid but must never fabricate a POI selection from query text.

- [ ] Step 5: Run GREEN HomeView and store checks.

Run commands:
    npm run test:unit -- src/views/HomeView.test.ts src/stores/spatialContext.test.ts src/router/spatialRouteContext.test.ts
    npm run type-check

Expected: dashboard and catalog resources remain independently retryable, POI-to-grid/detail linkage works, URL remains grid-only, and non-home spatial-context behavior is unchanged.

## Task 10: 旧地址定位器退出与配置清理

Files:
- Conditionally delete only after the call-graph gate passes:
  - src/components/dashboard/AddressGridLocator.vue
  - src/components/dashboard/AddressGridLocator.test.ts
  - src/services/geocoding/types.ts
  - src/services/geocoding/mapGisGeocodingProvider.ts
  - src/services/geocoding/mapGisGeocodingProvider.test.ts
  - src/services/geocoding/mapGisGeocodingProviderImport.test.ts
  - src/utils/gridPointLocator.ts
  - src/utils/gridPointLocator.test.ts
- Modify only the obsolete address entries in .env.example and env.d.ts
- Modify: src/components/dashboard/DashboardMapPanel.test.ts to remove the old component stub
- Do not modify/delete: src/components/map/GeoJsonGridRenderer.vue, its tests, src/types/mapgis-webclient-common.d.ts AddressServer/PoiServer declarations, mapgis-cesium-probe.html, or src/probes/

- [ ] Step 1: Establish the exclusive homepage call graph.

Run command: rg -n "AddressGridLocator|mapGisGeocodingProvider|gridPointLocator|VITE_MAPGIS_ADDRESS|VITE_MAPGIS_POI" src .env.example env.d.ts

Expected before deletion: matches are limited to the homepage component/test and the old address-service files plus the two obsolete environment entries. Any Risk, Forecast, shared runtime, or non-home match prevents deleting that shared file; record the caller, remove only the homepage reference, and retain the shared implementation.

- [ ] Step 2: Delete the exclusive address path and stale environment keys.

Delete the eight files listed above only when Step 1 is exclusive. Remove only the obsolete address-service variables from .env.example and env.d.ts; retain unrelated MapGIS token, WMTS, and Risk configuration. If any other page or service calls one of the files, retain that shared file and remove only the homepage reference. Do not remove ambient service declarations merely because the homepage no longer uses them.




- [ ] Step 3: Run cleanup tests, type-check, and the final call-graph scan.

Run commands:
    npm run test:unit -- src/components/dashboard/DashboardMapPanel.test.ts src/views/HomeView.test.ts
    npm run type-check
    npm run test:unit -- --run
    rg -n "AddressGridLocator|mapGisGeocodingProvider|gridPointLocator|VITE_MAPGIS_ADDRESS|VITE_MAPGIS_POI" src .env.example env.d.ts

Expected: Dashboard/Home tests, full Vitest, and type-check PASS; the final scan has no homepage references to the old address path. Shared files remain when another caller exists, and cleanup leaves the tree compilable throughout.

## Task 11: 自动化回归、共享路径与性能门禁

Files:
- Modify/add tests only as required by the implementation: all Task 0–10 tests listed below, plus conditional shared-path tests
- Do not modify shared Runtime or Risk Adapter merely to make tests easier

- [ ] Step 1: Run the complete directed dashboard matrix.

Run command:

    npm run test:unit -- src/repositories/processedSceneRepository.test.ts src/adapters/processedDashboardPoiMapper.test.ts src/adapters/apiAdapter.test.ts src/adapters/mockAdapter.test.ts src/utils/dashboardPoiSearch.test.ts src/components/dashboard/DashboardPoiSearch.test.ts src/components/dashboard/DashboardPoiSummary.test.ts src/map/mapGisDashboardRuntimeModel.test.ts src/map/mapGisDashboardLayerAdapter.test.ts src/map/mapGisDashboardRuntime.test.ts src/components/dashboard/MapGisDashboardRuntime.test.ts src/components/dashboard/DashboardMapPanel.test.ts src/views/HomeView.test.ts src/stores/spatialContext.test.ts src/router/spatialRouteContext.test.ts

Expected: all Dashboard repository/mapper/search/UI/runtime/Home/store tests PASS, including both normal and offline/degraded paths. A failure is fixed in the owning Task before proceeding; it is not masked by weakening an assertion.

- [ ] Step 2: Run the full Vitest, type, build, and diff gates.

Run commands:
    npm run test:unit -- --run
    npm run type-check
    npm run build-only
    git diff --check

Expected: full Vitest, TypeScript, production build, and whitespace checks PASS. git diff --check must report no whitespace error; the untracked plan is additionally checked by the explicit trailing-whitespace scan in the self-review below.

- [ ] Step 3: Enforce shared-path regression when isolation was not complete.

If any implementation changed src/map/mapGisWebClientRuntime.ts, src/map/mapGisWebClientRiskLayerAdapter.ts, src/types/mapgis-webclient-common.d.ts, or src/types/mapgis-webclient-mapboxgl-plugin.d.ts, run the Risk WebClient Runtime targeted test, Risk WebClient Layer Adapter targeted test, and ForecastMapPanel targeted test in addition to the dashboard matrix:

    npm run test:unit -- src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts src/map/mapGisWebClientRiskLayerAdapter.test.ts src/components/risk-forecast/ForecastMapPanel.test.ts

Run Chrome and Edge /risk browser acceptance with risk-grid click, selected-grid highlight, hotspot, POI, district, WMTS, and screenshot checks. The shared-path acceptance records one active Risk Map, MapView, Runtime, and canvas during normal lifecycle and after a user retry, verifies the first sequence is fully destroyed before any second sequence, and checks that no layer/listener/ResizeObserver count grows after repeated route changes. If the Risk Layer Adapter test does not already exist at src/map/mapGisWebClientRiskLayerAdapter.test.ts, create that targeted test before running the command; it must cover the adapter’s existing district/hotspot/full-POI lifecycle and must not be replaced by a homepage-only assertion.

- [ ] Step 4: Execute explicit performance and lifecycle assertions.

Add deterministic structural Vitest assertions around the 11,820-POI/7,866-grid fixtures: catalog mapping has no duplicate IDs, the search index is constructed once per catalog, queries traverse the existing index and return at most 20 results, each risk-level/Rmax/hotspot switch updates the same GeoJSONLayer in place, selected grid/POI layers contain zero or one Feature, and repeated updates in one normal lifecycle do not increase Map, MapView, canvas, Layer, listener, Object URL, or ResizeObserver counts. A user retry may produce exactly a second ordered create sequence only after the first destroy completes; its maximum active counts remain one and all first-sequence resources are reclaimed. Do not use real wall-clock duration as a Vitest PASS/FAIL condition. Browser logs must show no runaway requestAnimationFrame loop, duplicate route listeners, or abandoned WebGL context.

- [ ] Step 5: Run forbidden-API and scope scans.

Run command:

    rg -n "innerView|@mapgis/mapbox-gl|Cesium|shader|expression|window\\.resize" src/components/dashboard src/map/mapGisDashboardRuntime.ts src/map/mapGisDashboardLayerAdapter.ts src/map/mapGisDashboardRuntimeModel.ts src/utils/dashboardPoiSearch.ts

Expected: no homepage implementation call to private innerView, direct Mapbox, Cesium, shader/expression APIs, or active global window.resize; a type/comment mention of the prohibition is not a call. Any positive implementation match blocks the gate and returns to the owning Task.

- [ ] Step 6: Record shared-file decision and regression evidence.

Write the final test evidence into the implementation review notes without changing the design specification: list each shared file as unchanged or give its exact minimal hunk, name the Risk targeted tests and browser run when changed, and record one active Map/MapView/Runtime/canvas per normal lifecycle plus the ordered second sequence permitted only after user retry and complete destroy. If all homepage files are isolated, explicitly state that the shared Risk Runtime, Risk Layer Adapter, ambient declarations, and existing innerView declaration required no modification.

## Task 12: Chrome/Edge 浏览器验收

Files:
- No source or test file is changed by this task unless a prior directed test identifies an implementation defect; fixes return to the owning Task
- Disposable evidence remains outside the submission boundary; do not alter mapgis-cesium-probe.html or src/probes/

- [ ] Step 1: Start a loopback-only Vite server.

Choose the first available port at or above 5202, then run:

    npm run dev -- --host 127.0.0.1 --port <chosen-port>

Use the same loopback origin for browser automation. Do not bind to 0.0.0.0, expose a LAN address, or add a dev-server configuration change. If automation fails twice, keep this server running, mark the result NEEDS_MANUAL_QA, and report the exact browser/error; do not claim a pass.

- [ ] Step 2: Run the Chrome and Edge matrix.

For both Chrome and Edge, record pass/fail and a screenshot for each row:

| Area | Acceptance evidence |
|---|---|
| Initial map | One Map, one MapView, one runtime and one canvas; stable non-zero container; no console error; standard WMTS visible under normal network |
| Risk rendering | 7,866 grid features align with the official asset; risk-level, Rmax and hotspot modes replace the same risk GeoJSON renderer; legend matches the mode |
| Selection | Grid click highlights exactly one grid and updates the existing grid-only URL/detail path; a different-grid click clears POI, a same-grid click preserves POI, and selected POI/grid remain visible together |
| Search | School/hospital/market type filters, district filter, normalized keyword, clear, empty, offline and retry states work; results are capped at 20 and keyboard/ARIA behavior is usable |
| POI linkage | Selecting a POI locates its grid through the proven public flyTo/goTo call, opens the corresponding detail, does not add a POI URL parameter, and grid click behavior follows the different-grid/same-grid rule |
| Context | Year/quarter changes preserve POI and grid; region changes preserve an in-region POI and clear an out-of-region POI; URL reload/refresh restores only grid; catalog failure does not blank the dashboard |
| Screenshot | 保留首页地图截图 passes only through the Task 0-proven public screenshot API and includes WMTS, risk, selected grid and selected POI on normal network; visual content is judged by browser screenshot inspection, not Runtime pixel logic |
| Degraded/error | WMTS failure leaves business layers usable and visibly renders “底图不可用，本次仅导出业务图层” before pure business export; WebGL/runtime failure offers retry; no innerView.resize(), Mapbox resize, global resize event, canvas read, or MapView rebuild appears in logs |
| Resize/lifecycle | Resize the browser window and toggle the dashboard panel; the map follows container changes through public automatic response, ViewEventType.resize is observed only as notification, and no second active Map/MapView/canvas/layer/listener appears; a user retry may create a second ordered sequence only after complete destroy |
| Performance | Fix browser version, viewport, device scale, network mode, and official dataset; run each scenario at least 3 times and record median mode-switch JavaScript time (target 100ms), first-frame time, interaction-recovery time, and console long tasks; any unmet target is FAILED_PERFORMANCE_GATE |
| Navigation | Visit /risk after Home acceptance and verify its existing map, hotspot, POI, district, WMTS and screenshot behavior; this row is mandatory whenever a shared file changed |

- [ ] Step 3: Record browser performance without weakening unit tests.

Use fixed browser versions, resolution, device scale, data set, network state, and an empty-cache/warm-cache note. Execute mode switch, first render, grid click, POI locate, and interaction recovery at least three times per browser; record the median and the raw samples. The mode-switch JavaScript target is 100ms; record first-frame and long-task observations separately. Mark any unmet target FAILED_PERFORMANCE_GATE and report it; do not relax Vitest assertions or bypass the result.

- [ ] Step 4: Apply hard browser stop conditions.

Stop the feature acceptance immediately and report the exact reason if any of the following occurs: screenshot lacks WMTS on normal network; WMTS CORS/WebGL taint prevents a full screenshot; public flyTo/goTo cannot locate the grid; same-layer renderer/refresh cannot switch all three modes; WMTSLayer.load() does not behave as Task 0 recorded; public automatic resize response is unproven (BLOCKED_BY_PUBLIC_RESIZE_API); the fixed browser performance target is unmet (FAILED_PERFORMANCE_GATE); or any active lifecycle has more than one Map, MapView, Runtime, or canvas, or leaves the prior sequence alive after retry. Do not bypass a stop with any, private APIs, direct Mapbox, canvas reads, synthetic internal events, or reconstruction.

- [ ] Step 5: Archive only disposable acceptance evidence.

Keep browser screenshots, console logs, and probe evidence outside the Git submission boundary. If manual visual confirmation is needed after NEEDS_MANUAL_QA, record the operator, browser version, URL, timestamp, and each matrix row result without editing source, tests, configuration, dependencies, or the existing probe artifacts.

## Task 13: 提交边界审计（只读，不执行 Git 写入）

Files:
- Read-only audit of the planned paths and the pre-existing worktree
- No git add, commit, push, merge, rebase, stash, restore, reset, clean, or other Git write is allowed

- [ ] Step 1: Verify the plan’s allowed file set.

Compare the final diff and status against the following default additions/modifications:

| Boundary | Expected paths |
|---|---|
| Planning artifact (this turn only) | docs/superpowers/plans/2026-08-26-mapgis-dashboard-poi-search-plan.md |
| New Dashboard implementation | src/components/dashboard/DashboardPoiSearch.vue, src/components/dashboard/DashboardPoiSearch.test.ts, src/components/dashboard/DashboardPoiSummary.vue, src/components/dashboard/DashboardPoiSummary.test.ts, src/components/dashboard/MapGisDashboardRuntime.vue, src/components/dashboard/MapGisDashboardRuntime.test.ts, src/adapters/processedDashboardPoiMapper.ts, src/adapters/processedDashboardPoiMapper.test.ts, src/map/mapGisDashboardRuntime.ts, src/map/mapGisDashboardRuntime.test.ts, src/map/mapGisDashboardLayerAdapter.ts, src/map/mapGisDashboardLayerAdapter.test.ts, src/map/mapGisDashboardRuntimeModel.ts, src/map/mapGisDashboardRuntimeModel.test.ts, src/utils/dashboardPoiSearch.ts, src/utils/dashboardPoiSearch.test.ts |
| Default modified integration paths | src/types/processedScene.ts, src/repositories/processedSceneRepository.ts, src/repositories/processedSceneRepository.test.ts, src/types/viewModels/dashboard.ts, src/adapters/dataAdapter.ts, src/adapters/processedAdapter.ts, src/adapters/apiAdapter.ts, src/adapters/mockAdapter.ts, src/components/dashboard/DashboardMapPanel.vue, src/components/dashboard/DashboardMapPanel.test.ts, src/views/HomeView.vue, src/views/HomeView.test.ts, src/stores/spatialContext.ts, src/stores/spatialContext.test.ts, .env.example, env.d.ts |
| Conditional legacy deletions | The eight exclusive address-locator/geocoding/grid-point files enumerated in Task 10, only after the call-graph gate |
| Conditional shared paths | src/map/mapGisWebClientRuntime.ts, src/map/mapGisWebClientRiskLayerAdapter.ts, src/types/mapgis-webclient-common.d.ts, src/types/mapgis-webclient-mapboxgl-plugin.d.ts, and the mandatory Risk tests only when public API isolation is proven impossible |

Any out-of-scope path is classified as a pre-existing user modification and excluded from this feature’s staging/commit suggestions; do not delete, revert, restore, clean, overwrite, or modify it. The approved design document docs/superpowers/specs/2026-08-26-mapgis-dashboard-poi-search-design.md is read-only in this turn. Old Scene, Mapbox Runtime, LISA, candidate priority, .gitignore, existing mapgis-cesium-probe.html and src/probes/, Root data, and every other pre-existing dirty/untracked path are explicitly excluded from this feature.

- [ ] Step 2: Verify staged state and pre-existing changes without altering them.

Run commands:
    git status --short --branch
    git diff --cached --name-status
    git diff --name-status -- docs/superpowers/plans/2026-08-26-mapgis-dashboard-poi-search-plan.md

Expected: the staging list is empty; pre-existing tracked modifications and untracked probe/spec files remain untouched; only the plan file is a new change from this planning turn. Do not stage the plan.

- [ ] Step 3: Review suggested commit boundaries without creating commits.

Record these future boundaries for a later, separately authorized Git operation:

1. POI Catalog Repository, Dashboard VM/Mapper/DataAdapter, pure search/index, and their tests.
2. Dashboard runtime model, Dashboard Layer Adapter, Dashboard Runtime, Vue wrapper/panel, and their tests.
3. HomeView/store/URL/detail integration, exclusive legacy address cleanup, and shared-path regression evidence.
4. Separately authorized design/implementation-plan documentation updates only; do not include the existing approved design document in an implementation commit unless the user explicitly requests a documentation change.

Do not create these commits during implementation planning, and do not combine unrelated dirty worktree changes with any future boundary.

- [ ] Step 4: Produce the final read-only audit record.

Report the absolute plan path, Task 0 gate result, predicted create/modify/delete file lists, shared-file decision, TDD/performance/browser matrix, suggested commit boundaries, and the unchanged Git status. Stop after the report and wait for user review; do not start implementation from this task.
