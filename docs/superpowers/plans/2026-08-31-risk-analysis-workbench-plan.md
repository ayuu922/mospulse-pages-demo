# MosPulse 风险分析工作台 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Each visible batch ends at a mandatory manual-review gate.

**Goal:** 将 `/risk` 产品化为以分析口径、地图与网格详情、风险证据为主线的桌面风险分析工作台，同时保持现有数据、路由、鉴权和 MapGIS WebClient 行为不变。

**Architecture:** 继续由 `src/views/RiskForecastView.vue` 负责页面状态编排和现有 ViewModel 的展示映射；页面不直接访问 Adapter、Repository、Store 或 MapGIS SDK。地图仍由 `ForecastMapPanel.vue` 组合现有 `MapGisWebClientRiskRuntime.vue`，详情、指标和统计组件只负责表现层分组与可读性。四个批次依次固化顶部口径、55/45 地图详情、风险证据、状态与回归，每个批次都必须通过用户人工审核后才进入下一批次。

**Tech Stack:** Vue 3、TypeScript、Vite、Pinia、Vue Router、Element Plus、Apache ECharts、MapGIS WebClient、Vitest、Vue Test Utils

**Spec:** `docs/superpowers/specs/2026-08-31-risk-analysis-workbench-design.md`

**Status:** 本计划已获用户确认并正在执行；风险分析页 UI、MapGIS 生命周期与风险证据的自动化验证已完成，当前停在最终 MANUAL REVIEW GATE D，等待用户手动截图审核。

## Global Constraints

- 目标页面为 `/risk`；首页继续承担城市综合态势总览，风险分析页承担完整模型分析工作台。
- 页面工作流固定为“选择分析口径 → 地图与网格研判 → 查看风险证据”。
- 主工作区验收目标严格为地图约 55%、详情约 45%；不得恢复 60/40、65/35 或 70/30。
- 仅优化桌面宽屏；本轮不优化移动端窄屏，只保留现有 `GridDetailDrawer` 窄屏兼容路径。
- 顶部工具栏按“空间范围 / 数据模式 / 操作”分组；保留区域、年份、季度、监测风险、历史重建、2026 风险展望、刷新、导出和既有三维风险链接。三维入口同时继续由左侧导航和全局搜索提供。
- 四项指标固定为“网格总数、平均 Rmax、最高 Rmax、Ⅱ–Ⅳ级网格”；删除无比较基准的上箭头和趋势装饰。
- 地图不重复渲染“空间风险分布”卡片标题；无标题内容时 `BaseMap` header 自然收起。地图固定按风险等级着色，Rmax 保留在指标、详情和证据中；风险格网、热点、POI、区县边界、图例、图层控制、复位、选择和详情联动均保留。
- 地图中央重复模式/来源浮层不恢复；必要的当前模式、范围、加载状态和来源只在地图标题区或明确状态区表达。
- 普通业务文字不低于 14px；图表坐标轴允许 12px；页面标题约 32px、区块标题约 20px、卡片标题约 18px、关键数字约 28px。
- 刷新数据是唯一青绿色主操作；导出是次级操作；不增加孤立蓝色按钮、过多胶囊、重阴影、装饰性英文或解释性废话。
- 不修改数据 Adapter、Repository、Store、schema、认证、路由、核心风险计算、首页专用组件、正式三维页 runtime、MapGIS 数据契约或数据字段。
- 风险页 `src/components/risk-forecast/MapGisWebClientRiskRuntime.vue` 保留 2026-09-01 B 复审记录的冷启动生命周期修正与 2026-09-05 的同层最新代历史记录；2026-09-06 B 复审改为每个新风险集合独立 `GeoJSONLayer`、先 `load()` 再由 `src/map/mapGisWebClientRuntime.ts` 在同一 `Map`/`MapView` 中按原索引原子替换，并在失败时回滚保留旧层。该 runtime 文件只新增通用业务层替换边界，不重建 MapView 或改变其他图层契约。
- 不改变监测风险、历史重建、2026 风险展望、风险等级/Rmax、导出字段、POI 数据语义、风险分类、趋势计算、Top 5 排序或三维入口路由；本页操作组、左侧导航和全局搜索均保留既有三维入口行为。
- 每个批次必须先写能表达当前契约的 RED 测试，运行并确认失败原因属于本批次目标，再做最小 GREEN；不得修改默认全局测试超时来掩盖失败。
- 本计划中的每条 npm 脚本命令都必须以 `fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend` 开头；不安装依赖。
- 不启动可见浏览器、不启动服务、不自动截图、不打开新窗口；每个 MANUAL REVIEW GATE 只列出用户手动截图的页面、状态、分辨率和路径，提交审核后立即停止等待。
- A、B、C 批次不包含 stage、commit 或 push。D 也只完成验证和审核交接；只有 D 完成、用户另行明确授权后，才可单独制定提交动作，不在本计划中自动提交。
- 所有执行批次开始和结束都要运行 `git status --short` 与 `git diff -- src/views/RiskForecastView.vue src/views/RiskForecastView.test.ts src/components/risk-forecast src/charts`；禁止 `git reset`、`git checkout`、`git clean`、覆盖写入或回滚既有改动。

---

## Scope Lock and File Map

### Existing implementation facts

- `RiskForecastView.vue` 当前加载三个资源：风险页、选中网格详情、GIS 场景上下文；`useAdapterResource` 已提供清空旧数据和请求编号竞态保护。
- 当前页面模板已有筛选、三种数据模式、刷新/导出/三维入口、四项指标、`ForecastMapPanel`、`GridDetailPanel`、风险等级分布、季度趋势和 Top 5；此前 Gate A 的移除工具栏三维入口记录由 2026-09-08 用户最新确认覆盖，本轮继续保留该链接。
- 现有 `RiskForecastPageVM.metrics` 在三个模式中均提供 `average-rmax` 与 `maximum-rmax`；`page.map.grids` 提供基础网格和可选 `riskLevel`，因此固定四指标只做页面展示映射，不改变 Adapter。
- `ForecastMapPanel` 当前公开 `select-grid`、图层切换和 `retry` 事件；地图展示固定为风险等级，Rmax 继续由页面指标、详情和证据承载。其子组件 runtime 已公开 `runtime-ready`、`runtime-error` 和 `select-grid`，但页面尚未把 runtime 错误桥接到地图状态。
- `GridDetailDrawer.vue` 是窄屏兼容路径。本轮不改其移动端布局或信息架构，只通过现有测试确认没有回归。

### Planned production files

Modify only these existing production files:

- `src/views/RiskForecastView.vue` — 页面分组、固定四指标展示映射、地图/详情比例、风险证据外层、GIS 状态传递；不新增请求或计算层。
- `src/components/risk-forecast/ForecastMapPanel.vue` — 地图标题壳、桌面地图高度、runtime/GIS 状态表现层桥接；保持现有事件契约。
- `src/components/risk-forecast/MapGisWebClientRiskRuntime.vue` — 执行空集合冷启动延迟初始化；不改变 MapGIS 图层和事件契约。
- `src/components/risk-forecast/ForecastMetricCard.vue` — 指标可读性、紧凑表面和无趋势装饰。
- `src/components/risk-forecast/GridDetailPanel.vue` — 关键结果优先的详情事实分组和内部滚动。
- `src/components/risk-forecast/ForecastTopRegions.vue` — 风险证据 Top 5 的标题、行密度、字号和来源标签表现。
- `src/charts/RiskLevelDistributionChart.vue` — 风险证据标题和去除重复说明，不改 ECharts 数据。
- `src/charts/ForecastTrendChart.vue` — 标题改为季度 Rmax 变化、去除重复说明，不改趋势数据和计算。

Create only these focused tests because no equivalent component tests currently exist:

- `src/components/risk-forecast/ForecastMetricCard.test.ts` — 指标标签/数值/单位和无趋势装饰。
- `src/components/risk-forecast/GridDetailPanel.test.ts` — 关键详情事实顺序、长字段滚动区和空状态。
- `src/components/risk-forecast/ForecastTopRegions.test.ts` — 五行 Top 5、来源标签和无重复 subtitle。
- `src/charts/RiskLevelDistributionChart.test.ts` — 风险等级构成标题、空说明和图表输入保持。
- `src/charts/ForecastTrendChart.test.ts` — 季度 Rmax 变化标题、数据模式 ARIA 语义和图表输入保持。

Modify these existing tests:

- `src/views/RiskForecastView.test.ts` — 保留当前 raw-source 展示合同，并逐步补充页面编排、固定指标、风险证据和状态集成测试。
- `src/components/risk-forecast/ForecastMapPanel.test.ts` — 地图标题、标题状态、560px 桌面视口、GIS/runtime 状态桥接和复位行为。
- `src/components/risk-forecast/ForecastMapPanel.gridSelection.test.ts` — 继续锁定 `select-grid` 只转发一次。
- `src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts` — 追加空集合冷启动、首个非空集合延迟创建和后续同层更新的生命周期合同。
- `src/map/mapGisWebClientRiskLayerAdapter.test.ts` — 覆盖风险模式属性/颜色提交，以及同一 GeoJSONLayer 的乱序异步更新不得由旧源覆盖新源。
- `src/map/mapGisRiskRuntimeModel.test.ts` — 覆盖 monitoring、historical-reconstruction、future-outlook 的运行时风险属性映射。
- `src/views/RiskForecastView.filtering.integration.test.ts` — 以真实 `RiskForecastView → ForecastMapPanel` 编排和可观测运行时边界验证区域/季度/数据模式筛选无需手动刷新即可提交新风险格网集合。

Read-only regression files; do not modify them in this plan, except the explicitly recorded B lifecycle, GeoJSON refresh and 2026-09-06 atomic replacement corrections:

- `src/map/mapGisWebClientRiskLayerAdapter.ts` — 仅允许最新代 refresh 保护。
- `src/map/mapGisWebClientRiskLayerAdapter.test.ts` — 仅允许模式属性/颜色与乱序 reload 测试。
- `src/map/mapGisWebClientRuntime.ts` — 仅允许本计划 2026-09-06 B 修正所需的 `replaceOperationalLayer`，以及 2026-09-07 辅助图层组所需的 `replaceOperationalLayers`；两者都只在同一 Map/MapView 内做已加载业务层原索引替换与失败回滚。
- `src/adapters/processedRiskMapper.ts`
- `src/adapters/processedRiskMapper.test.ts`
- `src/composables/useAdapterResource.ts`
- `src/composables/useAdapterResource.test.ts`
- `src/components/map/GridDetailDrawer.vue`
- `src/components/map/BaseMap.vue`
- `src/components/map/MapLegend.vue`
- `src/components/map/MapToolbar.vue`
- `src/components/map/LayerPanel.vue`
- `src/components/map/MapStatus.vue`
- `src/types/viewModels/common.ts`
- `src/types/viewModels/map.ts`
- `src/types/viewModels/riskForecast.ts`
- `src/types/viewModels/riskScene.ts`

### Protected working-tree snapshot

At plan start, the working tree already contains the following user changes and untracked assets. Every execution batch must preserve them byte-for-byte unless the user separately authorizes another task:

Tracked modifications:

- `.gitignore`
- `src/components/risk-scene/MapGisRiskSceneRuntime.test.ts`
- `src/components/risk-scene/MapGisRiskSceneRuntime.vue`
- `src/config/mapGisRuntime.test.ts`
- `src/config/mapGisRuntime.ts`
- `src/map/mapGisMapboxRuntime.ts`
- `src/map/mapGisRiskRuntimeModel.ts`

Untracked existing assets and directories:

- `.impeccable/critique/2026-08-29T17-16-50Z__docs-qa-evidence-manual-review.md`
- `docs/qa-evidence/change_manualreview/homepage-role-separation.png`
- `docs/qa-evidence/change_manualreview/risk-analysis-current.png`
- `docs/superpowers/specs/2026-08-31-risk-analysis-workbench-design.md`
- `mapgis-cesium-probe.html`
- `src/probes/mapGisCesiumProbe.css`
- `src/probes/mapGisCesiumProbe.d.ts`
- `src/probes/mapGisCesiumProbeMain.ts`
- `src/probes/mapGisCesiumRuntime.test.ts`
- `src/probes/mapGisCesiumRuntime.ts`
- the existing `tmp/` browser-acceptance files and screenshots

The only new file authorized by this plan is this plan document. No protected path may appear in a production/test diff for the risk workbench.

### Cross-task interfaces

The following interfaces are the only new presentation interfaces permitted by the plan. They are local to the named files unless explicitly stated otherwise.

1. `RiskForecastView.vue` keeps the existing `RiskForecastPageVM` input and creates a local computed `analysisMetrics: RiskMetricVM[]`. It emits no new public event. Its four output entries, in order, are:

   ```ts
   {
     id: 'grid-count' | 'average-rmax' | 'maximum-rmax' | 'risk-level-2-to-4-count'
     label: '网格总数' | '平均 Rmax' | '最高 Rmax' | 'Ⅱ–Ⅳ级网格'
     value: string
     unit?: '个'
     tone: 'primary' | 'danger' | 'warning'
     icon: 'monitoring' | 'average' | 'maximum' | 'high-risk'
   }
   ```

`grid-count` reads `page.map.grids.length`; `risk-level-2-to-4-count` counts only existing `riskLevel` values 2, 3 and 4; the two Rmax values read the existing `page.metrics` entries with IDs `average-rmax` and `maximum-rmax`. If either Rmax entry is absent in the real VM fixture, stop before GREEN and report instead of changing the data layer.

2. `ForecastMapPanel.vue` keeps the current presentation props `{ map, dataMode, selectedGridId, gisContext?, layerVisibility?, auxiliaryStatus? }` and emits `retry: []`, `select-grid: [gridId: string]`, `toggle-layer`, and `change-layer-opacity`. The map presentation is fixed to risk level; it does not expose a `displayMode` prop or `update:displayMode` event, and it does not render a title-context subtitle.

3. `RiskForecastView.vue` creates `gisMapStatus: MapStatusVM | null` from the existing GIS resource refs `status`, `message`, and `source`. It returns `null` for `idle` and `ready`; for `loading`, `empty`, `error`, or `offline`, it returns a Chinese title/description, preserves the existing source kind, and sets `retryable` according to the existing resource state. No new request type is introduced.

4. `GridDetailPanel.vue` keeps `detail: GridDetailVM | null`. Its local helpers have these exact signatures and do not mutate input:

   ```ts
   function findDetailItem(groups: readonly DetailGroupVM[], id: string): DetailItemVM | undefined
   function getPrimaryDetailFacts(detail: GridDetailVM | null): DetailItemVM[]
   function getSecondaryDetailGroups(detail: GridDetailVM | null): DetailGroupVM[]
   ```

   Primary IDs are exactly `grid-id`, `district`, `year`, `quarter`, `risk-level`, and `rmax`. Secondary groups retain all other existing items and order.

5. `ForecastTrendChart.vue` changes its prop contract only from `{ points, contextLabel, dataMode }` to `{ points, dataMode }`; `points` and `dataMode` types remain `RiskTrendPointVM[]` and `RiskDataModeVM`. `ForecastTopRegions.vue` changes from `{ regions, title, subtitle }` to `{ regions, title }`. `RiskLevelDistributionChart.vue` keeps `{ items, dataMode }`. No chart data mapper changes.

---

## Task 0: Preflight and Scope Lock

**Batch:** preparation only; no visible UI changes and no manual-review gate.

**Files:**

- Read: `AGENTS.md`
- Read: `docs/superpowers/specs/2026-08-31-risk-analysis-workbench-design.md`
- Read: `docs/superpowers/specs/2026-08-29-mospulse-ui-productization-design.md`
- Read: `docs/superpowers/plans/2026-08-29-mospulse-ui-productization-plan.md`
- Read: `docs/superpowers/specs/2026-08-30-homepage-risk-role-separation-design.md`
- Read: `docs/superpowers/plans/2026-08-30-homepage-risk-role-separation-plan.md`
- Read: all files in the read-only regression list above

**Interfaces:**

- Consumes: current `HEAD`, current index, working tree and the File Map.
- Produces: a terminal snapshot used only to compare batch boundaries; no new source interface.

- [x] **Step 1: Record branch, HEAD, status, tracked diff and untracked list**

Run from `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend`:

```powershell
git status --short --untracked-files=all
git branch --show-current
git rev-parse HEAD
git diff --stat
git diff --name-only
git ls-files --others --exclude-standard
```

Expected: the protected snapshot above is present, and no risk-workbench production/test file has a pre-existing unlisted diff. Do not use `git add`, `git reset`, `git checkout` or `git clean`.

- [x] **Step 2: Confirm the baseline screenshot is read-only evidence**

Verify the existing file without copying or moving it:

```powershell
Get-Item -LiteralPath 'docs/qa-evidence/change_manualreview/risk-analysis-current.png' | Select-Object FullName,Length
```

Expected: a readable existing PNG. Treat it as a full-page long screenshot, not a single viewport; do not infer a duplicate sidebar from vertical continuation or stitching artifacts.

- [x] **Step 3: Confirm the real risk-page boundary before editing**

Read and record the current imports and usages in `RiskForecastView.vue`, `ForecastMapPanel.vue`, `MapGisWebClientRiskRuntime.vue`, `processedRiskMapper.ts`, and their tests. Confirm that the planned changes remain presentation-only and that the formal 3D scene files are not imported by `/risk`.

Expected: no Adapter, Repository, Store, schema, route, auth, core risk calculation, Cesium, MapboxGL scene, or MapGIS runtime implementation change is needed for Tasks 1–4.

- [x] **Step 4: Recheck the boundary before the first code batch**

Run:

```powershell
git status --short --untracked-files=all
git diff -- src/views/RiskForecastView.vue src/components/risk-forecast src/charts
```

Expected: only the protected pre-existing state is present; no production or test file from the File Map has been changed by preflight.

---

## Task 1: Batch A — Top Controls and Four Metrics

**Files:**

- Modify: `src/views/RiskForecastView.vue`
- Modify: `src/views/RiskForecastView.test.ts`
- Modify: `src/components/risk-forecast/ForecastMetricCard.vue`
- Create: `src/components/risk-forecast/ForecastMetricCard.test.ts`

**Interfaces:**

- Consumes: existing `RiskForecastPageVM`, `RiskMetricVM`, `RiskDataModeVM`, `RiskDisplayModeVM`, spatial store and the existing three mode buttons.
- Produces: stable toolbar group landmarks and `analysisMetrics: RiskMetricVM[]`; no changed request or route interface.

Batch A begins immediately after Task 0 Step 4's status/diff snapshot; take no other file action between that snapshot and the RED test edit.

- [x] **Step 1: Add RED assertions for the toolbar groups and fixed metrics**

Extend `src/views/RiskForecastView.test.ts` while preserving all current raw-source assertions. Add this exact contract test:

```ts
it('按空间范围、数据模式、操作分组并使用四项工作台指标', () => {
  expect(template).toContain('data-risk-toolbar-group="scope"')
  expect(template).toContain('data-risk-toolbar-group="data-mode"')
  expect(template).toContain('data-risk-toolbar-group="actions"')
  expect(template).toContain('网格总数')
  expect(template).toContain('平均 Rmax')
  expect(template).toContain('最高 Rmax')
  expect(template).toContain('Ⅱ–Ⅳ级网格')
  expect(template).not.toContain('v-for="metric in page.metrics"')
  expect(template).not.toMatch(/↑|上升|下降|环比/u)
})
```

Create `ForecastMetricCard.test.ts` with the existing `RiskMetricVM` type and this exact behavior contract:

```ts
const metric: RiskMetricVM = {
  id: 'grid-count',
  label: '网格总数',
  value: '7866',
  unit: '个',
  tone: 'primary',
  icon: 'monitoring',
}

it('只展示指标标签、关键数字和单位，不渲染趋势装饰', () => {
  const wrapper = mount(ForecastMetricCard, { props: { metric } })
  expect(wrapper.get('[data-metric-label]').text()).toBe('网格总数')
  expect(wrapper.get('[data-metric-value]').text()).toContain('7866')
  expect(wrapper.get('[data-metric-unit]').text()).toBe('个')
  expect(wrapper.find('[data-metric-change]').exists()).toBe(false)
  expect(wrapper.find('[data-metric-arrow]').exists()).toBe(false)
})
```

- [x] **Step 2: Run the RED tests and verify only the intended contract is missing**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMetricCard.test.ts
```

Expected: FAIL because the current template does not expose the three toolbar group landmarks or the fixed metric labels, and the current metric component does not expose the new stable test attributes. Existing risk-page raw-source assertions remain green. If the failure includes an Adapter/data-shape error, stop and report before implementation.

- [x] **Step 3: Implement the fixed metric presentation mapping**

In `RiskForecastView.vue`, add the local computed `analysisMetrics` immediately after the existing `map` computed. Use the existing page/map VM only:

```ts
const analysisMetrics = computed<RiskMetricVM[]>(() => {
  const currentPage = page.value
  if (!currentPage) return []

  const existingMetrics = new Map(currentPage.metrics.map((metric) => [metric.id, metric]))
  const averageRmax = existingMetrics.get('average-rmax')
  const maximumRmax = existingMetrics.get('maximum-rmax')
  if (!averageRmax || !maximumRmax) {
    throw new Error('风险分析页面缺少平均或最高 Rmax 指标')
  }

  const levelTwoToFourCount = currentPage.map.grids.filter(
    (grid) => grid.riskLevel !== undefined && grid.riskLevel >= 2 && grid.riskLevel <= 4,
  ).length

  return [
    { id: 'grid-count', label: '网格总数', value: String(currentPage.map.grids.length), unit: '个', tone: 'primary', icon: 'monitoring' },
    { id: 'average-rmax', label: '平均 Rmax', value: averageRmax.value, tone: 'primary', icon: 'average' },
    { id: 'maximum-rmax', label: '最高 Rmax', value: maximumRmax.value, tone: 'warning', icon: 'maximum' },
    { id: 'risk-level-2-to-4-count', label: 'Ⅱ–Ⅳ级网格', value: String(levelTwoToFourCount), unit: '个', tone: 'danger', icon: 'high-risk' },
  ]
})
```

Do not add fields to `RiskForecastPageVM`, change mapper calculations, or replace missing values with zero. The precondition failure above is a stop-and-report condition during execution, not a user-facing fallback.

Define the page-only data-mode label next to `analysisMetrics`; it is used by the map title context and the evidence heading without changing any request parameter:

```ts
const dataModeLabel = computed(() => ({
  monitoring: '监测风险',
  'historical-reconstruction': '历史重建',
  'future-outlook': '2026 风险展望',
}[dataMode.value]))
```

- [x] **Step 4: Implement the three toolbar groups and metric row**

In `RiskForecastView.vue`, keep the current select models, option loops and handlers, and apply these exact wrapper edits:

- Inside the existing `.risk-toolbar__filters`, wrap the current region/year/quarter `el-select` nodes in `<div class="risk-toolbar__group" data-risk-toolbar-group="scope" aria-label="空间范围">`; insert the visible labels `区域`, `年份`, `季度` immediately before their corresponding selects; add `data-risk-quarter-select` to the quarter select.
- Wrap the current `.result-mode` node and its three existing buttons in `<div class="risk-toolbar__group" data-risk-toolbar-group="data-mode" aria-label="数据模式">`; retain the button texts and `selectDataMode` handlers byte-for-byte.
- Wrap the current `.risk-toolbar__actions` node in `<div class="risk-toolbar__group" data-risk-toolbar-group="actions" aria-label="操作">`; retain `refreshData`, `exportResult`, the existing `RouterLink` for `三维风险` and all existing disabled/loading bindings. Keep `sceneRoute()` and its page-only style so the existing `/scene` spatial-context link remains available; do not change the route or global navigation.

The resulting three wrapper attributes must be exactly `data-risk-toolbar-group="scope"`, `data-risk-toolbar-group="data-mode"` and `data-risk-toolbar-group="actions"`. In the existing scoped styles, make each group a compact flex row with a consistent gap; add a stable separator modifier to the data-mode and actions groups using a 1px light left border and about 16–20px left spacing on desktop; keep selectors, data-mode buttons and actions around 40px high; set `.risk-toolbar__label` and ordinary control text to at least 14px; keep `刷新数据` on the existing MosPulse teal primary style, export secondary, and `三维风险` as a secondary link. Do not create a second toolbar or copy any select, button or option.

Change only the metrics loop to `v-for="metric in analysisMetrics"`, add `data-risk-metric-id="metric.id"` on the metric component wrapper or metric component root, and add the stable `data-risk-quarter-select` attribute to the existing quarter `el-select`. Keep `v-if="page"`, the existing loading disabled rules, mode normalization, export handler, `/scene` route, and selected-grid watchers intact.

- [x] **Step 5: Make `ForecastMetricCard.vue` compact and readable**

Keep the `metric: RiskMetricVM` prop and tone class. Add stable attributes to the existing elements:

```vue
<span data-metric-label>{{ metric.label }}</span>
<strong data-metric-value>{{ metric.value }}</strong>
<em v-if="metric.unit" data-metric-unit>{{ metric.unit }}</em>
```

Use a 62–72px minimum-height surface, approximately 28px for the key number, and at least 14px for the label and unit. Do not add an arrow, change badge, trend computation, or new card action.

- [x] **Step 6: Verify Batch A before manual review**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMetricCard.test.ts
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run type-check
git diff --check
git status --short --untracked-files=all
git diff -- src/views/RiskForecastView.vue src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMetricCard.vue src/components/risk-forecast/ForecastMetricCard.test.ts
```

Expected: focused tests and type-check PASS; diff check PASS; only Task 1 files from the File Map are new/modified in addition to the protected baseline. Do not stage or commit.

- [x] **Step 7: MANUAL REVIEW GATE A — stop after submitting the handoff**

Tell the user to manually inspect and save:

- Page: `/risk`
- State: 广州 / 2025 / Q3 / default ready; switch once through 监测风险、历史重建、2026 风险展望 to verify stable labels.
- Resolution: 1440×900; optionally repeat 1366×768 for horizontal overflow.
- Focus: title-row toolbar with three groups and light separators, inline 区域/年份/季度 labels, refresh as the only primary action, export and the existing 三维风险 link as secondary actions, three-dimensional analysis still reachable from the toolbar/left navigation/global search, four metric labels/order, no arrows, no unexplained microcopy.
- Manual screenshot path: `docs/qa-evidence/change_manualreview/risk-analysis-A-toolbar-metrics.png`

Submit the automated results and this checklist, then stop with: `等待人工审核 A；未通过前不会进入 B。` Do not open a browser or continue work until the user explicitly confirms the A gate.

**2026-09-01 Gate A 复审修正记录：** 用户要求三组工具栏仍共用一个外框，但数据模式与操作组之间增加轻量竖向分隔和适当间距；同时删除风险分析页工具栏中的“三维风险”重复入口。三维能力继续由左侧导航和全局搜索进入，未删除 `/scene` 路由或三维页面。

**2026-09-01 Gate A 批准记录：** 用户以文字回复“ok下一个”批准进入 Batch B；未保存或新增 A 截图文件，不虚构截图证据。

---

## Task 2: Batch B — Map and Detail 55/45 Workbench

**Files:**

- Modify: `src/views/RiskForecastView.vue`
- Modify: `src/components/risk-forecast/ForecastMapPanel.vue`
- Modify: `src/components/risk-forecast/ForecastMapPanel.test.ts`
- Modify: `src/components/risk-forecast/ForecastMapPanel.gridSelection.test.ts` only if stable selectors need updating; preserve its single-event assertion.
- Modify: `src/components/risk-forecast/GridDetailPanel.vue`
- Create: `src/components/risk-forecast/GridDetailPanel.test.ts`

**Interfaces:**

- Consumes: existing `MapViewModel`, `RiskScenePageVM`, `GridDetailVM`, `MapStatusVM`, MapGIS runtime props/events and current detail groups.
- Produces: `ForecastMapPanel` title/context presentation and a detail panel with primary facts first; runtime/map data and event payloads remain unchanged.

- [x] **Step 1: Recheck the worktree before Batch B**

Run:

```powershell
git status --short --untracked-files=all
git diff -- src/views/RiskForecastView.vue src/components/risk-forecast/ForecastMapPanel.vue src/components/risk-forecast/GridDetailPanel.vue
```

Expected: Task 1 changes are present, protected paths are unchanged, and no Task 2 file has an unrelated diff.

- [x] **Step 2: Add RED tests for the map title, height and 55/45 contract**

Update the `BaseMap` stub in `ForecastMapPanel.test.ts` so it exposes received props:

```ts
BaseMap: {
  props: ['title', 'subtitle', 'minHeight', 'status'],
  template: '<section data-base-map :data-title="title" :data-subtitle="subtitle" :data-min-height="minHeight"><slot name="header-actions" /><slot /><slot name="legend" /><slot name="toolbar" /><slot name="layers" /><slot name="overlay" /></section>',
},
```

Add these assertions to the existing map panel test:

```ts
expect(wrapper.get('[data-base-map]').attributes('data-title')).toBeUndefined()
expect(wrapper.find('[data-base-map-header]').exists()).toBe(false)
expect(wrapper.get('[data-base-map]').attributes('data-min-height')).toBe('560px')
expect(wrapper.find('[data-map-central-mode-notice]').exists()).toBe(false)
```

Add a source assertion to `RiskForecastView.test.ts`:

```ts
expect(riskViewSource).toContain('grid-template-columns: minmax(0, 3fr) minmax(0, 2fr)')
```

Create `GridDetailPanel.test.ts` with a complete `GridDetailVM` fixture containing the existing IDs `grid-id`, `district`, `year`, `quarter`, `risk-level`, `rmax`, `temperature`, and `population-count`. Assert:

```ts
expect(wrapper.findAll('[data-primary-detail-fact]').map((node) => node.text())).toEqual([
  expect.stringContaining('网格编号'),
  expect.stringContaining('所属区县'),
  expect.stringContaining('年份'),
  expect.stringContaining('季度'),
  expect.stringContaining('风险等级'),
  expect.stringContaining('Rmax'),
])
expect(wrapper.find('[data-secondary-detail-group="climate"]').exists()).toBe(true)
expect(wrapper.find('[data-primary-detail-fact="rmax"]').exists()).toBe(true)
```

Also add the existing null-detail assertion:

```ts
expect(mount(GridDetailPanel, { props: { detail: null } }).text()).toContain('当前时间片没有可选网格')
```

- [x] **Step 3: Run the RED tests and verify the failures are presentation-only**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMapPanel.test.ts src/components/risk-forecast/ForecastMapPanel.gridSelection.test.ts src/components/risk-forecast/GridDetailPanel.test.ts
```

Expected: FAIL on the old mode-specific map title/430px height, the old 1fr/318px layout, and missing primary-detail attributes. Existing grid selection forwarding and runtime-independent tests remain green. If the failure indicates an event payload or data contract change, stop and report.

- [x] **Step 4: Implement the fixed risk-level map surface without a duplicate title**

In `ForecastMapPanel.vue`:

- Keep the current props/events, with the map presentation fixed to risk level and no `displayMode` two-way contract.
- Do not pass a duplicate card title to `BaseMap`; its conditional header must naturally collapse when there is no title, subtitle or header action. Keep the existing `MapStatus`/runtime status surface; do not add a title-context subtitle.
- Keep legend, layers, reset, risk grid, hotspot, POI, district boundaries and `select-grid` forwarding unchanged; Rmax remains in page metrics, detail and evidence.
- Do not add a central mode/source overlay.

`BaseMap` remains the sole map surface; do not force an empty heading and do not make `ForecastMapPanel` access any data Adapter or Store.

- [x] **Step 5: Implement the 55/45 desktop layout without new mobile design**

In `RiskForecastView.vue`, change only the desktop `.map-layout` base declaration to:

```css
.map-layout {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: stretch;
  gap: var(--space-3);
}
```

Keep the existing `@media (max-width: 1080px)` stacking behavior as the compatibility path; do not add a new narrow-screen layout. Pass the existing page data without changing the query:

```vue
<ForecastMapPanel
  :map="map"
  :data-mode="dataMode"
  :gis-context="gisContext"
  :layer-visibility="layerVisibility"
  :selected-grid-id="selectedGridId"
  @select-grid="selectGrid"
  @toggle-layer="toggleLayer"
  @retry="refreshData"
/>
```

Use `560px` as the desktop map minimum height and align the desktop detail panel to the same row height. Preserve internal detail scrolling rather than hiding fields or adding a second drawer on desktop.

Do not pass `auxiliaryStatus` in this batch; the GIS status bridge is added only in Batch D after its RED integration test. Do not reintroduce a map title context label or a display-mode binding.

- [x] **Step 6: Reorder `GridDetailPanel.vue` using local presentation helpers**

Change the component to retain `props.detail` and implement the exact helper signatures in the Interfaces section. Render a stable primary fact block immediately below the existing grid identity:

```vue
<dl class="grid-detail__primary-facts" aria-label="网格关键结果">
  <div
    v-for="item in primaryFacts"
    :key="item.id"
    :data-primary-detail-fact="item.id"
  >
    <dt>{{ item.label }}</dt>
    <dd :class="{ numeric: true, 'numeric--strong': item.emphasis }">
      {{ item.value }}<small v-if="item.unit">{{ item.unit }}</small>
    </dd>
  </div>
</dl>
```

Render `secondaryGroups` after that block, preserving all non-primary items, their group IDs and their order. Add `:data-secondary-detail-group="group.id"` to each secondary section. Keep the current no-detail empty state exactly, keep internal scroll, and do not alter `GridDetailDrawer.vue`.

Use approximately 18px for the detail title, 14px for ordinary labels/values, and approximately 28px for the emphasized Rmax value. Do not delete `grid_id`, source, reconstruction method, climate, static snapshot, street-view or POI facts.

- [x] **Step 7: Verify Batch B behavior and lifecycle regressions**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMapPanel.test.ts src/components/risk-forecast/ForecastMapPanel.gridSelection.test.ts src/components/risk-forecast/GridDetailPanel.test.ts src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts src/map/mapGisWebClientRiskLayerAdapter.test.ts
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/map/mapGisRiskRuntimeModel.test.ts src/adapters/processedRiskMapper.test.ts src/utils/riskForecastMode.test.ts
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run type-check
git diff --check
git status --short --untracked-files=all
```

Expected: all listed tests and type-check PASS; runtime tests prove both non-empty initial creation and empty-to-non-empty cold-start creation, one runtime instance, layer update, selection, POI, resize and destroy; risk-layer adapter tests additionally prove mode-specific properties/colors reach the same layer and an older asynchronous load cannot refresh over a newer one. Do not run a browser or detector in this batch, and do not stage/commit.

- [ ] **Step 8: MANUAL REVIEW GATE B — stop after submitting the handoff**

Tell the user to manually inspect and save:

- Page: `/risk`
- State: 从首页客户端导航进入 `/risk`，以及直接刷新 `/risk` 各验证一次；两条路径均为广州 / 2025 / Q3 / ready，地图完整；点击一个有效风险网格并保持其详情可见。
- Resolution: 1440×900 and 1366×768.
- Focus: map about 55%, detail about 45%, complete Guangzhou north/south extent, no duplicate “空间风险分布” title or empty header shell, legend/layer/reset safe areas, selected grid, primary detail facts above internal scroll, no central duplicate mode/source notice or title subtitle, POI/district context still readable, and all three data-mode buttons visibly update the same map grid source without stale prior colors.
- Manual screenshot path: `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`

Submit the automated results and stop with: `等待人工审核 B；未通过前不会进入 C。` Do not continue after the user submits review; wait for explicit approval.

**2026-09-01 B 复审修正记录（当前仍未通过人工审核）：** 用户报告直接刷新 `/risk` 时风险格网缺失，而从首页客户端导航进入时可见。源码核对确认两条路径最终都执行 `RiskForecastView` 的 `[selectedRegionId, selectedQuarterId, dataMode]` immediate `loadRiskPage`；删除地图 `displayMode` 控件没有移除该初始加载。直接刷新时 `page` 先为空，`ForecastMapPanel` 先传入空 `gridCollection`，原 wrapper 随即创建 WebClient Runtime/业务图层，后续首个非空集合只能进入异步同层更新路径，现有测试未覆盖该冷启动时序。

- [x] **RED：** 在 `MapGisWebClientRiskRuntime.test.ts` 锁定空集合挂载时不应创建 Runtime/业务图层、首个非空集合到达后才创建，以及后续集合变化只更新同一风险层；旧实现按预期在“空集合仍创建 Runtime”断言失败。
- [x] **GREEN：** `MapGisWebClientRiskRuntime.vue` 延迟创建风险页 WebClient Runtime 至首个非空风险网格集合；后续筛选、清空和恢复保留同一 Runtime/图层，工具、点击、POI、resize、destroy 和底层 MapGIS 数据契约不变。未修改 Adapter、Repository、Store、schema、路由、鉴权、底层 WebClient Runtime 或 Cesium/三维页文件。
- [x] **验证：** 组件生命周期测试 14/14 通过；B 六文件定向批次 6/6 文件、47/47 测试通过；`type-check` 通过；`git diff --check` 通过。无浏览器、截图或 detector 操作。
- [ ] **人工复核：** 必须分别直接刷新 `/risk` 和从首页客户端导航进入 `/risk`，确认两条路径均显示完整非空风险格网后，才可勾选本 Gate B。

**2026-09-05 B 复审修正记录（当前仍未通过人工审核）：** 用户进一步反馈地图卡片标题“空间风险分布”重复，以及切换监测风险、历史重建、2026 风险展望后地图格网视觉似乎不变。本次先完成调用链和正式资产核对：三个按钮值、`normalizeRiskModeQuarterId`（展望把 2025-Q3 归一到 2026-Q3）、`loadRiskForecast` 查询、`resolveMapViewModel`、`createRiskForecastGridCollection` 和 Runtime props 均保持模式传递。正式资产同一 `R084_C061` 在 2025 Q3 监测/历史重建均为 0.950、Ⅰ级、`#63b8a5`，2026 Q3 展望为 1.698、Ⅱ级、`#e1c758`；全量交集监测→展望有 588 个等级/颜色差异，历史→展望有 2,355 个差异，mapper 不是恒定输出点。

- [x] **RED：** `ForecastMapPanel.test.ts` 先锁定无 `title` 时 BaseMap header 不存在；`mapGisWebClientRiskLayerAdapter.test.ts` 以模式 A/B 的不同风险属性和乱序 `load()` 完成顺序复现旧 A 晚于新 B 完成后覆盖最终渲染源。旧实现按预期在两个断言失败。
- [x] **GREEN：** `ForecastMapPanel.vue` 移除重复标题绑定，复用 `BaseMap` 的条件 header，使无标题壳自然收起；`mapGisWebClientRiskLayerAdapter.ts` 为每个 `GeoJSONLayer` 增加 `WeakMap` 更新代数，只有最新代允许 `refresh()`，不重建层或 Runtime，不改变风险数据/颜色计算。
- [x] **辅助验证：** `mapGisRiskRuntimeModel.test.ts` 锁定 monitoring、historical-reconstruction、future-outlook 的风险等级、颜色和来源属性进入运行时集合；`riskForecastMode.test.ts` 保留模式年份/季度规范化覆盖；正式数据资产的三模式对比结果如上记录。
- [x] **验证：** 标题/图层 adapter 定向批次 2 个文件、24/24 测试通过；模式模型、mapper、季度规范化补充批次 5 个文件、51/51 测试通过；最终 B 定向批次 9 个文件、75/75 测试通过；`type-check`、独立 `build-only` 生产构建和 `git diff --check` 均通过。补跑正式 `npm run build` 自然完成并退出 0：`prebuild` 的 7 个正式数据准备阶段输出原有数据统计，随后 type-check 与 Vite build 均成功；构建前后未出现 `public`、`src/generated` 或 `scripts` 路径差异。无浏览器、截图或 detector 操作。
- [ ] **人工复核：** 需重新检查 `/risk` 的 2025 Q3 ready：标题壳收起；依次点击三个数据模式，确认同一网格/多网格的风险等级颜色和完整网格范围随模式更新，且快速切换后最终画面不回到旧模式；验证图例、地图工具、详情、区县/POI上下文与 55/45 布局不回归。截图仍保存为 `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`。

**2026-09-05 B 二次复审记录（当前仍未通过人工审核）：** 用户复测确认风险格网仍只有点击“刷新数据”才可见地更新，前一版仅以更新代数阻止旧 `refresh()` 的修正不足。系统化调试先验证页面编排：`RiskForecastView` 的区域/季度/数据模式 watcher、`useAdapterResource`、`resolveMapViewModel`、`ForecastMapPanel` 和 `createRiskForecastGridCollection` 均在不点击刷新时提交新的运行时集合；新增 `src/views/RiskForecastView.filtering.integration.test.ts` 使用真实 `ForecastMapPanel` 与可观测 runtime 边界锁定该证据。

- [x] **RED：** 在 `mapGisWebClientRiskLayerAdapter.test.ts` 用“非空 A → 空集合 → 非空 B”复现 MapGIS SDK 的 pending `load()` 复用：第二次更新期间底层仍返回首个 Promise，旧实现的最新代回调会把已加载的空集合作为最终可见源；测试按预期失败。
- [x] **GREEN：** `reloadGeoJsonLayer` 改为每个 `GeoJSONLayer` 一个 `WeakMap` 状态和串行排空循环：更新时立即记录最新集合并更新 layer 状态；已有 load 完成后若 generation 变化，重新以最新集合启动一次真实 `load()`，只有最新 load 完成才调用 `refresh()`。不重建图层、Runtime 或 MapView，不修改数据字段、请求契约、选择、POI、显隐和销毁行为。
- [x] **验证：** 页面到地图面板集成测试 1/1、风险页/地图面板/运行时包装/图层 adapter/运行时模型定向批次 6 个文件、62/62 测试通过；此前 B 冷启动和模式属性测试继续通过。完整 type-check、正式 build 与 rapid-switch 相关验证将在本次修正完成后统一记录；未启动浏览器、服务、截图或 detector。
- [ ] **人工复核：** 需重新检查 `/risk` 的区域、季度和三个数据模式自动切换，确认无需点击“刷新数据”即可看到同一风险图层的最终新颜色/等级；并验证快速切换、手动刷新、直接刷新冷启动、图例、工具、详情、POI/区县上下文与 55/45 布局不回归。截图仍保存为 `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`。

**2026-09-06 B 三次复审修正记录（当前仍未通过人工审核）：** 用户进一步确认同层 `GeoJSONLayer` 的串行 reload 在实际 MapGIS 显示链路中仍可能保留旧画面，因此本次批准改为风险图层实例级原子替换。新集合会创建独立 URL、renderer 和 `GeoJSONLayer`，先在地图外完成 `load()`；仅最新代 ready 后，才在同一 `Map`/`MapView` 中按原索引移除旧风险层、加入新层并销毁旧层。旧层在新层 ready 前保持可见，load/replace 失败保留旧层并发出 runtime-error，过期代只销毁未挂载层；其他业务图层、相机、底图、选择、POI、区县/热点、显隐、图层顺序和 hitTest 不变，最终最多一个风险业务层。

- [x] **RED：** `mapGisWebClientRuntime.test.ts` 先断言原子替换边界不存在，`MapGisWebClientRiskRuntime.test.ts` 先断言新集合应独立创建并调用新层 `load()`；旧实现按预期分别因缺少 `replaceOperationalLayer` 与未调用新层 `load()` 失败。
- [x] **GREEN：** `mapGisWebClientRuntime.ts` 新增同一 Map 的按原索引替换与 add 失败回滚；`MapGisWebClientRiskRuntime.vue` 以 generation 排空最新集合，独立加载新层后再替换旧层，失败保留旧层，过期 detached layer 及时销毁，并保持既有 runtime 生命周期与交互契约。
- [x] **补充 RED/GREEN：** 新增“新风险图层加载期间旧图层仍可命中”的时序测试；旧实现因命中校验读取尚未挂载的新集合按预期失败，随后以当前实际挂载层对应的集合修正，确保旧层保留期间点击和选中契约不短暂丢失。
- [x] **验证：** 原子替换/风险 wrapper/adapter 定向批次 3 个文件、49/49 测试通过；风险页 B 相关批次 12 个文件、91/91 测试通过；完整单测 96 个文件、475/475 测试通过；`type-check`、`build-only`（Vite 生产构建）和 `git diff --check` 通过。未运行完整 `npm run build`，避免重复已知的串行 `prebuild` 数据准备窗口。无截图或可见浏览器；headless 页面检查尝试因 browse daemon Windows ACL/并发启动锁超时，未取得新的页面序列证据。
- [ ] **人工复核：** 需在 `/risk` 直接刷新及从首页导航进入后，检查广州 / 2025 / Q3 ready、监测/历史/2026 展望切换、快速 Q3→Q4→Q2→Q3、空集合恢复和失败提示；确认同一地图/相机下无旧格网残留、无重复风险层，选中网格/详情、POI/区县/热点、图例/工具/导出与 55/45 布局不回归。截图保存为 `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`。

**2026-09-06 B 四次复审修正记录（当前仍未通过人工审核）：** 用户提供的独立真实无窗口 Chrome 复测发现，固定 `mosquito-risk-grids` ID 在 MapGIS WebClient 内部 Mapbox source 尚未同步释放时会触发 `There is already a source with this ID`。源码核对确认风险层 ID 只在风险适配器生成、wrapper 命中逻辑仍接受固定 ID 兜底，原子替换仍是先移除旧层再加入新层。本次收敛为带业务前缀的实例唯一 ID、先加后删和对象身份命中。

- [x] **RED：** `mapGisWebClientRuntime.test.ts` 的 fake Map 保留已注册 source；重复 source ID 的 `add` 按真实边界抛出 duplicate source，新增断言锁定先加新层再删旧层和旧层移除失败回滚；`mapGisWebClientRiskLayerAdapter.test.ts` 锁定连续风险层 ID 必须唯一；`MapGisWebClientRiskRuntime.test.ts` 锁定固定旧 ID 的陈旧 layer 对象不得触发选中。旧实现按预期 5 项失败。
- [x] **GREEN：** `createRiskGridLayer` 生成 `mosquito-risk-grids-<sequence>` 唯一内部 ID；`replaceOperationalLayer` 先按原索引加入新层，再移除旧层，旧层移除失败时移除新层回滚；风险 wrapper 的 `hitTest` 只接受当前实际 layer 对象引用。MapView、相机、底图、图层顺序、显隐、选中、POI、区县和热点契约不变。
- [x] **验证：** 三文件核心批次 3 个文件、52/52 测试通过；风险页 B 相关批次 12 个文件、94/94 测试通过；完整单测 96 个文件、478/478 测试通过；`type-check`、`build-only` 和 `git diff --check` 通过。未运行完整 `npm run build`。本次尝试补做真实 Chrome 序列被当前环境的“禁止自动启动浏览器”约束拒绝，Chrome 未启动、未截图，也没有新的 duplicate source 日志计数；不能将其记作真实页面通过。
- [ ] **人工复核前置实测：** 在允许的无窗口真实 Chrome 或等价真实 SDK 页面中使用 5187 端口重复 Q3→Q4→Q2→Q3→2026 风险展望→监测风险→历史重建，并核对运行日志 `There is already a source with this ID` 为 0；随后再检查地图/相机、完整广州格网、选中/POI/区县/热点、图例/工具/导出和 55/45 布局。截图仍保存为 `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`。

---

## Task 3: Batch C — Unified Risk Evidence

**Files:**

- Modify: `src/views/RiskForecastView.vue`
- Modify: `src/charts/RiskLevelDistributionChart.vue`
- Modify: `src/charts/ForecastTrendChart.vue`
- Modify: `src/components/risk-forecast/ForecastTopRegions.vue`
- Modify: `src/views/RiskForecastView.test.ts`
- Create: `src/charts/RiskLevelDistributionChart.test.ts`
- Create: `src/charts/ForecastTrendChart.test.ts`
- Create: `src/components/risk-forecast/ForecastTopRegions.test.ts`

**Interfaces:**

- Consumes: existing `distribution`, `trend`, `topRegions`, `dataMode`, `RiskTrendPointVM.forecast`, and `RiskTopRegionVM.metaLabel`.
- Produces: one `risk-evidence` page section with three evidence components; no changed chart data or ranking calculation.

- [ ] **Step 1: Recheck the worktree before Batch C**

Run:

```powershell
git status --short --untracked-files=all
git diff -- src/views/RiskForecastView.vue src/charts src/components/risk-forecast/ForecastTopRegions.vue
```

Expected: A/B changes are present only in planned files; protected MapGIS scene changes are still outside the diff.

- [ ] **Step 2: Add RED tests for the unified evidence labels**

Extend `RiskForecastView.test.ts` with:

```ts
it('将三个分析结果收束为风险证据区', () => {
  expect(template).toContain('aria-label="风险证据"')
  expect(template).toContain('风险证据')
  expect(template).toContain('季度 Rmax 变化')
  expect(template).toContain('高风险网格 Top 5')
  expect(template).not.toContain('class="statistics-grid"')
  expect(template).not.toContain('page.topListSubtitle')
})
```

Create a `ForecastTopRegions.test.ts` fixture with five `RiskTopRegionVM` rows and assert:

```ts
expect(wrapper.get('h2').text()).toBe('高风险网格 Top 5')
expect(wrapper.findAll('ol > li')).toHaveLength(5)
expect(wrapper.text()).toContain('实际监测')
expect(wrapper.find('.card-subtitle').exists()).toBe(false)
```

Mount `RiskLevelDistributionChart` with a stubbed `BaseChart` that exposes its `option` prop and assert:

```ts
expect(wrapper.get('h2').text()).toBe('风险等级构成')
expect(wrapper.find('.card-subtitle').exists()).toBe(false)
expect(wrapper.get('[data-base-chart]').attributes('aria-label')).toContain('风险等级构成')
expect(((wrapper.getComponent({ name: 'BaseChart' }).props('option') as { series: unknown[] }).series)).toHaveLength(1)
```

Mount `ForecastTrendChart` with Q1–Q4 points and the same `BaseChart` stub and assert:

```ts
expect(wrapper.get('h2').text()).toBe('季度 Rmax 变化')
expect(wrapper.find('.card-subtitle').exists()).toBe(false)
expect(wrapper.get('[data-base-chart]').attributes('aria-label')).toContain('Rmax')
```

- [ ] **Step 3: Run the RED tests and verify only the old evidence presentation fails**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/charts/RiskLevelDistributionChart.test.ts src/charts/ForecastTrendChart.test.ts src/components/risk-forecast/ForecastTopRegions.test.ts
```

Expected: FAIL on the old `风险等级占比`, `季度风险趋势`, mode-specific subtitle and missing outer evidence landmark. Existing mapper and map tests are not part of this RED and must not be changed to make it pass.

- [ ] **Step 4: Add the single risk-evidence page surface**

In `RiskForecastView.vue`, replace the existing `statistics-grid` wrapper with this structure while keeping all existing component data props:

```vue
<section v-if="page" class="risk-evidence" aria-label="风险证据">
  <header class="risk-evidence__heading">
    <div>
      <h2>风险证据</h2>
      <p data-risk-evidence-context>{{ evidenceContextLabel }}</p>
    </div>
  </header>
  <div class="risk-evidence__grid">
    <RiskLevelDistributionChart :items="page.distribution" :data-mode="dataMode" />
    <ForecastTrendChart :points="page.trend" :data-mode="dataMode" />
    <ForecastTopRegions :regions="page.topRegions" title="高风险网格 Top 5" />
  </div>
</section>
```

Before the template change, define this page-local computed string from the existing region label, selected quarter ID and `page.dataContextLabel`:

```ts
const evidenceContextLabel = computed(() =>
  `${regionLabel.value} · ${selectedQuarterId.value} · ${page.value?.dataContextLabel ?? dataModeLabel.value}`,
)
```

It is the only visible context line for the three evidence components. Do not display `page.disclaimer` or `page.topListSubtitle` in each card.

- [ ] **Step 5: Simplify chart and ranking component presentation without changing data**

Implement these exact component changes:

- `RiskLevelDistributionChart.vue`: keep `items` and `dataMode`, keep `total`, center label, series data, colors and empty behavior; rename the visible heading to `风险等级构成`, remove the repeated visible subtitle, and set the BaseChart ARIA label to include `风险等级构成`.
- `ForecastTrendChart.vue`: remove only the `contextLabel` prop and the visible `dataLabel` subtitle; keep `points`, `dataMode`, `forecast`, option series and axes; use visible heading `季度 Rmax 变化` and an ARIA label that includes the current data mode label and `Rmax`.
- `ForecastTopRegions.vue`: remove only the `subtitle` prop and paragraph; keep `regions`, `title`, five rows, `averageRmax`, `metaLabel` and sorting supplied by the caller; use `title` from the page wrapper as `高风险网格 Top 5`.

Set component titles to approximately 18px, ordinary labels/values to at least 14px, chart axes to at least 12px, and keep the existing MosPulse font/color variables. No new source text, shortcuts, trend arrows or decorative badges.

- [ ] **Step 6: Verify Batch C and evidence data semantics**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/charts/RiskLevelDistributionChart.test.ts src/charts/ForecastTrendChart.test.ts src/components/risk-forecast/ForecastTopRegions.test.ts src/adapters/processedRiskMapper.test.ts
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run type-check
git diff --check
git status --short --untracked-files=all
```

Expected: all tests and type-check PASS; mapper tests prove risk classification, trend values, forecast flags, Top 5 ordering and source labels are unchanged. Do not stage/commit.

- [ ] **Step 7: MANUAL REVIEW GATE C — stop after submitting the handoff**

Tell the user to manually inspect and save:

- Page: `/risk`
- State: same ready Guangzhou / 2025 / Q3 context as B; switch once between risk-level/Rmax or a data mode and confirm the evidence follows the same context.
- Resolution: 1440×900; if the evidence section is below the fold, use a user-captured full-page screenshot in addition to the viewport.
- Focus: one “风险证据” heading/context line, “风险等级构成”, “季度 Rmax 变化”, “高风险网格 Top 5”, no repeated explanatory microcopy, source labels with judgment value retained, chart axes and rank rows readable.
- Manual screenshot path: `docs/qa-evidence/change_manualreview/risk-analysis-C-evidence.png`

Submit results and stop with: `等待人工审核 C；未通过前不会进入 D。` Do not open a browser, generate screenshots, or continue after review submission.

---

## Task 4: Batch D — States, Integration, Verification and Final Gate

**Files:**

- Modify: `src/views/RiskForecastView.vue`
- Modify: `src/views/RiskForecastView.test.ts`
- Modify: `src/components/risk-forecast/ForecastMapPanel.vue`
- Modify: `src/components/risk-forecast/ForecastMapPanel.test.ts`
- Review only: `src/components/risk-forecast/MapGisWebClientRiskRuntime.vue`, `src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts`, `src/composables/useAdapterResource.ts`, `src/composables/useAdapterResource.test.ts`
- Review only: all protected paths in the snapshot

**Interfaces:**

- Consumes: existing `useAdapterResource` status/message/source refs, existing runtime `runtime-ready`/`runtime-error` events, `MapStatusVM`, current route builder and existing retry handlers.
- Produces: explicit main-risk/GIS-auxiliary/runtime status display, page integration regression tests, final automated verification evidence and a manual-review handoff. It does not produce a new data or runtime API.

- [ ] **Step 1: Recheck A/B/C boundaries before status work**

Run:

```powershell
git status --short --untracked-files=all
git diff --name-only
git diff -- src/views/RiskForecastView.vue src/views/RiskForecastView.test.ts src/components/risk-forecast src/charts
```

Expected: every risk UI/test change is in the File Map; no Adapter, Repository, Store, schema, route, auth, Cesium runtime, risk-scene or probe file is in the new diff. The explicitly listed WebClient risk runtime replacement boundary and its layer adapter are the only MapGIS runtime exceptions. If an unlisted file changed, stop and report before writing the RED tests.

- [ ] **Step 2: Add RED integration tests for actual page orchestration and states**

Extend `RiskForecastView.test.ts` with test-local fixtures and stubs, without creating a production helper. Define these exact helper signatures in the test file:

```ts
function createRiskPageFixture(overrides?: Partial<RiskForecastPageVM>): RiskForecastPageVM
function createGridDetailFixture(): GridDetailVM
function createRiskSceneFixture(): RiskScenePageVM
function mountRiskForecastView(): ReturnType<typeof mount>
function createDeferred<T>(): {
  promise: Promise<T>
  resolve: (value: T | PromiseLike<T>) => void
  reject: (reason?: unknown) => void
}
```

Mock only `dataAdapter.loadRiskForecast`, `dataAdapter.loadRiskGridDetail`, and `dataAdapter.loadRiskScene` with `vi.hoisted` functions. Import the existing `AdapterResult` type plus `createReadyResult`, `createEmptyResult`, and `createOfflineResult` helpers from `src/adapters/dataAdapter`; do not mock an Adapter shape that is not defined there. Use `createPinia()` and the real `useSpatialContextStore()` as the page does.

Use explicit stubs for `ForecastMapPanel`, `ForecastMetricCard`, `GridDetailPanel`, the two charts, `ForecastTopRegions`, `GridDetailDrawer`, Element controls and `RouterLink`. Give the map stub the component name `ForecastMapPanel`; it must accept `map`, `contextLabel`, `auxiliaryStatus`, `selectedGridId`, `dataMode`, and `displayMode`, and emit `select-grid`, `update:displayMode`, `toggle-layer`, and `retry`. Make the quarter control stub a native `select` carrying `data-risk-quarter-select` so Vue Test Utils `setValue('4')` emits the existing quarter model update and produces `2025-Q4` from the real spatial store.

Add these failing integration assertions:

```ts
function createDeferred<T>(): {
  promise: Promise<T>
  resolve: (value: T | PromiseLike<T>) => void
  reject: (reason?: unknown) => void
} {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

it('ready时四项指标、证据和地图详情共享同一页面上下文', async () => {
  const wrapper = mountRiskForecastView()
  await flushPromises()
  expect(wrapper.findAll('[data-risk-metric]')).toHaveLength(4)
  expect(wrapper.text()).toContain('网格总数')
  expect(wrapper.text()).toContain('风险证据')
  expect(wrapper.find('[data-risk-evidence-context]').text()).toContain('2025-Q3')
  expect(wrapper.find('[data-forecast-map]').exists()).toBe(true)
})

it('主风险数据加载时清空旧结果并保留稳定加载状态', async () => {
  const pendingPage = createDeferred<AdapterResult<RiskForecastPageVM>>()
  loadRiskForecast.mockReturnValueOnce(pendingPage.promise)
  const wrapper = mountRiskForecastView()
  await nextTick()
  expect(wrapper.find('[data-risk-page-status="loading"]').exists()).toBe(true)
  expect(wrapper.findAll('[data-risk-metric]')).toHaveLength(0)
})

it('GIS辅助上下文失败只标记辅助状态，不伪装为主风险数据失败', async () => {
  loadRiskScene.mockRejectedValueOnce(new Error('区县辅助图层不可用'))
  const wrapper = mountRiskForecastView()
  await flushPromises()
  const map = wrapper.findComponent({ name: 'ForecastMapPanel' })
  expect(map.props('auxiliaryStatus')).toMatchObject({ status: 'error' })
  expect(map.props('map').status.status).toBe('ready')
})

it('快速切换区域或季度时旧风险响应不能覆盖最新上下文', async () => {
  const firstPage = createDeferred<AdapterResult<RiskForecastPageVM>>()
  const secondPage = createDeferred<AdapterResult<RiskForecastPageVM>>()
  loadRiskForecast.mockReturnValueOnce(firstPage.promise).mockReturnValueOnce(secondPage.promise)
  const wrapper = mountRiskForecastView()
  await nextTick()
  // 让测试用的季度选择控件发出既有 update:modelValue 事件，触发第二次风险页请求。
  await wrapper.get('[data-risk-quarter-select]').setValue('4')
  secondPage.resolve(createReadyResult(createRiskPageFixture({ dataContextLabel: '2025-Q4' }), 'processed'))
  await flushPromises()
  firstPage.resolve(createReadyResult(createRiskPageFixture({ dataContextLabel: '2025-Q3' }), 'processed'))
  await flushPromises()
  expect(wrapper.find('[data-risk-evidence-context]').text()).toContain('2025-Q4')
})
```

The test file must also keep current raw-source checks for three modes, map/detail/stat components, navigation naming, and removed duplicated copy. Add an existing route/export check rather than a new route API:

```ts
expect(template).toContain('导出结果')
expect(template).not.toContain('三维风险')
expect(riskViewSource).not.toContain('sceneRoute()')
expect(navigationSource).toContain("label: '三维风险'")
```

These tests are RED until the stable status attributes and auxiliary status bridge exist. If a test fails because the current `createEmptyResult`/`createOfflineResult` type cannot represent the scenario, stop and report instead of changing `dataAdapter.ts`.

- [ ] **Step 3: Add RED coverage for runtime error bridging without modifying the runtime**

Update the existing runtime stub in `ForecastMapPanel.test.ts` to emit `runtime-error` and `runtime-ready`. Add:

```ts
await wrapper.get('[data-runtime-error]').trigger('click')
expect(wrapper.get('[data-base-map]').attributes('data-status')).toBe('error')
expect(wrapper.get('[data-base-map]').attributes('data-status-description')).toContain('GPU')

await wrapper.get('[data-runtime-ready]').trigger('click')
expect(wrapper.get('[data-base-map]').attributes('data-status')).toBe('ready')
```

Expected RED: the current `ForecastMapPanel.vue` does not listen to the child runtime status events and the BaseMap stub still receives only `map.status`.

- [ ] **Step 4: Run the RED integration/state tests**

Run:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMapPanel.test.ts src/composables/useAdapterResource.test.ts
```

Expected: FAIL only on the new stable orchestration/status assertions. Existing `useAdapterResource` race tests remain green; do not alter its default timeout or implementation.

- [ ] **Step 5: Implement the existing resource status bridge in `RiskForecastView.vue`**

Destructure the existing GIS `useAdapterResource` call with aliases so it does not collide with the main risk resource:

```ts
const {
  data: gisContext,
  status: gisStatus,
  message: gisMessage,
  source: gisSource,
  execute: executeGisContext,
} = useAdapterResource<SceneQueryVM, RiskScenePageVM>(dataAdapter.loadRiskScene)
```

Keep the existing generic parameters, query function and watcher unchanged. Add the local computed:

```ts
const gisMapStatus = computed<MapStatusVM | null>(() => {
  if (gisStatus.value === 'idle' || gisStatus.value === 'ready') return null
  return {
    status: gisStatus.value,
    title: gisStatus.value === 'loading'
      ? '正在加载空间辅助图层'
      : gisStatus.value === 'empty'
        ? '暂无空间辅助图层'
        : gisStatus.value === 'offline'
          ? '空间辅助图层暂时离线'
          : '空间辅助图层加载失败',
    description: gisMessage.value ?? undefined,
    source: gisSource.value ?? undefined,
    retryable: gisStatus.value === 'error' || gisStatus.value === 'offline',
  }
})
```

`dataModeLabel` and `evidenceContextLabel` already exist from Batches A and C. Import `MapStatusVM` from the existing map ViewModel type. Now add `:auxiliary-status="gisMapStatus"` and keep `:context-label="page?.dataContextLabel ?? dataModeLabel"` and `@retry="refreshData"` on `ForecastMapPanel`. Add `:data-risk-page-status="status"` to the existing page content landmark, but do not change resource sequencing or request parameters.

- [ ] **Step 6: Implement the runtime error bridge in `ForecastMapPanel.vue`**

Keep the child runtime mounted as one instance. Add a local `runtimeErrorMessage = ref<string | null>(null)` and these exact handlers:

```ts
function handleRuntimeError(message: string) {
  runtimeErrorMessage.value = message
}

function handleRuntimeReady() {
  runtimeErrorMessage.value = null
}
```

Create this local computed status without importing a new runtime type. It returns `props.map.status` when there is no runtime error; on runtime error it returns:

```ts
const effectiveMapStatus = computed<MapStatusVM>(() => {
  if (!runtimeErrorMessage.value) return props.map.status
  return {
    ...props.map.status,
    status: 'error',
    title: '地图运行时不可用',
    description: runtimeErrorMessage.value,
    retryable: false,
  }
})
```

Use `:status="effectiveMapStatus"` on `BaseMap` and bind `@runtime-error="handleRuntimeError"` and `@runtime-ready="handleRuntimeReady"` on `MapGisWebClientRiskRuntime`. Render `auxiliaryStatus` through the existing `MapStatus` component in a bottom safe-area wrapper with `blocking=false`; do not make GIS auxiliary failure block usable risk grids. Do not add a second runtime, fallback renderer, listener, layer, API call or runtime prop.

If the existing runtime contract proves that an error cannot be rendered without changing the protected runtime, stop and report that limitation rather than modifying `MapGisWebClientRiskRuntime.vue`.

- [ ] **Step 7: Add explicit page-state attributes without changing visible business copy**

Add only stable attributes required by tests:

```vue
<div class="forecast-content" :data-risk-page-status="status">
```

Keep the existing `MapStatus`/`BaseMap` loading, empty and error behavior. The page must continue to clear `page` during a new request, keep selected-detail reset semantics, preserve `refreshData`, export fields, `/scene` route, and all watchers. Do not add a duplicate spinner or an explanatory paragraph.

- [x] **Step 8: Run the complete risk-page regression batch**

First run the focused implementation batch:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast/ForecastMapPanel.test.ts src/components/risk-forecast/ForecastMapPanel.gridSelection.test.ts src/components/risk-forecast/GridDetailPanel.test.ts src/components/risk-forecast/ForecastMetricCard.test.ts src/components/risk-forecast/ForecastTopRegions.test.ts src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts src/charts/RiskLevelDistributionChart.test.ts src/charts/ForecastTrendChart.test.ts src/map/mapGisWebClientRiskLayerAdapter.test.ts src/adapters/processedRiskMapper.test.ts src/composables/useAdapterResource.test.ts src/views/presentationCopy.test.ts
```

Then run the relevant view/component batch:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views src/components/risk-forecast src/charts src/map/mapGisWebClientRiskLayerAdapter.test.ts src/adapters/processedRiskMapper.test.ts src/composables/useAdapterResource.test.ts
```

Then run the complete existing unit-test suite without changing its configured timeout:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run
```

Expected: the focused and relevant risk batches PASS. The latest formal baseline is 93 test files and 455 tests all passing; the complete existing unit-test suite in this plan must also PASS. Any timeout or failure in the complete suite is a fresh failure. Before changing anything, follow systematic-debugging: read the complete runner output, reproduce the failure, inspect the current diff and environment, trace the failing boundary, form one root-cause hypothesis, and add the smallest diagnostic test or observation. Do not raise the default timeout, change global test configuration, edit unrelated data code, or declare the full suite passed based on a narrower rerun.

If the full-suite output identifies either of the two historical data files below, this temporary-window command may be used only to localize the failure after the root-cause investigation; it never replaces the required full-suite PASS and its result must be reported separately:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/__tests__/dashboardAdapter.integration.test.ts src/__tests__/processedAdapter.test.ts --testTimeout=120000
```

The command targets exactly `src/__tests__/dashboardAdapter.integration.test.ts` and `src/__tests__/processedAdapter.test.ts` for diagnosis only. The final report must state the complete-suite result first, then any file-level diagnostic result, and must not call a timeout a product regression without root-cause evidence.

- [x] **Step 9: Run type-check, data validation, production build and diff checks**

The data preparation stage is known to be serialized by `prebuild`; after formal data output is already present, use the independent production build command:

```powershell
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run data:validate:risk
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run type-check
fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run build-only
git diff --check
git status --short --untracked-files=all
git diff --name-only
```

Expected: risk data validation, type-check, Vite production build and diff check PASS. If a full `npm run build` is separately attempted, record a prebuild execution-window timeout separately from the `build-only` result; do not repeat serialized data preparation solely to produce a label.

Record the formal Guangzhou grid count only from `data:validate:risk`/existing generated manifest output. Do not invent initialization or interaction milliseconds; if no reliable browser measurement is available, list performance observation as a manual gate item.

- [x] **Step 10: Run Impeccable mechanical detection once after implementation**

Run only after all implementation edits and tests are complete:

```powershell
fnm exec --using v24.18.0 node C:\Users\yu\.codex\skills\impeccable\scripts\detect.mjs --json src/views/RiskForecastView.vue src/components/risk-forecast src/charts
```

Review findings against the approved design. Fix only a verified issue in the File Map; record out-of-scope or false-positive findings and do not rerun the detector to chase a score. The single execution returned `[]`.

- [x] **Step 11: Confirm final scope and staged-tree independence without staging**

Run:

```powershell
git diff --name-only -- src/adapters src/repositories src/stores src/types src/router src/auth src/map src/components/risk-scene
git diff -- src/views/RiskForecastView.vue src/components/risk-forecast src/charts
git status --short --untracked-files=all
```

Expected: no new diff in protected data, routing, auth, Cesium runtime, risk-scene or store paths. The explicitly listed WebClient risk runtime replacement boundary and risk layer adapter are allowed by the recorded B corrections; all other risk UI/test changes compile and test from the current committed tree plus the listed risk File Map, with no result relying on an uncommitted protected file.

- [ ] **Step 12: MANUAL REVIEW GATE D — submit and stop**

Tell the user to manually inspect and save:

- Page: `/risk`
- States: ready; loading; empty; risk-data error; GIS auxiliary degradation; rapid region/quarter switch. Use existing test evidence for states that are not captured visually.
- Resolutions: 1366×768, 1440×900 and 1920×1080; at least ready and one non-normal state must be manually checked.
- Focus: no stale cross-quarter data, clear error scope/recovery, GIS degradation distinct from main risk failure, one MapGIS runtime/no duplicate listeners, keyboard focus, map/detail/evidence consistency, export and 3D entry unchanged.
- Manual screenshot path: `docs/qa-evidence/change_manualreview/risk-analysis-D-states-regression.png`

Submit the complete verification packet, formal grid-count observation source, detector result, any fresh-failure root-cause or diagnostic evidence, and modified-file list. The report must state that the complete unit-test suite passed before any supplementary diagnostics are mentioned. Then stop with: `等待人工审核 D；风险分析页产品化已完成自动化验证，未获后续授权不提交。` Do not start another page or module.

---

## Definition of Done

- [ ] A approved by the user after the manual screenshot review.
- [ ] B approved by the user after the manual screenshot review.
- [ ] C approved by the user after the manual screenshot review.
- [ ] D automated verification complete and approved by the user after the manual screenshot review.
- [ ] Four metrics are exactly 网格总数、平均 Rmax、最高 Rmax、Ⅱ–Ⅳ级网格, with no meaningless arrows.
- [ ] Toolbar has scope/data-mode/action groups and preserves all existing controls and routes.
- [ ] The map card does not repeat “空间风险分布” and its empty header shell collapses; map/detail desktop layout is approximately 55/45; narrow compatibility remains unchanged.
- [ ] Risk evidence is unified as 风险证据 with risk composition, quarterly Rmax change and high-risk Top 5; chart data and source labels remain semantically unchanged.
- [ ] Loading, empty, error, GIS auxiliary degradation, request race, runtime lifecycle, selection, POI, layers, reset, export and 3D entry have automated evidence or existing regression evidence.
- [ ] Ordinary risk-page business text meets the 14px floor; chart axes may be 12px; no new decorative English or explanatory microcopy is present.
- [ ] No data Adapter, Repository, Store, schema, auth, route, core calculation, homepage or formal 3D page was modified; MapGIS changes are limited to the recorded WebClient risk-layer adapter and same-Map/MapView `replaceOperationalLayer`/`replaceOperationalLayers` lifecycle boundaries.
- [ ] The complete `test:unit -- --run` suite passes; `data:validate:risk`, focused/relevant tests, type-check, `build-only` and `git diff --check` results are recorded truthfully. Any diagnostic rerun of the two historical data files is supplementary and cannot substitute for the full-suite pass.
- [ ] No stage, commit, push, browser launch or automatic screenshot occurred during A–D. Any later commit requires a separate explicit user authorization after D.

## Plan Author Self-Review Before Handoff

- [x] Compared the plan against the approved design: goals/non-goals, homepage boundary, 55/45 layout, four metrics, map title, evidence area, typography, state handling, technical boundaries, file scope, tests, four gates, acceptance, risk and fallback are covered.
- [x] Confirmed all implementation files have exact paths and each new local helper/interface has a named signature or literal prop contract.
- [x] Confirmed the plan does not require data Adapter/Repository/Store/schema/auth/route/core-calculation, Cesium runtime or formal 3D runtime changes; later B records explicitly scope the WebClient risk-layer adapter and same-Map/MapView replacement boundaries.
- [x] Confirmed A/B/C/D are independent human-review checkpoints and each checkpoint stops before the next batch.
- [x] Confirmed no mobile redesign, browser automation, automatic screenshots, staging, commit or push is authorized by this plan.
- [x] Confirmed the baseline long screenshot is treated as evidence only and is not copied or moved.
- [x] Confirmed current protected dirty-worktree paths are listed and the plan requires status/diff checks at every batch boundary.
- [x] Confirmed the plan contains no unresolved task, missing file path, undefined production API or silent data fallback.

## 9.12 2026-09-07 执行记录：辅助 GIS 图层独立加载与原子替换

- [x] 按 receiving-code-review、systematic-debugging、test-driven-development 和 verification-before-completion 继续当前风险分析页脏工作树；未 reset、checkout、clean、stage、commit 或 push。
- [x] RED：先在 `src/map/mapGisWebClientRiskLayerAdapter.test.ts` 锁定区县、热点、POI 的业务前缀唯一 ID，并在 `src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts` 锁定辅助集合变化必须创建新实例、调用分组原子替换且不调用旧的 in-place update。首次运行按预期失败：适配器固定 ID 断言失败，runtime 辅助层仍只创建 1 次。
- [x] GREEN：`src/map/mapGisWebClientRiskLayerAdapter.ts` 为区县三层组、热点、POI 生成唯一业务前缀 ID；`src/map/mapGisWebClientRuntime.ts` 新增 `replaceOperationalLayers(currentLayers, nextLayers)`，统一执行同一 Map/MapView 上的 add-first、按原顺序移除旧组、失败回滚；`src/components/risk-forecast/MapGisWebClientRiskRuntime.vue` 为三个辅助集合增加最新世代独立 load 队列，成功后替换，失败/过期/卸载时销毁 detached 层并保留当前层。
- [x] 交互约束测试补齐：区县 polygon/multipart/label 组顺序、热点/POI 唯一 ID、MapView 不重建、辅助层加载失败回退、快速切换只提交最后一代、显隐状态传递、选中风险层与旧更新函数不回归。
- [x] 相关定向批次：3 个直接 runtime/adapter 测试文件 58/58；风险分析相关 11 个测试文件 107/107；完整前端单元测试 96 个文件 484/484。
- [x] `fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run type-check` 通过。
- [x] `fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run build-only` 通过；仅保留既有 MapGIS SDK direct-eval、超大 chunk 与 ineffective dynamic import 警告。未重复执行会串行生成全部数据的 `npm run build`。
- [x] `git diff --check` 通过；未启动浏览器、未自动截图。当前环境未重新做 Chrome 运行观察，用户此前提供的主风险层切换证据仍作为根因定位依据。
- [ ] **MANUAL REVIEW GATE：风险分析页 MapGIS 辅助图层切换**。请用户手动复核 `/risk` 在广州、2025/Q3 ready 下依次切换 Q4、Q2、Q3、2026 展望、监测风险、历史重建；确认区县边界、热点、POI、标签无 source/style 错误，风险层与辅助层不重复、地图不重建、选中格网/详情/显隐/图层顺序保持。按既有风险分析门禁在用户明确通过前停止，不进入下一页面或模块。

## 9.13 2026-09-07 执行记录：风险格网显式落位到最低业务层

- [x] RED：先新增风险层置底及后续热点/行政区替换不改变风险层位置的契约测试；临时测试假对象曾忽略 `Map.add` 的可选 index，导致旧实现按预期暴露风险层仍位于末端且没有 `reorder` 事件。随后核对本地 17.8.1 SDK 文档确认 `Map.add(layer, index?)` 是正式 API，并将假对象修正为官方语义；最终契约改为同时断言最终业务顺序与显式 `reorder`，不把错误的“add 不支持 index”假设当作实现要求。
- [x] GREEN：`src/map/mapGisWebClientRuntime.ts` 新增 `MapGisWebClientReplacementOptions`，默认 `placement: 'preserve'`，风险页传入 `placement: 'business-bottom'`；新层加载后先加入并通过 `map.reorder` 显式落位，再移除旧层。辅助分组继续保留当前索引和相对顺序。加入、reorder、移除任一步失败都清理新层并保留旧层，唯一 source 与 generation 机制不变。
- [x] 本地 MapGIS 17.8.1 文档核对确认 `Map.add(layer, index?)`、`Map.layers` Collection 与 `Map.reorder(layer, index)` 的正式签名；类型声明和测试假对象保留可选 index，runtime 与测试额外以最终业务顺序和显式 reorder 调用验收。
- [x] 新增 reorder 失败回滚测试；风险格网、热点、POI、行政区组、选中高亮、MapView 与点击契约保持覆盖。
- [x] 最终核心批次 3 个文件 60/60、风险相关批次 11 个文件 109/109、完整前端单元测试 96 个文件 486/486 通过；`type-check`、`build-only` 与 `git diff --check` 通过。构建仅记录既有 SDK eval、大 chunk 和 ineffective dynamic import 警告。
- [ ] **MANUAL REVIEW GATE：风险分析页图层顺序**。请在 `/risk` 手动切换年份、季度和数据模式，确认最终顺序为“底图 < 风险格网 < 其他业务叠加层”，并复核选中高亮仍在最上方；截图路径沿用 `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`。人工确认前停止。

## 9.14 2026-09-07 执行记录：延迟 ready 初始化快照与刷新/导航收敛

- [x] 继续遵循 receiving-code-review、systematic-debugging、test-driven-development 和 verification-before-completion；先核对现有脏工作树，未 reset、checkout、clean、stage、commit 或 push。
- [x] RED：在 `src/components/risk-forecast/MapGisWebClientRiskRuntime.test.ts` 增加延迟 `createOperationalLayers`/`onMapViewReady` 的测试。先挂载空集合，再让首个非空集合触发 runtime.create；ready 前多次改变风险、区县、热点和 POI，旧实现会在初始创建使用同一最新数据后又触发一次重复替换。测试同时锁定 ready 后真实变化、刷新/站内导航不同到达顺序、最后快照和选中集合引用。
- [x] GREEN：`src/components/risk-forecast/MapGisWebClientRiskRuntime.vue` 新增 `InitialOperationalLayerSnapshot` 与 `consumeInitialOperationalLayerPending(snapshot)`；初始化 transaction 使用同一快照创建所有业务层并消费已吸收的同代 pending，ready 后只有新 generation 才进入现有替换队列。保留唯一 layer ID、add-first、风险层 `business-bottom` reorder、辅助层相对顺序、generation、rollback、MapView 单实例和选中高亮 active collection。
- [x] 根据本地 `@mapgis/webclient-common` 17.8.1 文档修正边界：`Map.layers` 正式类型为 `Collection<MapGisLayer>`，`Map.add(layer, index?)` 与 `Map.reorder(layer, index)` 均为正式 API；更新 `src/types/mapgis-webclient-common.d.ts` 的最小 Collection 声明，并修正 runtime 注释。此前测试假对象暂时忽略 `add` index 的实验性假设已明确覆盖，不作为实现依据。
- [x] 核心定向批次：3 个文件 62/62；风险分析定向批次：12 个文件 113/113；完整前端单元测试：96 个文件 488/488。
- [x] `fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run type-check` 通过；`run build-only` 通过，仅记录既有 MapGIS SDK direct-eval、超大 chunk 和 ineffective dynamic import 警告。
- [x] 本轮未启动浏览器、未自动截图、未运行 detector、未安装依赖、未暂存、未提交、未 push；`git diff --check` 在最终文档更新后重新执行。
- [ ] **MANUAL REVIEW GATE：风险分析页初始化时序与图层切换**。请用户手动检查 `/risk` 的广州 / 2025 / Q3 ready：分别直接刷新和从首页站内导航进入；再切换 Q4、Q2、Q3、2026 展望、监测风险、历史重建。确认首次 ready 不重复替换，风险格网位于其他业务层下方、选中高亮仍可见，区县/热点/POI/标签无 source/style 错误，地图不重建且详情/显隐/工具保持。建议分辨率 1366×768、1440×900；截图路径沿用 `docs/qa-evidence/change_manualreview/risk-analysis-B-map-detail.png`。人工确认前停止，不进入下一页面或模块。

## 9.15 2026-09-07 执行记录：真实 LayerView 视觉顺序修正

- [x] 真实浏览器探针确认：`Map.layers` 已为风险格网索引 0，但新风险 `LayerView` 与底层 Mapbox style layers 仍位于末端；仅断言业务集合顺序不足以证明视觉顺序。
- [x] 根因：MapGIS 先派发 `layerview-created`，再把新 LayerView 插入视图集合；同时新层已经按目标索引进入 `Map.layers`，事件后直接 `reorder(layer, sameIndex)` 又会被 Collection 判定为 no-op，因此没有视图移动事件。
- [x] 修复：保留 `Map.add(layer, targetIndex)` 以稳定并发更新的业务目标位置；在 `layerview-created` 返回后的下一任务中，先移动到相邻索引，再回到目标索引，显式触发 LayerView 与 Mapbox style layer 的最终重排。销毁时继续清理待处理监听和计时器。
- [x] 定向测试覆盖“事件已发出但 LayerView 尚未入列”及 same-index no-op；真实 Q3→Q4 探针确认逻辑与视觉顺序均为“风险格网、热点、POI、区县边界/标签、选中高亮”，无 source/style 控制台错误。
- [ ] **MANUAL REVIEW GATE：风险分析页图层视觉顺序**。请用户手动刷新 `/risk`、从首页进入一次并切换季度/数据模式，确认风险格网保持在其他业务叠加层下方；人工确认前不提交。

## 9.16 2026-09-08 风险分析页产品化 UI 执行记录

- [x] 按用户最新确认将本轮桌面主工作区验收比例修正为地图约 55%、详情约 45%；不恢复 60/40、65/35 或 70/30，不新增移动端信息架构。
- [x] 顶部筛选/操作已移到页面标题右侧的同一行，保留空间范围、数据模式、刷新、导出和既有 `/scene` 三维风险链接；该链接行为覆盖此前 Gate A “移除工具栏重复入口”的历史记录，但不改变路由、全局导航或三维页。
- [x] 四项指标已改为网格总数、平均 Rmax、最高 Rmax、Ⅱ–Ⅳ级网格，并放在桌面右侧详情栏上方；不再渲染无比较基准的趋势箭头。
- [x] `GridDetailPanel.vue` 仅在展示层把原始英文/开发字段和单位映射为中文业务文本，保留 BI、MOI、SSI、ADI、Rmax、POI 与全部原始输入；删除重复的区县/年份/季度副标题。
- [x] 风险等级构成、季度风险趋势和 Top 5 继续保留并统一归入“风险证据”；删除重复副标题和 Top 5 行次级小字，图表图例/坐标/关键结果字号按本轮 14px 业务文字与 12px 图表下限实施。
- [x] 本轮新增/修改 UI 测试先完成 RED，再完成 GREEN；未修改 Adapter、Repository、Store、schema、认证、路由或正式三维 runtime。后续验证完成后在新的风险分析页 MANUAL REVIEW GATE 停止，等待用户手动截图审核。

## 9.17 2026-09-08 自动化验证记录：风险分析页 UI 产品化

- [x] UI 定向 RED 先因旧工具栏、60/40 主区、英文详情字段和证据副标题而失败；最小 GREEN 后风险页、详情、Top 5、指标和图表契约通过。
- [x] 风险页相关回归：20 个测试文件 131/131；加入两项图表契约测试后完整前端单元测试为 99 个文件 498/498。
- [x] `data:validate:risk` 通过，正式数据摘要为 7,866 个网格、31,464 个网格特征、11,323 条监测观测、125,856 条历史重建、31,464 条展望记录、12 个区县。
- [x] `type-check` 通过；`build-only` 通过。构建仅保留既有 MapGIS SDK direct-eval、超大 chunk 与 ineffective dynamic import 警告；未重复执行会串行生成全部数据的 `npm run build`。
- [x] `git diff --check` 通过；唯一一次 Impeccable mechanical detector 返回 `[]`。未启动浏览器、未自动截图、未安装依赖、未暂存、未提交、未 push。
- [x] 最终范围核对确认本轮 UI 代码/测试集中在风险页视图、风险页组件、图表和对应测试；工作树中此前已存在的 MapGIS runtime/adapter、探针、QA 证据和临时目录均保留，未清理或回滚。
- [ ] **MANUAL REVIEW GATE D：风险分析页 UI 产品化最终审核。** 请用户手动检查 `/risk` 的 55/45 地图+详情构图、标题行工具栏、四项指标、中文详情字段、风险证据区、三维入口和既有地图交互；按最终报告中的状态/分辨率清单截图后停止等待。

## 9.18 2026-09-08 首次人工验收返修记录

- [x] RED：更新 `src/views/RiskForecastView.test.ts`，锁定风险页不再渲染标题行“三维风险”、`sceneRoute`、可见“风险证据”标题或标题样式，并锁定统计区间距收紧；运行后因现有实现仍保留这些内容而按预期失败。
- [x] GREEN：从 `RiskForecastView.vue` 删除页面级三维链接、`sceneRoute` 及其 import/样式；保留全站 `/scene` 路由、导航和正式三维页。移除“风险证据”标题及占位高度，将外层间距改为 `var(--space-3)`、统计网格上间距改为 `0`。
- [x] 本轮返修不修改图表组件、地图/详情数据、MapGIS runtime、筛选、选中、POI、复位或导出行为；无需重复已唯一运行的 Impeccable detector。定向测试、type-check、build-only 和 git diff --check 完成后再次停在风险页人工审核门。

## 9.19 2026-09-08 网格详情核心事实字号返修记录

- [x] RED：`GridDetailPanel.test.ts` 先锁定六项主事实统一标签和值 class，并断言 Rmax 不得带 `numeric--strong`；旧实现按预期因标签 class 缺失和 Rmax 特例失败。
- [x] GREEN：为六项主事实增加统一展示 class 与显式 14px/1.4 行高/统一字重；保留风险等级现有业务色彩来源，移除主事实区对 `item.emphasis` 的字号/字重分支。
- [x] 联合风险页定向回归 5 个测试文件 21/21；type-check、build-only、git diff --check 通过。未启动浏览器、未截图、未暂存、未提交、未 push，未重复 Impeccable detector。
