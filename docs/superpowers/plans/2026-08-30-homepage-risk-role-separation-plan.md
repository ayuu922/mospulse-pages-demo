# MosPulse Homepage–Risk Responsibility Separation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. This plan ends at a mandatory human-review gate.

**Goal:** 将首页改为跨域态势总览与研判分流入口，消除它与风险分析页在地图模式、指标和完整趋势上的功能重复，同时保留现有 Dashboard 数据流和 MapGIS 行为。

**Architecture:** 继续由 `HomeView.vue` 负责筛选、资源加载、共享空间状态和页面编排；`DashboardMapPanel.vue` 降级为首页固定风险等级地图；首页只保留地图与连续右栏这一总览工作区。右栏不展示当前区域 POI 目录计数，选中 POI 后仍显示名称、类型、区县和网格上下文；首页排行由 `HomeView` 只传前三条，`RiskRankingCard` 保持通用。历史执行中新增的 `DashboardQuarterSummary.vue` 与 `AiInsightCard.vue` 文件继续保留，但不再由首页挂载；季度趋势归属风险分析页，AI 决策从左侧导航进入。现有 Adapter、Repository、Store、MapGIS runtime 和风险分析页保持不变。

**Tech Stack:** Vue 3、TypeScript、Vite、Pinia、Vue Router、Element Plus、MapGIS、Vitest、Vue Test Utils、CSS

**Spec:** `docs/superpowers/specs/2026-08-30-homepage-risk-role-separation-design.md`

## Global Constraints

- 开始前完整阅读 `AGENTS.md`、本计划、关联设计规范和 `docs/superpowers/specs/2026-08-29-mospulse-ui-productization-design.md`。
- 使用 `frontend-skill` 保持地图优先的真实产品构图，使用 `impeccable` 做最终检测与人工视觉审查。
- 当前工作区已有用户未提交改动；先检查 `git status --short` 和目标文件 diff，所有既有改动都视为用户资产。
- 只修改本计划 File Map 中的首页专用文件；不得修改 `src/views/RiskForecastView.vue`、`src/components/risk-forecast/**`、Adapter、Repository、Store、schema、路由、鉴权或 MapGIS runtime。
- 不使用 `git reset --hard`、`git checkout --`、全局替换或会覆盖用户工作的命令。
- 不新增 UI 框架、在线字体、动效库、API 字段、业务模块或算法。
- 桌面目标为 1920×1080、1440×900、1366×768；本轮不新增或专门优化移动端窄屏。
- 用户可见正文、标签、表单和排行信息不小于 12px；仅 ID、时间和极次要元数据允许 11px；禁止 9–10px 用户可见文字。
- 每个实现任务先写/更新测试并观察预期失败，再做最小实现。
- 本计划不授权 commit、push、分支或 PR，因此各任务不包含提交步骤。
- 完成 Task 5 后必须停止，等待 `通过：首页职责拆分`；不得自动继续原全站计划的下一模块。

## File Map

- Create: `src/components/dashboard/DashboardQuarterSummary.vue` — 首页专用四季度方向与环比摘要，不复用完整分析图表。
- Create: `src/components/dashboard/DashboardQuarterSummary.test.ts` — 锁定季度、环比、首季度和精度表达。
- Create: `src/components/dashboard/RiskRankingCard.test.ts` — 锁定五行、万人单位和无快捷入口。
- Create: `src/components/dashboard/AiInsightCard.test.ts` — 锁定自然中文标签、单一入口和无装饰胶囊。
- Modify: `src/views/HomeView.vue` — 调整四项指标、页面编排和右侧连续表面，保持首页只有一个总览工作区。
- Modify: `src/views/HomeView.test.ts` — 锁定首页与风险分析页的职责差异及现有状态行为。
- Modify: `src/components/dashboard/DashboardMapPanel.vue` — 固定风险等级模式，保留 POI、图例、工具和 runtime 行为。
- Modify: `src/components/dashboard/DashboardMapPanel.test.ts` — 锁定无模式切换且 runtime 始终收到 `risk-level`。
- Modify: `src/components/dashboard/MetricCard.vue` — 提高可读字号、减小卡片、移除不必要阴影。
- Modify: `src/components/dashboard/DashboardGridSummary.vue` — 紧凑详情并增加选中后上下文链接。
- Modify: `src/components/dashboard/DashboardGridSummary.test.ts` — 锁定详情事实与条件式链接。
- Modify: `src/components/dashboard/DashboardPoiSummary.vue` — 保留选中 POI 上下文；首页不传入目录数据，因此不显示当前区域目录计数。
- Modify: `src/components/dashboard/DashboardPoiSummary.test.ts` — 保留正式 POI 事实和区县计数行为。
- Modify: `src/components/dashboard/RiskRankingCard.vue` — 保持通用紧凑“万人”排行和无快捷入口；首页由 `HomeView` 控制只传前三条。
- Modify: `src/components/dashboard/AiInsightCard.vue` — 改为普通工作区表面和单一决策入口。
- Modify: `docs/superpowers/plans/2026-08-29-mospulse-ui-productization-plan.md` — 记录首页 gate 已因职责复审重新打开，并指向本计划。

---

### Task 1: Lock the Homepage/Analysis Responsibility Contract

**Files:**

- Modify: `src/views/HomeView.test.ts`
- Modify: `docs/superpowers/plans/2026-08-29-mospulse-ui-productization-plan.md`

**Interfaces:**

- Consumes: existing `DashboardPageVM`, `useSpatialContextStore()`, `buildSpatialRoute()` and all current resource states.
- Produces: executable assertions that distinguish the homepage from `/risk`; a reopened manual gate in the parent plan.

- [x] **Step 1: Record the reopened gate in the parent plan**

Insert immediately below the existing Task 6 homepage gate:

```markdown
> **2026-08-30 首页职责复审已重新打开：** 当前首页与风险分析页职责重复，旧的首页通过记录仅代表上一版视觉审核。执行并通过 `docs/superpowers/plans/2026-08-30-homepage-risk-role-separation-plan.md` 前，不得继续新的页面改动；风险分析页本轮只作只读对照。
```

- [x] **Step 2: Update HomeView stubs so tests expose component responsibility**

Replace the metric/trend stubs with exact inspectable stubs:

```ts
MetricCard: {
  props: ['metric'],
  template: '<div class="metric-stub" :data-metric-id="metric.id">{{ metric.label }} {{ metric.value }} {{ metric.change }}</div>',
},
DashboardQuarterSummary: {
  props: ['points', 'currentQuarter'],
  template: '<div class="quarter-summary-stub">{{ points.length }} Q{{ currentQuarter }}</div>',
},
```

Remove the `RiskTrendChart` stub. Update `DashboardGridSummary` stub props to include `to`, and keep the current map/POI behavior stubs unchanged.

- [x] **Step 3: Add the failing responsibility test**

Add a test with these exact assertions after `await flushPromises()`:

```ts
const metricIds = wrapper.findAll('.metric-stub').map((node) => node.attributes('data-metric-id'))
expect(metricIds).toEqual([
  'high-risk-grid-count',
  'persistent-hotspot-count',
  'hotspot-exposed-population',
  'high-priority-inspection-count',
])
expect(wrapper.text()).toContain('高优先候选核查')
expect(wrapper.text()).not.toContain('区域平均 Rmax')
expect(wrapper.find('.quarter-summary-stub').exists()).toBe(true)
expect(wrapper.find('.trend-stub').exists()).toBe(false)
expect(wrapper.find('[data-home-overview-rail]').exists()).toBe(true)
expect(wrapper.text()).not.toContain('查看热点分析')
expect(wrapper.text()).not.toContain('查看风险分析')
```

Keep the existing tests for load/query state, POI selection, map selection, screenshot and loading/empty/error behavior.

- [x] **Step 4: Run the focused page test and confirm the intended failures**

Run:

```powershell
npm run test:unit -- --run src/views/HomeView.test.ts
```

Expected: FAIL because the fourth metric is still mean Rmax, the old full trend component is present and the continuous right-rail landmark does not yet exist. Existing data/state tests should remain green.

---

### Task 2: Make the Homepage Map a Fixed Risk-Level Overview

**Files:**

- Modify: `src/components/dashboard/DashboardMapPanel.test.ts`
- Modify: `src/components/dashboard/DashboardMapPanel.vue`

**Interfaces:**

- Consumes: `DashboardMapVM`, `createDashboardRuntimeGridCollection()`, `MapGisDashboardRuntime` exposed `capturePng()`, `locateGrid()` and `applyMapTool()`.
- Produces: the same `select-grid`/`select-poi`/`clear-poi`/`retry-poi` events and exposed methods, with runtime mode fixed to the literal `risk-level`.

- [x] **Step 1: Replace the three-mode test with a fixed-overview test**

The test must assert:

```ts
expect(wrapper.findAll('[data-mode]')).toHaveLength(0)
expect(wrapper.find('[aria-label="地图展示模式"]').exists()).toBe(false)
expect(wrapper.find('[data-dashboard-runtime]').attributes('data-mode')).toBe('risk-level')
expect(wrapper.get('[data-dashboard-map-search-column]').exists()).toBe(true)
expect(wrapper.text()).toContain('城市蚊媒风险网格')
expect(wrapper.text()).toContain('风险等级')
```

Retain the existing assertions for toolbar forwarding, runtime grid selection, POI select/clear/retry, `capturePng()`, `locateGrid()` and absence of duplicate grid renderers.

- [x] **Step 2: Run the map-panel test and verify it fails on the old controls**

Run:

```powershell
npm run test:unit -- --run src/components/dashboard/DashboardMapPanel.test.ts
```

Expected: FAIL because three mode buttons still render.

- [x] **Step 3: Remove only the homepage mode-switch presentation**

In `DashboardMapPanel.vue`:

1. Remove the local `mode` ref, `modes` array, hotspot/Rmax legend branches and mode-column markup.
2. Keep a single risk legend:

```ts
const mode = 'risk-level' as const
const legend = computed<MapLegendVM>(() => ({
  title: '风险等级',
  mode: 'discrete',
  items: ([1, 2, 3, 4] as const).map((level) => ({
    id: `${level}`,
    label: riskLevelPresentation[level].label,
    color: riskLevelPresentation[level].color,
    valueLabel: riskLevelPresentation[level].rmaxLegendLabel,
  })),
}))
```

3. Pass `:mode="mode"` to the unchanged MapGIS runtime.
4. Change header layout to two columns: title and POI search. Do not alter `DashboardPoiSearch.vue` keyboard/debounce behavior.
5. Preserve `min-height="560px"`, reset extent computation, legend, toolbar and all exposed methods/events.

- [x] **Step 4: Re-run the map and POI tests**

Run:

```powershell
npm run test:unit -- --run src/components/dashboard/DashboardMapPanel.test.ts src/components/dashboard/DashboardPoiSearch.test.ts src/components/dashboard/MapGisDashboardRuntime.test.ts
```

Expected: PASS.

---

### Task 3: Turn the Right Rail into a Cross-Domain Triage Surface

**Files:**

- Modify: `src/views/HomeView.vue`
- Modify: `src/views/HomeView.test.ts`
- Modify: `src/components/dashboard/MetricCard.vue`
- Modify: `src/components/dashboard/DashboardGridSummary.vue`
- Modify: `src/components/dashboard/DashboardGridSummary.test.ts`
- Modify: `src/components/dashboard/DashboardPoiSummary.vue`
- Modify: `src/components/dashboard/DashboardPoiSummary.test.ts`
- Modify: `src/components/dashboard/RiskRankingCard.vue`
- Create: `src/components/dashboard/RiskRankingCard.test.ts`

**Interfaces:**

- Consumes: `page.kpis`, `page.insight.highPriorityGridCount`, `page.ranking`, `selectedGrid`, `selectedPoi`, POI catalog and `spatialRoute('/risk')`.
- Produces: four `DashboardMetric` objects, an optional grid-analysis route, and a five-row ranking formatted in ten-thousands of people.

- [x] **Step 1: Add failing component tests for the rail facts**

In `DashboardGridSummary.test.ts`, pass `to={{ path: '/risk', query: { grid_id: 'R087_C036' } }}` and assert:

```ts
expect(wrapper.text()).toContain('查看该网格完整分析')
expect(wrapper.get('a').attributes('href')).toContain('/risk')
```

Add a second null-grid test asserting the link is absent.

Create `RiskRankingCard.test.ts` with five input rows and assert:

```ts
expect(wrapper.get('h2').text()).toBe('热点暴露区县排行')
expect(wrapper.findAll('li')).toHaveLength(5)
expect(wrapper.text()).toContain('1.93 万人')
expect(wrapper.text()).not.toContain('19,277.893')
expect(wrapper.text()).not.toContain('查看热点分析')
expect(wrapper.text()).not.toContain('热点暴露人口')
```

- [x] **Step 2: Run the component tests and observe the expected failures**

Run:

```powershell
npm run test:unit -- --run src/components/dashboard/DashboardGridSummary.test.ts src/components/dashboard/DashboardPoiSummary.test.ts src/components/dashboard/RiskRankingCard.test.ts
```

Expected: FAIL on the missing contextual link, old ranking title/raw population and hotspot shortcut.

- [x] **Step 3: Replace the fourth KPI without changing the VM**

In `HomeView.vue`, replace the `mean-risk-score` object with:

```ts
{
  id: 'high-priority-inspection-count',
  label: '高优先候选核查',
  value: page.value.insight.highPriorityGridCount.toLocaleString('zh-CN'),
  note: '当前区域',
  change: '个',
  tone: 'primary',
  icon: 'trend',
  sparkline: [page.value.insight.highPriorityGridCount],
}
```

Do not add fields to `DashboardKpiVM` or change Adapter calculations.

- [x] **Step 4: Build one continuous right-rail surface**

In `HomeView.vue`:

- add `data-home-overview-rail` and `surface-card` to the right rail;
- render four metric cards in one row;
- pass `catalog` and `region-id` to `DashboardPoiSummary`;
- pass `:to="spatialRoute('/risk')"` to `DashboardGridSummary`;
- render `RiskRankingCard` with only `:regions="page.ranking.slice(0, 5)"`;
- use internal section wrappers and 1px dividers instead of multiple card borders/shadows.

Use a desktop grid close to:

```css
.dashboard-grid { grid-template-columns: minmax(0, 1.25fr) minmax(420px, .9fr); }
.dashboard-grid__side { gap: 0; overflow: hidden; }
.dashboard-grid__side > * + * { border-top: 1px solid var(--color-border-light); }
```

At 1366px, preserve the two-column workflow with a right rail of at least 400px. Do not add new mobile rules.

- [x] **Step 5: Tighten the three rail components**

Implement these exact presentation rules:

- `MetricCard.vue`: minimum height 62–66px, label 12px, unit 11px, no card shadow; keep risk/primary tones and numeric font.
- `DashboardPoiSummary.vue`: remove standalone card chrome when nested, selected POI title 13px, secondary metadata 11px, POI count labels 11px.
- `DashboardGridSummary.vue`: add optional `to?: RouteLocationRaw | null`; show “查看该网格完整分析” only when both `grid` and `to` exist; keep the four facts and current priority mapping.
- `RiskRankingCard.vue`: remove `to` and the RouterLink; use title “热点暴露区县排行”; render exactly the supplied rows; format population as `(value / 10_000).toFixed(2) + ' 万人'`; row height 44–48px; primary labels/values 12–13px, secondary facts 11–12px.

- [x] **Step 6: Re-run the rail and page tests**

Run:

```powershell
npm run test:unit -- --run src/views/HomeView.test.ts src/components/dashboard/MetricCard.vue src/components/dashboard/DashboardGridSummary.test.ts src/components/dashboard/DashboardPoiSummary.test.ts src/components/dashboard/RiskRankingCard.test.ts
```

If Vitest does not accept the `.vue` target, omit it and rely on `HomeView.test.ts` plus the three component tests. Expected: PASS for the four KPI contract, grid link, POI facts and compact ranking.

---

### Task 4: Replace Full Analysis Trend with a Homepage Situation Summary

**Files:**

- Create: `src/components/dashboard/DashboardQuarterSummary.vue`
- Create: `src/components/dashboard/DashboardQuarterSummary.test.ts`
- Modify: `src/views/HomeView.vue`
- Modify: `src/views/HomeView.test.ts`
- Modify: `src/components/dashboard/AiInsightCard.vue`
- Create: `src/components/dashboard/AiInsightCard.test.ts`

**Interfaces:**

- Consumes: `DashboardTrendPointVM[]`, current `QuarterNumber`, existing `AiInsight`, and `RouteLocationRaw` to `/ai`.
- Produces: a presentation-only quarter delta; no ECharts instance, no new data fetching and no change to `RiskTrendChart.vue`.

- [x] **Step 1: Write the quarter-summary tests**

Create `DashboardQuarterSummary.test.ts` with Q1–Q4 points and current quarter Q3. Assert:

```ts
expect(wrapper.get('h2').text()).toBe('季度态势变化')
expect(wrapper.text()).toContain('当前 Q3')
expect(wrapper.text()).toContain('1.10 Rmax')
expect(wrapper.text()).toContain('较上季度下降 0.10')
expect(wrapper.findAll('[data-quarter-point]')).toHaveLength(4)
expect(wrapper.find('canvas').exists()).toBe(false)
```

Add cases for an increase, unchanged value and Q1 without a previous quarter. Values use two decimals and the direction text is `上升`、`下降`、`持平` or `本年度首个季度`.

- [x] **Step 2: Write the AI-card presentation test**

Create `AiInsightCard.test.ts` and assert:

```ts
expect(wrapper.text()).toContain('当前区域候选决策摘要')
expect(wrapper.text()).toContain('进入决策支持')
expect(wrapper.find('.insight-card__label').exists()).toBe(false)
expect(wrapper.find('[data-ai-decoration="cpu"]').exists()).toBe(false)
```

Use a RouterLink stub and separately assert the supplied `/ai` route is preserved. Do not reject the substring “候选决策摘要”, because it is part of the approved new heading.

- [x] **Step 3: Run the new tests and verify they fail**

Run:

```powershell
npm run test:unit -- --run src/components/dashboard/DashboardQuarterSummary.test.ts src/components/dashboard/AiInsightCard.test.ts src/views/HomeView.test.ts
```

Expected: FAIL because the new summary does not exist and the AI card still uses the decorative label/treatment.

- [x] **Step 4: Implement the quarter summary without ECharts**

`DashboardQuarterSummary.vue` must:

- accept `points: DashboardTrendPointVM[]` and `currentQuarter: QuarterNumber`;
- find the current and previous quarter by the `quarter` field, never by assumed array index;
- calculate `delta = current.meanRiskScore - previous.meanRiskScore`;
- use a 0.005 tolerance for the “持平” label so two-decimal presentation and direction cannot disagree;
- show four compact quarter points, highlight the selected quarter and expose semantic text for screen readers;
- use a plain `surface-card`, no canvas, tooltip, legend or animation.

The computed direction should follow this shape:

```ts
const comparison = computed(() => {
  if (!currentPoint.value) return { label: '当前季度暂无数据', tone: 'neutral' as const }
  if (!previousPoint.value) return { label: '本年度首个季度', tone: 'neutral' as const }
  const delta = currentPoint.value.meanRiskScore - previousPoint.value.meanRiskScore
  if (Math.abs(delta) < 0.005) return { label: '较上季度持平', tone: 'neutral' as const }
  return {
    label: `较上季度${delta > 0 ? '上升' : '下降'} ${Math.abs(delta).toFixed(2)}`,
    tone: delta > 0 ? 'risk' as const : 'improving' as const,
  }
})
```

- [x] **Step 5: Replace only the homepage trend composition**

In `HomeView.vue`:

- remove the `RiskTrendChart` and `RiskTrendPoint` imports;
- remove the `trendPoints` mapping computed;
- import `DashboardQuarterSummary`;
- render `<DashboardQuarterSummary :points="page.trend" :current-quarter="selectedQuarter" />`;
- leave `src/charts/RiskTrendChart.vue` untouched because it belongs to full analysis contexts.

- [x] **Step 6: Calm the AI card**

In `AiInsightCard.vue`:

- remove `Cpu` and the chip-like label;
- use an ordinary heading “当前区域候选决策摘要” above the existing insight title/summary;
- preserve the `insight` facts and `/ai` route;
- change the action to “进入决策支持” with about 40px height;
- remove radial/linear decorative card backgrounds, hover translation and heavy button shadow;
- keep visible focus styling inherited from the global design system.

- [x] **Step 7: Run the full homepage component batch**

Run:

```powershell
npm run test:unit -- --run src/views/HomeView.test.ts src/components/dashboard/DashboardMapPanel.test.ts src/components/dashboard/DashboardPoiSearch.test.ts src/components/dashboard/DashboardPoiSummary.test.ts src/components/dashboard/DashboardGridSummary.test.ts src/components/dashboard/RiskRankingCard.test.ts src/components/dashboard/DashboardQuarterSummary.test.ts src/components/dashboard/AiInsightCard.test.ts
```

Expected: PASS.

---

### Task 5: Verify Scope, Desktop Layout and Stop for Human Review

**Files:**

- Review: all files in the File Map
- Read only: `src/views/RiskForecastView.vue`, `src/components/risk-forecast/**`
- Update checkboxes only: this plan and the parent plan gate note

**Interfaces:**

- Consumes: completed homepage changes and the unchanged risk analysis implementation.
- Produces: automated evidence, three desktop screenshots and a human-review handoff; no further page changes.

- [x] **Step 1: Normalize the remaining user-facing state copy**

In the homepage-only files, replace implementation-facing POI messages such as `正式 POI Catalog 加载失败` with natural Chinese such as `场所目录加载失败`. Preserve the error/retry behavior and do not hide the actual adapter error message when it is useful.

- [x] **Step 2: Run a source-level microcopy and font-size review**

Search only the modified homepage files for:

```powershell
Select-String -Path src/views/HomeView.vue,src/components/dashboard/*.vue -Pattern 'font-size:\s*(9|10)px|Catalog|CITY RISK OVERVIEW|查看热点分析|查看风险分析|区域平均 Rmax'
```

Expected: no modified homepage user-facing styles at 9–10px and no banned copy. Review every match; do not globally replace unrelated internal identifiers.

- [x] **Step 3: Confirm the risk-analysis scope is untouched**

Run:

```powershell
git diff -- src/views/RiskForecastView.vue src/components/risk-forecast
```

Expected: no new diff created by this plan. Existing pre-plan user changes, if any, must remain byte-for-byte intact and be documented separately.

- [x] **Step 4: Run automated verification**

Run:

```powershell
npm run test:unit -- --run src/views/HomeView.test.ts src/components/dashboard
npm run type-check
npm run build
git diff --check
```

Expected: all commands PASS. Do not claim completion if a command fails; diagnose only failures caused by this change and do not expand scope silently.

- [x] **Step 5: Run Impeccable detection once on the changed homepage targets**

Run:

```powershell
node C:\Users\yu\.codex\skills\impeccable\scripts\detect.mjs --json src/views/HomeView.vue src/components/dashboard src/assets/base.css src/assets/main.css
```

Review findings against the approved spec. Fix only verified homepage issues; record false positives. Do not rerun repeatedly to chase a numeric score.

- [ ] **Step 6: Capture desktop review evidence**

Use the same Guangzhou/2025/Q3 ready state where possible and capture the homepage at:

- 1920×1080
- 1440×900
- 1366×768

Also verify one error or empty state through the existing test evidence. Screenshots must show the complete title/filters, fixed risk map, four KPIs, selected-grid context, five-row ranking and the absence of a second bottom workspace. Do not open multiple visible browser windows; use one controlled session or ask the user for manual screenshots.

- [x] **Step 7: Submit the manual-review packet and stop**（2026-08-30 用户在当前任务中人工确认通过）

Report:

- module: `首页职责拆分`
- before baseline: `docs/qa-evidence/manual-review/longscreenshot_home.png` plus the latest user-provided current-home screenshot when available
- after screenshots at the three desktop widths
- actual modified files
- focused tests, type-check, build and diff-check results
- unchanged behavior: filtering, data loading, POI, map selection/tools/screenshot, spatial routes, MapGIS runtime and risk analysis page
- known issues, or `无已知问题`

Then stop and wait for the exact response `通过：首页职责拆分` or a scoped modification request. Do not continue Task 7 or any later page in the parent MosPulse plan.

> **MANUAL REVIEW GATE 状态（2026-08-30）：已通过。** 用户在当前任务中明确回复“通过”，确认首页 POI 空栏修复及当前首页职责拆分通过。未提供新的截图文件，因此不记录或虚构新的截图证据；截图复选框仍按事实保持未完成。本门禁关闭后仍不自动继续其他页面或模块。

## Definition of Done

- [x] 首页地图固定为风险等级且 MapGIS/POI/截图行为不回归
- [x] 首页四指标覆盖风险、热点、暴露和核查，不再重复平均 Rmax
- [x] 右侧为一个连续信息表面，指标一行、首页排行前三行、人口单位为万人；`RiskRankingCard` 仍保持通用
- [x] 首页不再有第二工作区，季度趋势责任保留在风险分析页（覆盖原“首页轻量季度态势摘要”要求）
- [x] 首页不重复渲染 AI 决策卡片，AI 决策仍从左侧导航进入（覆盖原“首页 AI 卡片入口”要求）
- [x] 首页用户可见文字无 9–10px、无实现术语和多余快捷入口
- [x] 风险分析页及其组件未被本轮修改
- [x] 定向测试、类型检查、构建和 diff 检查通过
- [ ] 三个桌面视口完成视觉检查
- [x] 已提交首页职责拆分人工审核材料并停止等待确认

## 人工审核修正：删除首页底部整排（2026-08-30）

本节追加记录本计划在人工审核阶段收到的受控修正，不抹除上方 Task 4 的历史执行记录。

- **产品决定：** 首页只承担 30 秒跨域态势总览与分流；不再渲染第二工作区，不在首页重复季度趋势或 AI 决策卡片。季度趋势留在风险分析页，AI 决策仍从左侧导航进入。
- **TDD RED：** 先更新 `src/views/HomeView.test.ts`，断言 `.dashboard-grid--bottom`、`.quarter-summary-stub` 和 `.insight-stub` 均不存在；运行 `HomeView.test.ts` 得到 2 个预期失败，另外 6 个既有首页行为用例通过。
- **TDD GREEN：** 从 `src/views/HomeView.vue` 移除 `DashboardQuarterSummary`、`AiInsightCard` 及其仅供 AI 卡片使用的 `insight` 计算和类型引用，同时删除 `.dashboard-grid--bottom`；保留 `/risk` 的 `spatialRoute`、地图、指标、连续右栏、网格摘要、排行、筛选、POI 与状态逻辑。两个组件文件及其测试保留。
- **定向结果：** GREEN 后 `HomeView.test.ts` 为 8/8 通过。
- **范围确认：** 未修改 `risk-forecast`、Adapter、Repository、Store、schema、路由、鉴权或 MapGIS runtime；未新增替代卡片、未做移动端优化、未启动浏览器或自动截图。
- **后续门禁：** 继续执行首页定向测试、type-check、build、`git diff --check`，并对 `HomeView.vue` 与本次实际受影响的首页组件运行一次 Impeccable detector；完成后回到“首页职责拆分”人工审核并停止。

本次修正执行复选框：

- [x] RED：先锁定首页不渲染第二工作区、季度摘要和 AI 卡片，并确认仅因旧底部整排存在而失败。
- [x] GREEN：移除首页底部整排及其专用依赖，保留 `/risk` 网格详情入口和既有地图、指标、右栏、排行、筛选、POI 与状态行为。
- [x] 定向单元测试、type-check、build、`git diff --check` 通过。
- [x] Impeccable detector 按本次受影响首页目标运行一次，结果为空。
- [ ] 用户手动重新截图并完成“首页职责拆分”人工审核。

## 人工审核修正：移除首页 POI 目录计数并收束排行（2026-08-30）

本节记录本次首页精简，不删除此前底部整排修正的历史记录。

- **删减原因：** “学校 7,983 / 医院 1,807 / 市场 2,030”是当前区域正式 POI 目录数量，不是风险暴露量；首页不再把这组目录规模放在风险摘要右栏，避免误导判断。
- **保留边界：** 地图 POI 搜索、定位、清除、错误重试和真实选中后的名称、类型、区县、网格上下文均保留；Adapter、VM、底层 POI 数据和 `DashboardPoiSummary` 的通用能力不变。
- **排行决定：** 首页仍使用“热点暴露区县排行”标题，但只由 `HomeView` 传入前三条；`RiskRankingCard` 继续保持通用，组件级五行能力和测试保留。
- **TDD RED：** 先在 `src/views/HomeView.test.ts` 加入目录计数不存在、选中 POI 上下文存在和前三条排行断言；运行单文件测试得到 2 个预期失败，其他 8 个首页行为测试通过。
- **TDD GREEN：** 仅从 `HomeView.vue` 移除 `DashboardPoiSummary` 的 `catalog`/`region-id` Props，并将排行切片从 5 条收束为 3 条；首页底部整排保持删除状态，未修改 `DashboardPoiSummary.vue`、`RiskRankingCard.vue`、Adapter、VM、路由、鉴权、MapGIS runtime 或其他页面。
- **验证结果：** 首页与 dashboard 定向测试 9/34 通过；完整前端单元测试 90/439 通过；`type-check` 通过；`build` 通过，数据准备质量为 `5 PASS / 0 FAIL`；构建仅有既有 MapGIS `eval` 和大分包警告；`git diff --check` 通过。
- **Impeccable：** 代码与文档修改完成后，只对实际受影响的首页目标运行一次 mechanical detector，结果为 `[]`；未启动浏览器、未自动截图。

### 本次新的人工审核点

- [x] 用户可见的 POI 目录数量不再出现在首页右栏。
- [x] 地图 POI 搜索与选中 POI 上下文仍可用并有测试覆盖。
- [x] 首页排行标题保持“热点暴露区县排行”，仅展示前三行；通用排行组件测试仍保持五行。
- [x] 首页底部季度趋势/AI 第二工作区继续不存在。
- [ ] 用户手动截图并审核首页：广州 / 2025 / Q3 ready，选中一个有效 POI 和网格，确认地图、四指标、连续右栏、前三行排行和无 POI 目录计数。

人工截图建议保存为：`docs/qa-evidence/change_manualreview/homepage-poi-ranking-v3.png`（桌面 1366×768）。提交后停止等待 `通过：首页职责拆分`，不继续任何其他页面。

## 人工复审修正：移除空的 POI 上下文占位（2026-08-30）

本节记录本次人工复审发现的布局占位问题，不改变前述 POI 目录删减和排行收束决定。

- **根因：** `HomeView.vue` 中 `aria-label="场所与网格上下文"` 的 `dashboard-side-section` 原先无条件渲染；`selectedPoi` 为空时 `DashboardPoiSummary` 不输出内容，导致右栏留下空白、分隔线和间距。
- **TDD RED：** 先在 `src/views/HomeView.test.ts` 增加初始无 POI 区块、选中有效 POI 后区块出现以及名称/类型/区县/网格上下文保留的断言；运行首页单测为 1 个预期失败、其余 10 个通过，失败点为初始外层 section 仍存在。
- **TDD GREEN：** 仅为该外层 section 增加 `v-if="selectedPoi"` 和 `data-home-poi-context="true"`；未删除 `DashboardPoiSummary`，未改变“当前选中网格风险摘要”区块及其空状态、排行、指标、MapGIS、Adapter、VM 或其他页面。
- **验证结果：** HomeView 单测 11/11 通过；首页与 dashboard 定向测试 9/35 通过；`type-check` 通过；`build` 通过，数据准备质量为 `5 PASS / 0 FAIL`；`git diff --check` 通过。构建仅保留既有 MapGIS `eval` 和大分包警告。
- **Impeccable：** 本轮不重复运行 detector；上一轮 detector 结果为 `[]`，本轮未启动浏览器或自动截图。

### 本次新的人工审核点

- [x] 未选中 POI 时，右栏不再渲染“场所与网格上下文”空区块，不留下空白分隔区域。
- [x] 选中有效 POI 后，该区块出现并保留名称、类型、区县和网格上下文。
- [x] “当前选中网格风险摘要”区块及其空状态提示仍保持存在和原有行为。
- [ ] 用户手动截图并审核首页：广州 / 2025 / Q3 ready，分别确认未选中 POI 的紧凑右栏，以及选中有效 POI 后的上下文区块。

- [x] **人工审核结论：** 2026-08-30 用户在当前任务中人工确认“通过”；未提供新的截图文件。

人工截图建议保存为（均为桌面 1366×768）：

- 未选中 POI：`docs/qa-evidence/change_manualreview/homepage-poi-context-v4-empty.png`
- 选中有效 POI：`docs/qa-evidence/change_manualreview/homepage-poi-context-v4-selected.png`

提交后停止等待 `通过：首页职责拆分`，不继续任何其他页面。
