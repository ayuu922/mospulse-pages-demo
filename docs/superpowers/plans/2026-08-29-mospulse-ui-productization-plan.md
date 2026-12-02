# MosPulse Full-Site UI Productization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在保留现有业务、数据和 MapGIS 行为的前提下，将全站用户可见品牌统一为“蚊风而动 MosPulse”，并按已确认规范完成一次克制、地图优先的 UI 产品化整理。

**Architecture:** 继续使用现有 Vue 3 壳层、路由、Pinia、Element Plus、ECharts 与 MapGIS 运行时。新增一个只承载用户可见品牌文案的轻量配置模块和两项稳定图片资源；页面改造以现有组件为边界，优先复用设计 token，通过定向测试锁定文案与行为，不重构业务数据流。

**Tech Stack:** Vue 3、TypeScript、Vite、Vue Router、Pinia、Element Plus、ECharts、MapGIS、Vitest、Vue Test Utils、CSS

**Spec:** `docs/superpowers/specs/2026-08-29-mospulse-ui-productization-design.md`

## Global Constraints

- 开始实施前必须完整阅读根目录 `AGENTS.md`、本计划和关联设计规范。
- 必须使用 `frontend-skill` 约束整体视觉方向，并使用 `impeccable` 的 clarify、shape、polish 方法完成最终审查。
- 当前仓库已有用户未提交改动。任何现有 diff 都属于用户资产；只做合并式编辑，不覆盖、不回退、不清理。
- 禁止使用 `git reset --hard`、`git checkout --`、全局替换旧品牌或其他可能覆盖用户工作的命令。
- 只修改用户可见品牌。内部 `mosquitoai` schema key、存储 key、类型字段、路由标识、API 标识、导出兼容约定和文件名一律保留。
- 不新增 UI 框架、在线字体、动效库、页面、业务模块或算法。
- 不修改 API、数据结构、鉴权、路由行为、MapGIS/Cesium 运行逻辑和风险计算逻辑。
- 三维页宇宙背景必须保留。
- 每个任务先写或更新测试并观察预期失败，再做最小实现让测试通过。
- 不运行会对整个脏工作区自动修复的全局 lint；仅使用定向检查或只读检查。
- 本计划不授权 commit、push、开分支或创建 PR。只有用户后续明确要求时才进行 Git 写操作。
- 不留下 TODO、占位文案、临时图片、被跳过的测试或 console 调试输出。
- 每个页面或独立模块完成后必须执行 Human Review Protocol，并等待用户明确通过；在收到通过前禁止开始下一模块。

---

## Human Review Protocol（硬性人工门禁）

人工审核是实施流程的一部分，不是最终阶段的可选检查。执行者必须按照以下顺序逐项交付：

> **2026-08-30 范围调整：** 后续页面修改与人工验收暂以桌面端为准，不新增或专门优化移动端窄屏；现有窄屏实现保留，不主动删除。此约定优先于后文尚未执行的窄屏检查步骤。

1. 品牌资源与全局壳层
2. 登录页
3. 三维风险命名与页面
4. 全局字体、间距、卡片和交互基础
5. 首页
6. 首页 MapGIS Cesium 运行时替换（独立人工审核模块）
7. 风险预测
8. 数据管理
9. 热点分析
10. 微生境分析
11. AI 辅助决策
12. 决策报告
13. 全站响应式、状态与最终一致性

每到标注为 **MANUAL REVIEW GATE** 的步骤，必须：

1. 完成当前模块的定向测试，不能用未测试版本请求审核。
2. 保持本地预览可访问，并说明进入当前页面的路径和必要操作。
3. 提供同状态修改前/修改后截图；桌面至少为 1440×900，响应式有改动时同时提供 390×844。
4. 列出当前模块的改动摘要、实际修改文件、测试命令与结果、刻意保持不变的业务行为、已知问题。
5. 明确输出：`等待人工审核，未通过前不会继续下一模块。`
6. 停止执行，不预先编辑下一模块。

只接受以下明确指令：

- `通过：<模块名>` — 勾选当前 gate 并进入下一模块。
- `修改：<模块名>——<具体意见>` — 只迭代当前模块，重新测试并再次请求审核。
- `暂缓：<模块名>` — 停止后续实施并保留现场。

不得把“测试通过”“没有回复”“看起来还行”或其他模糊表达自动视为通过。不得将多个未审核页面打包到同一个 gate。后续改动若影响已通过页面，必须说明影响并重新提交该页面审核。

人工审核报告使用以下固定格式：

```text
审核模块：<名称>
预览入口：<本地预览地址与页面路径>
本次变化：<2–5 条>
修改文件：<实际文件列表>
自动化检查：<命令与 PASS/FAIL>
保持不变：<业务、数据、路由或地图行为>
已知问题：<无已知问题，或逐条列出>
截图：<修改前/修改后，标注视口>

等待人工审核，未通过前不会继续下一模块。
```

---

## File Map

### Create

- `src/config/brand.ts` — 单一来源的用户可见品牌名称与副标题
- `src/config/brand.test.ts` — 锁定品牌文案并防止旧品牌进入展示配置
- `src/assets/mospulse-mark.png` — 用户提供的品牌图标
- `src/assets/mospulse-guangzhou.png` — 用户提供的广州城市插画
- `src/components/layout/AppSidebar.test.ts` — 锁定侧边栏插画、三维页名称与可访问文本
- `src/views/RiskForecastView.test.ts` — 锁定风险页关键层级和现有交互入口
- `src/views/HotspotAnalysisView.test.ts` — 锁定热点术语、中文解释与核心交互
- `src/views/AiDecisionView.test.ts` — 锁定 MosPulse 欢迎语和问答主工作区
- `src/views/DecisionBriefView.test.ts` — 锁定报告中文状态与建议标题

如果同名测试在实施时已经由用户创建，应更新现有测试，不得新建重复文件。

### Modify

- `index.html` — 浏览器页签标题
- `src/assets/base.css` — 全局字体栈、基础可读性、减少动效支持
- `src/assets/main.css` — 全局层级、间距、表面、焦点与响应式 token
- `src/components/layout/AppHeader.vue`
- `src/components/layout/AppHeader.test.ts`
- `src/components/layout/AppSidebar.vue`
- `src/components/layout/GlobalSearch.vue`（仅在搜索呈现需要同步时）
- `src/components/layout/GlobalSearch.test.ts`（仅与上述展示改动配套）
- `src/config/navigation.ts`
- `src/config/globalSearchCatalog.ts`
- `src/config/globalSearchCatalog.test.ts`
- `src/views/LoginView.vue`
- `src/views/LoginView.test.ts`
- `src/views/HomeView.vue`
- `src/views/HomeView.test.ts`
- `src/views/DataManagementView.vue`
- `src/views/DataManagementView.test.ts`
- `src/views/RiskForecastView.vue`
- `src/views/HotspotAnalysisView.vue`
- `src/views/MicrohabitatView.vue`
- `src/views/MicrohabitatView.test.ts`
- `src/views/AiDecisionView.vue`
- `src/views/RiskWebClientSceneView.vue`
- `src/views/RiskWebClientSceneView.test.ts`
- `src/views/DecisionBriefView.vue`
- `src/views/presentationCopy.test.ts`
- `src/adapters/processedReportMapper.ts`
- `src/adapters/processedReportMapper.test.ts`
- `src/mock/aiDecision.ts`
- `src/components/dashboard/MetricCard.vue`
- `src/components/dashboard/AiInsightCard.vue`
- `src/components/dashboard/RiskRankingCard.vue`
- `src/components/data-management/DataOverviewCard.vue`
- `src/components/hotspot-analysis/HotspotMetricCard.vue`
- `src/components/microhabitat/RiskExplanationCard.vue`
- `src/components/risk-forecast/ForecastDataOverviewCard.vue`
- `src/components/risk-forecast/ForecastMetricCard.vue`
- `src/components/risk-forecast/ModelEvaluationCard.vue`

组件文件只在实际存在本轮审查问题时修改。不要为了“统一”而机械触碰全部文件。

### Preserve Unless Proven Necessary

- `src/components/brand/GuangzhouSkyline.vue` — 可在侧边栏不再引用后保留，避免未经授权的删除
- `src/map/**`、`src/config/mapGisRuntime.ts`、`src/components/risk-scene/MapGisRiskSceneRuntime.vue` — 仅测试展示层改动时读取，不改运行逻辑
- `src/auth/**`、`src/router/**` — 保留现有演示登录和路由行为

---

## Task 0: Establish a Safe Baseline

**Files:**

- Read: `AGENTS.md`
- Read: `docs/superpowers/specs/2026-08-29-mospulse-ui-productization-design.md`
- Read: `docs/superpowers/plans/2026-08-29-mospulse-ui-productization-plan.md`
- Inspect: all files listed under File Map that already have uncommitted changes

- [x] **Step 1: Confirm repository and working tree**

Run from `D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend`:

```powershell
git status --short
git diff --stat
git diff -- src/components/layout/AppHeader.vue src/views/LoginView.vue src/views/RiskWebClientSceneView.vue src/router/index.ts
```

Expected: the known user changes remain visible, including header/login/MapGIS/router work. Record the list in the task notes; do not modify anything yet.

- [x] **Step 2: Read the current implementation before planning line-level edits**

Read the current versions of the shared shell, all nine views, relevant tests, navigation/search config, report mapper, mock copy and CSS files. Treat current source—not this plan’s assumptions—as authoritative for component structure.

- [x] **Step 3: Run the baseline checks**

```powershell
npm run test:unit -- --run
npm run type-check
npm run build
```

Expected: capture exact pass/fail state before changes. Pre-existing failures must be separated from new failures; do not repair unrelated baseline issues.

- [x] **Step 4: Capture baseline screenshots**

Start the existing app through its documented command and capture the same representative state at 1920×1080, 1440×900, 1366×768 and 390×844. At minimum include login、首页、数据管理、风险预测、热点分析、微生境、AI、三维风险和决策报告。

Expected: a baseline set usable for same-state comparison. Do not change data or filters between before/after captures.

---

## Task 1: Stabilize Brand Assets and Presentation Constants

**Files:**

- Create: `src/config/brand.ts`
- Create: `src/config/brand.test.ts`
- Create: `src/assets/mospulse-mark.png`
- Create: `src/assets/mospulse-guangzhou.png`

- [x] **Step 1: Write the failing brand contract test**

Test exact values:

```ts
productBrand.name === '蚊风而动 MosPulse'
productBrand.shortName === 'MosPulse'
productBrand.subtitle === '城市蚊媒风险空间智能研判与辅助决策平台'
```

Also assert that the exported user-visible values do not contain `MosquitoAI`.

- [x] **Step 2: Run the test and observe the expected failure**

```powershell
npm run test:unit -- --run src/config/brand.test.ts
```

Expected: FAIL because `src/config/brand.ts` does not exist.

- [x] **Step 3: Implement the minimal brand config**

Export one immutable object named `productBrand`. Do not add internal IDs, storage keys or product behavior to this module.

- [x] **Step 4: Copy the approved source images without recompression**

```powershell
Copy-Item -LiteralPath 'C:\Users\yu\AppData\Local\Temp\codex-clipboard-a284d984-ec79-4a40-b400-bcd2b39fefe5.png' -Destination 'src\assets\mospulse-mark.png'
Copy-Item -LiteralPath 'C:\Users\yu\AppData\Local\Temp\codex-clipboard-344958a4-cf33-4fab-abd5-3f9be6c8cd3a.png' -Destination 'src\assets\mospulse-guangzhou.png'
```

Expected: the mark remains 1254×1254 and the city illustration remains 664×1030. If either source no longer exists, stop this task and request the images again; do not substitute.

- [x] **Step 5: Run the focused test**

```powershell
npm run test:unit -- --run src/config/brand.test.ts
```

Expected: PASS.

---

## Task 2: Unify the Shared Shell and Browser Title

**Files:**

- Modify: `index.html`
- Modify: `src/components/layout/AppHeader.vue`
- Modify: `src/components/layout/AppHeader.test.ts`
- Modify: `src/components/layout/AppSidebar.vue`
- Create or modify: `src/components/layout/AppSidebar.test.ts`
- Read only unless required: `src/components/brand/GuangzhouSkyline.vue`

- [x] **Step 1: Update tests first**

Add assertions that:

- header renders `mospulse-mark.png`
- header shows the exact main name and subtitle
- header no longer renders user-visible `MosquitoAI`
- side rail renders `mospulse-guangzhou.png` with meaningful alt text or decorative empty alt, depending on final semantics
- navigation and status remain available

- [x] **Step 2: Run the focused tests and observe the expected failures**

```powershell
npm run test:unit -- --run src/components/layout/AppHeader.test.ts src/components/layout/AppSidebar.test.ts
```

Expected: FAIL on the new brand and illustration assertions.

- [x] **Step 3: Implement the header brand block**

Use `productBrand` for text and the approved mark asset. Preserve the existing search, user controls, layout events and responsive behavior. Merge with the current uncommitted `AppHeader.vue`; do not replace the file wholesale.

- [x] **Step 4: Implement the sidebar illustration replacement**

Replace the rendered skyline component with the approved city PNG. Keep the current navigation and system status behavior. Use object positioning/fade so the illustration is supportive and does not become a framed card.

- [x] **Step 5: Set the browser title**

Change the static Vite title to a concise user-facing value such as `蚊风而动 MosPulse` without changing app bootstrap behavior.

- [x] **Step 6: Run the focused tests**

```powershell
npm run test:unit -- --run src/config/brand.test.ts src/components/layout/AppHeader.test.ts src/components/layout/AppSidebar.test.ts
```

Expected: PASS.

- [x] **MANUAL REVIEW GATE: 品牌资源与全局壳层**（用户已确认通过）

按 Human Review Protocol 提交顶部品牌区、侧边栏城市插画和浏览器标题的审核材料。确认搜索、导航、用户控制和系统状态未变。收到 `通过：品牌资源与全局壳层` 前，不得开始登录页。

---

## Task 3: Productize the Login Entry Without Changing Authentication

**Files:**

- Modify: `src/views/LoginView.vue`
- Modify: `src/views/LoginView.test.ts`
- Read only: `src/auth/**`
- Read only: `src/router/demoAuthGuard.ts`
- Read only: `src/router/index.ts`

- [x] **Step 1: Extend the existing login tests**

Assert that the page:

- renders the approved MosPulse mark, main name and subtitle
- does not show `DEMO_ONLY` or user-visible `MosquitoAI`
- keeps required account/password fields, validation, submit behavior and redirect behavior
- keeps the current demo credentials or demo-entry affordance exactly as required by the current tests

- [x] **Step 2: Run the test and observe the expected content failure**

```powershell
npm run test:unit -- --run src/views/LoginView.test.ts src/App.test.ts src/router/demoAuthGuard.test.ts
```

Expected: new visual-copy assertions fail; authentication behavior assertions remain at baseline.

- [x] **Step 3: Simplify the login composition**

Create one calm product-entry hierarchy: brand, short context, login form, necessary demo assistance. Remove repeated brand blocks, marketing-style hero prose and developer labels. Reuse existing form components and state.

- [x] **Step 4: Verify no authentication code changed**

```powershell
git diff -- src/auth src/router/demoAuthGuard.ts src/router/index.ts
```

Expected: no new diff from this task in auth or router behavior files.

- [x] **Step 5: Re-run the focused tests**

```powershell
npm run test:unit -- --run src/views/LoginView.test.ts src/App.test.ts src/router/demoAuthGuard.test.ts
```

Expected: PASS.

- [x] **MANUAL REVIEW GATE: 登录页**（用户已确认通过）

按 Human Review Protocol 提交登录页审核材料，同时列出账号校验、提交、会话和重定向测试结果。收到 `通过：登录页` 前，不得修改三维风险页面。

---

## Task 4: Correct Navigation, Search and Three-Dimensional Page Terminology

**Files:**

- Modify: `src/config/navigation.ts`
- Modify: `src/config/globalSearchCatalog.ts`
- Modify: `src/config/globalSearchCatalog.test.ts`
- Modify: `src/views/RiskWebClientSceneView.vue`
- Modify: `src/views/RiskWebClientSceneView.test.ts`
- Read only unless a test requires display synchronization: `src/components/risk-scene/MapGisRiskSceneRuntime.vue`

- [x] **Step 1: Write the terminology tests**

Assert the exact approved strings:

- navigation label `三维风险`
- navigation description `风险值立体展示`
- page title `三维风险可视化`
- page description `以颜色和柱体高度展示网格风险值，支持二维网格与三维柱体切换`

Assert that the affected user-facing output does not contain:

- `数字孪生`
- `候选场景`
- `MAPGIS WEBCLIENT SCENE CANDIDATE`
- unexplained `SceneView`

- [x] **Step 2: Run the focused tests and observe the expected failures**

```powershell
npm run test:unit -- --run src/config/globalSearchCatalog.test.ts src/views/RiskWebClientSceneView.test.ts
```

Expected: FAIL on old navigation/page terminology.

- [x] **Step 3: Apply presentation-only terminology changes**

Update navigation, global search and view copy. Keep route paths/names, MapGIS initialization, scene options, 2D/3D toggle, selection, details, loading, failure and recovery behavior unchanged.

- [x] **Step 4: Confirm protected behavior has no new diff**

```powershell
git diff -- src/map src/config/mapGisRuntime.ts src/components/risk-scene/MapGisRiskSceneRuntime.vue
```

Expected: no implementation changes caused by this task. Pre-existing user diff may still be present and must remain intact.

- [x] **Step 5: Re-run the focused tests**

```powershell
npm run test:unit -- --run src/config/globalSearchCatalog.test.ts src/views/RiskWebClientSceneView.test.ts src/components/risk-scene/MapGisRiskSceneRuntime.test.ts
```

Expected: PASS, including existing 2D/3D and runtime behavior tests.

- [x] **MANUAL REVIEW GATE: 三维风险命名与页面**（用户已确认通过）

按 Human Review Protocol 提交三维风险页面审核材料。人工检查加载完成后的风险网格/柱体状态，并确认二维/三维切换仍可用；不再要求补充加载中、加载失败或宇宙背景截图。收到 `通过：三维风险命名与页面` 前，不得开始全局视觉基础调整。

---

## Task 5: Establish Global Typography, Spacing and Interaction Discipline

**Files:**

- Modify: `src/assets/base.css`
- Modify: `src/assets/main.css`
- Modify only as needed: shared metric/card components listed in File Map
- Modify: `src/views/presentationCopy.test.ts`

- [x] **Step 1: Turn design rules into source-level guard assertions**

Extend `presentationCopy.test.ts` to target user-facing view/component files and reject the known banned decorative phrases. Do not create a broad assertion that rejects protected internal `mosquitoai` identifiers.

Add focused component assertions where practical for:

- semantic heading order
- visible labels for icon-only controls
- absence of decorative 9–10px eyebrow text in modified markup

- [x] **Step 2: Run the presentation test and observe expected failures**

```powershell
npm run test:unit -- --run src/views/presentationCopy.test.ts
```

Expected: FAIL while banned presentation copy remains.

- [x] **Step 3: Consolidate existing tokens**

Adjust existing CSS variables rather than introducing scattered values. Implement:

- Chinese-first system font stack
- page title 26–28px and section title 16–18px hierarchy
- body/table/form text minimum 12px
- consistent low-contrast borders and restrained shadows
- clear `:focus-visible`
- 160–180ms interaction transitions
- `prefers-reduced-motion` fallback

Avoid a full CSS rewrite. Preserve existing warm off-white/deep teal identity.

- [x] **Step 4: Normalize shared cards only where duplication is visible**

For each shared card touched, remove nested chrome, redundant headings or inconsistent metric typography without changing props, emitted events or data formatting APIs. Skip components that already meet the spec.

- [x] **Step 5: Run affected component tests and type-check**

```powershell
npm run test:unit -- --run src/views/presentationCopy.test.ts
npm run type-check
```

Expected: presentation guards PASS; type-check PASS or only the exact pre-existing baseline issue remains.

- [x] **MANUAL REVIEW GATE: 全局视觉基础**（用户已确认通过）

按 Human Review Protocol 使用同一个代表性页面展示字体、标题层级、卡片表面、焦点状态和减少动效效果；同时抽查顶部栏与侧边栏，避免全局 CSS 回归。收到 `通过：全局视觉基础` 前，不得开始首页调整。

---

## Task 6: Refine Home and Risk Forecast Around the Map

**Files:**

- Modify: `src/views/HomeView.vue`
- Modify: `src/views/HomeView.test.ts`
- Modify: `src/views/RiskForecastView.vue`
- Create or modify: `src/views/RiskForecastView.test.ts`
- Modify only if needed: `src/components/dashboard/**`
- Modify only if needed: `src/components/risk-forecast/**`

- [x] **Step 1: Add failing page-level tests**

Home assertions:

- no `CITY RISK OVERVIEW`
- map region remains the primary landmark
- primary action count is reduced without removing required navigation
- loading/error/empty/normal states remain distinguishable

Risk forecast assertions:

- map, selected-grid details, trend and Top 5 remain present
- duplicate historical-reconstruction notices are not rendered
- primary toolbar action remains accessible

- [x] **Step 2: Run the focused tests and observe expected failures**

```powershell
npm run test:unit -- --run src/views/HomeView.test.ts src/views/RiskForecastView.test.ts
```

Expected: FAIL only on the newly defined presentation contract.

- [x] **Step 3: Refine the home page**

Remove the English eyebrow, reduce same-weight shortcuts, make the map and key risk summary dominant, and align units/precision with existing formatter rules. Do not change data fetches or navigation targets.

- [x] **Step 4: Run the home page test**

```powershell
npm run test:unit -- --run src/views/HomeView.test.ts
```

Expected: PASS.

- [x] **MANUAL REVIEW GATE: 首页**

按 Human Review Protocol 提交首页审核材料，展示地图主次、关键指标、快捷操作以及至少一种非正常状态。收到 `通过：首页` 前，不得修改风险预测页。

> **2026-08-30 首页职责复审已重新打开：** 当前首页与风险分析页职责重复，旧的首页通过记录仅代表上一版视觉审核。执行并通过 `docs/superpowers/plans/2026-08-30-homepage-risk-role-separation-plan.md` 前，不得继续新的页面改动；风险分析页本轮只作只读对照。

> **2026-08-30 首页精简复审追加：** 首页右栏不再展示学校、医院、市场 POI 目录数量，避免与风险暴露量混淆；地图 POI 搜索和选中 POI 上下文保留。首页“热点暴露区县排行”只展示前三名，通用 `RiskRankingCard` 不改职责。本次变更形成新的首页人工审核点；截图由用户手动放入对应人工审核目录，审核提交后停止等待。

> **2026-08-30 首页职责拆分人工审核状态：已通过。** 用户在当前任务中明确回复“通过”，确认首页 POI 空栏修复及当前首页职责拆分通过。未提供新的截图文件，因此不记录或虚构新的截图证据；不得自动继续下一页面或模块。

> **2026-08-30 新增独立模块：首页 MapGIS Cesium 运行时替换。** 本模块仅替换首页地图渲染 runtime，不改变 DashboardMapPanel/HomeView 业务契约、风险分析页、正式三维页或 MapGIS 业务语义。执行计划见 `docs/superpowers/plans/2026-08-30-homepage-mapgis-cesium-plan.md`；完成自动化验证后必须单独提交 `首页 MapGIS Cesium 运行时替换` 人工审核，未通过前不得进入数据管理或其它模块。

- [x] **MANUAL REVIEW GATE: 首页 MapGIS Cesium 运行时替换**（2026-08-31 用户在当前任务中人工确认首页最终 zoom=10 通过；未提供新的截图文件，因此不虚构截图证据）

按独立计划提交默认近二维俯视、完整广州风险网格、网格/POI 联动、工具与 PNG 导出、MapGIS 原生标识/版权安全区及季度切换无残留的人工审核材料。2026-08-31 用户在当前任务中人工确认首页最终 zoom=10 通过；未提供新的截图文件，因此不虚构截图证据。截图由用户手动保存到 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-ready.png` 与 `homepage-mapgis-cesium-selected.png`；不自动打开浏览器、不自动截图、不自动继续下一模块。

- [x] **Step 5: Refine the risk forecast page**

Simplify the toolbar and repeated reconstruction wording. Keep map interaction, grid selection, details, trend and Top 5 behavior intact. Do not change risk values or time logic.

- [x] **Step 6: Run risk forecast tests**

```powershell
npm run test:unit -- --run src/views/RiskForecastView.test.ts src/components/risk-forecast
```

Expected: PASS.

- [x] **MANUAL REVIEW GATE: 风险预测**

按 Human Review Protocol 提交风险预测页审核材料，截图覆盖地图选择、详情、趋势和 Top 5，并确认风险值和时间逻辑未变。收到 `通过：风险预测` 前，不得修改数据管理页。

> **2026-09-10 风险页真实比例尺增量（当前独立人工审核）**：用户已确认热点页真实动态比例尺有效，批准在 `/risk` 复用同一 `MapView.toMap` 距离计算。仅新增风险地图左下动态比例尺；风险格网、POI、正式热点、区县边界、选中高亮、图层顺序、数据切换、地图交互和页面布局冻结。

- [x] RED：补充风险 runtime 真实 `toMap` 距离、view-change/zoom/zoom-end/map-move/map-move-end/resize、复位、无效读数隐藏、卸载解绑，以及 ForecastMapPanel 可见/隐藏行为测试。
- [x] GREEN：风险 runtime 复用共享比例尺算法和热点页调度模式；风险页当前无有效读数时隐藏；ForecastMapPanel 按相同位置、线条、字号和 m/km 格式渲染。
- [x] 验证：风险比例尺定向测试、风险/共享 MapGIS runtime 回归、热点真实比例尺回归、type-check、build-only、git diff --check。
- [ ] **MANUAL REVIEW GATE: 风险页真实比例尺**

人工只需复核 `/risk` 桌面宽屏初始视图、连续放大/缩小、南北拖动、选中格网定位、复位、切换季度/模式和窗口尺寸变化；比例尺应真实变化且不抖动。用户手动截图可保存为 `docs/qa-evidence/change_manualreview/risk-real-scale.png`。审核提交后立即停止等待，不自动继续其它模块。

---

## Task 7: Clarify Data, Hotspot and Microhabitat Workflows

**Files:**

- Modify: `src/views/DataManagementView.vue`
- Modify: `src/views/DataManagementView.test.ts`
- Modify: `src/views/HotspotAnalysisView.vue`
- Create or modify: `src/views/HotspotAnalysisView.test.ts`
- Modify: `src/views/MicrohabitatView.vue`
- Modify: `src/views/MicrohabitatView.test.ts`
- Modify: `src/components/microhabitat/RiskExplanationCard.vue`
- Create: `src/components/microhabitat/RiskExplanationCard.test.ts`
- Create: `src/components/microhabitat/MicrohabitatContributionPanel.vue`
- Create: `src/components/microhabitat/MicrohabitatContributionPanel.test.ts`
- Create: `src/components/microhabitat/MicrohabitatCompositionPanel.vue`
- Create: `src/components/microhabitat/MicrohabitatCompositionPanel.test.ts`
- Modify: `src/components/microhabitat/MicrohabitatComparison.vue`
- Modify: `src/components/microhabitat/HotspotMicrohabitatComparison.vue`
- Modify: `src/charts/GlobalAttributionChart.vue`
- Modify: `src/charts/ShapLocalChart.vue`
- Modify: `src/charts/MicrohabitatCompositionChart.vue`

- [ ] **Step 1: Add failing copy and hierarchy tests**

Data management:

- `通过 / 未通过` replaces user-visible `PASS / FAIL`
- import, overview and quality-check actions remain present
- decorative English eyebrow is absent

Hotspot analysis:

- `Getis-Ord Gi*` and `LISA` remain visible
- each has a concise Chinese context
- duplicate “正式结果” explanations are absent

Microhabitat:

- OOD、log-link、SHAP remain available
- key abbreviations have concise Chinese explanations
- developer-style capability-boundary wording and decorative English title are absent

- [ ] **Step 2: Run the focused tests and observe expected failures**

```powershell
npm run test:unit -- --run src/views/DataManagementView.test.ts src/views/HotspotAnalysisView.test.ts src/views/MicrohabitatView.test.ts
```

Expected: FAIL on current copy/hierarchy, while existing data behavior remains baseline.

- [x] **Step 3: Refine data management**

Use Chinese quality states, consolidate explanations and allow quality results to lead. Preserve import, validation and overview logic.

- [x] **Step 4: Run the data management test**

```powershell
npm run test:unit -- --run src/views/DataManagementView.test.ts
```

Expected: PASS.

- [ ] **MANUAL REVIEW GATE: 数据管理**

按 Human Review Protocol 提交数据管理页审核材料，展示导入、概览和质量检查层级，并确认数据处理逻辑未变。收到 `通过：数据管理` 前，不得修改热点分析页。

- [ ] **Step 5: Refine hotspot analysis**

Keep formal algorithm names, add short Chinese meaning, and clarify the relationship between map, right detail and bottom result area. Do not change algorithms, layers or filters.

- [ ] **Step 6: Run the hotspot analysis test**

```powershell
npm run test:unit -- --run src/views/HotspotAnalysisView.test.ts
```

Expected: PASS.

- [ ] **MANUAL REVIEW GATE: 热点分析**

按 Human Review Protocol 提交热点分析页审核材料，截图覆盖地图、右侧详情、底部结果以及 Getis-Ord Gi* / LISA 中文解释。收到 `通过：热点分析` 前，不得修改微生境页。

> **2026-09-09 热点页小字精简增量（当前独立人工审核）**：用户批准仅删除非必要说明文字并提高必要业务文字可读性；已冻结刚通过的 MapGIS 热点地图 runtime、底图、图层、相机、缩放、拖动、复位、选中高亮、区县边界和数据联动。

- [x] 先行 RED：为页面标题区、地图副标题/提示、指标卡、网格详情、三张热点图表和 Top 5 编写可见行为测试；现有实现按预期失败。
- [x] GREEN：删除英文眉题、重复说明条、重复地图副标题/点击提示、指标描述、详情说明、图表副标题、Top 5 说明/提示胶囊/行级小字；保留标题、筛选、算法控制、图例、坐标轴、tooltip、比例尺、重心数值、详情字段、POI 标签、Top 5 核心列和点击联动。
- [x] 可读性收紧：必要业务文字与图表辅助文字提升到 12px 或以上；删除后的页面不以装饰文本填充空白。
- [x] 验证：热点页/组件定向测试、热点 MapGIS 既有测试、正式热点 mapper/repository 回归、type-check、build-only、git diff --check。
- [ ] **MANUAL REVIEW GATE: 热点页小字精简**

人工只需复核热点分析页的文字删减、必要文字字号、删除后的垂直空白，以及地图/图表/详情/Top 5 仍然清晰；不需要重新审核被冻结的地图行为。收到用户明确通过前，不得继续微生境或其他模块。

> **2026-09-09 热点页真实比例尺单点修正（当前独立人工审核）**：用户指出原“0　5　10 km”是静态假比例尺。本次只接入 MapGIS WebClient `MapView.toMap` 的真实屏幕距离，冻结已通过的热点底图、格网、区县边界、选中高亮、点击、缩放、拖动、复位、导出和页面文案。

- [x] RED：补充真实米/公里刻度归一化、视图事件更新、无效坐标不显示静态值、销毁解绑，以及面板不再渲染静态比例尺的失败测试。
- [x] GREEN：新增纯比例尺计算工具；热点 runtime 监听 view-change、zoom、zoom-end、map-move、map-move-end、resize，并在 MapView 销毁/重建时解绑；面板只显示 runtime 传入的真实单段刻度。
- [x] 复位回归：`resetExtent` watcher 与公开复位动作均触发比例尺重算，验证底图范围变化后刻度同步更新。
- [x] 验证：热点地图/runtime 定向测试、MapGIS runtime 回归、type-check、build-only、git diff --check。
- [ ] **MANUAL REVIEW GATE: 热点页真实比例尺**

人工只需复核 `/hotspot` 桌面宽屏初始视图、连续放大/缩小、南北拖动、复位和窗口尺寸变化时，比例尺标签随底图真实距离变化且不再出现固定“0　5　10 km”；用户手动截图可保存为 `docs/qa-evidence/change_manualreview/hotspot-real-scale.png`。提交审核后立即停止等待，不自动继续其它模块。

> **2026-09-10 热点页 50:20:30 工作台与区县边界增量（当前独立人工审核）**：用户批准将热点页主工作区收敛为“地图 → 四项指标 → 网格详情”的 50:20:30 三栏结构，并用正式区县边界替换热点页的区县标注入口；冻结热点 MapGIS runtime、真实比例尺、格网/选中/详情/图表/排行和数据语义。

- [x] RED：补充真实挂载页面的三栏顺序、未就绪时稳定占位、指标无图标，以及热点地图使用 `hotspot:districts` 边界显隐入口的失败测试。
- [x] GREEN：页面改为 50:20:30 三栏工作台；指标改为单一纵向容器并移除图标；热点 ViewModel 输出 `hotspot:districts`，面板把该入口传给正式边界 runtime，兼容读取旧 `hotspot:label` 状态但不再挂载文字层。
- [x] 验证：热点布局/边界/MapGIS runtime/真实比例尺/数据链路定向测试、type-check、build-only、git diff --check。
- [ ] **MANUAL REVIEW GATE: 热点页 50:20:30 与区县边界**

人工复核 `/hotspot` 在 1366×768、1440×900、1920×1080 的地图约 50%、指标约 20%、详情约 30%；确认四项指标纵向排列且无图标，区县以边界线显示而非文字标注，地图标题/模式切换/图例/图层控制/真实比例尺、加载空态、选中详情和窗口缩放仍清晰。用户手动截图可保存为 `docs/qa-evidence/change_manualreview/hotspot-workbench-50-20-30.png`。提交审核后立即停止等待，不自动继续其它模块。

> **2026-09-10 热点页摘要栏 Top 3 布局修正（当前独立人工审核）**：用户确认保持 50:20:30 主工作区和“地图 → 摘要 → 详情”顺序；本次仅把中栏改为等高的“四项指标 + 区县热点暴露 Top 3”，冻结地图、区县边界、详情、数据源、筛选和联动。

- [x] RED：补充真实挂载断言，锁定指标行 label/value/unit 横排、摘要栏紧接 Top 3、排行只显示三条且无宽表头、底部全宽排行不存在、加载态中栏稳定保留；现有实现按预期失败。
- [x] GREEN：指标行改为左右同基线布局；中栏上下分区并与地图等高；HotspotTopTen 显示前三条紧凑列表，仅保留排名、区县、热点网格数和暴露人口；页面移除底部排行。
- [x] 验证：热点布局/排行定向测试、热点地图/真实比例尺/筛选联动回归、type-check、build-only、git diff --check。
- [ ] **MANUAL REVIEW GATE: 热点页摘要栏 Top 3**

人工复核 `/hotspot` 在 1366×768、1440×900、1920×1080：确认地图/摘要/详情仍约 50:20:30，摘要栏使用完整可用高度且底部无大片空白，四项指标约占上部 45% 并均匀分行，名称左、数值单位右且垂直居中，指标组与 Top 3 之间有清晰但克制的 `--space-6` 区块间隔，Top 3 三条在剩余高度内均匀分布且与地图顶底对齐，图表后无排行残留；同时确认加载/空数据、网格选择、筛选、真实比例尺和区县边界未回归。用户手动截图可保存为 `docs/qa-evidence/change_manualreview/hotspot-summary-top3.png`。提交审核后立即停止等待，不自动继续其它模块。

- [x] **Step 7: Refine microhabitat analysis**

Keep model terms and explanation data, translate their meaning for business users, and replace developer language with an “适用范围” presentation. Implement the page as three desktop workspaces: a 55:45 map/explanation area, tabbed environment contribution, and tabbed microhabitat composition/comparison. Do not change OOD/log-link/SHAP computation, chart inputs, MapGIS runtime behavior, or data contracts. Remove only the redundant selected-grid strip and page-level street-view workspace; leave the reusable street-view component and underlying fields intact.

- [x] **Step 8: Run the microhabitat test**

```powershell
npm run test:unit -- --run src/views/MicrohabitatView.test.ts
```

Expected: PASS.

> **2026-09-11 微生境分析产品化实施记录（本次执行）**
>
> - [x] **RED：** 在 `MicrohabitatView.test.ts` 锁定标题、无重复选中网格条、55:45 地图/解释顺序、三工作区入口和街景工作区移除；为 `RiskExplanationCard` 锁定 Top 3 双向因素、模型输出、业务归因结论和折叠适用范围；为两个新页签容器锁定单一可见图表与热点差异 Top 5。使用以下命令确认旧实现按预期失败：
>   `fnm exec --using v24.18.0 npm.cmd --prefix "D:\\yu\\Desktop\\MosquitoAI\\mosquito-ai-frontend" run test:unit -- --run src/views/MicrohabitatView.test.ts src/components/microhabitat/RiskExplanationCard.test.ts src/components/microhabitat/MicrohabitatContributionPanel.test.ts src/components/microhabitat/MicrohabitatCompositionPanel.test.ts`
> - [x] **GREEN：** 新增 `MicrohabitatContributionPanel` 与 `MicrohabitatCompositionPanel`，重组 `MicrohabitatView` 与 `RiskExplanationCard`，并将图表及比较表中的必要业务文字收紧到可读字号；页签默认局部/12 类构成，热点比较按差异绝对值取 Top 5。
> - [x] **数据与运行时边界：** 保留季度/全年选择、网格搜索、地图选择、区县边界、刷新、导出、2026 静态背景、加载/空数据/错误语义；未修改 Adapter、Repository、Store、schema、路由、鉴权或 MapGIS runtime。
> - [x] **验证：** 定向回归 11 个文件/33 个测试通过；`type-check`、`build-only` 和 `git diff --check` 通过。生产构建仅报告 MapGIS 依赖已有的 `eval` 与大 chunk 警告，无编译错误。
> - [x] **人工审核前置条件：** 定向回归、type-check、build-only 和 `git diff --check` 均通过，现提交桌面宽屏人工审核；不自动启动浏览器或截图。审核未通过前不得进入 AI 页面。

- [ ] **MANUAL REVIEW GATE: 微生境分析**

按 Human Review Protocol 提交微生境页审核材料，展示 OOD、log-link、SHAP 的中文解释和适用范围，并确认模型解释数据未变。收到 `通过：微生境分析` 前，不得修改 AI 页面。

---

## Task 8: Make AI and Report Outputs Calm, Traceable and Fully Branded

**Files:**

- Modify: `src/views/AiDecisionView.vue`
- Create or modify: `src/views/AiDecisionView.test.ts`
- Modify: `src/mock/aiDecision.ts`
- Modify: `src/views/DecisionBriefView.vue`
- Create or modify: `src/views/DecisionBriefView.test.ts`
- Modify: `src/adapters/processedReportMapper.ts`
- Modify: `src/adapters/processedReportMapper.test.ts`

> **2026-09-11 前置设计门禁（仅文档）：**
> 可信知识增强助手的独立 [设计文档](../../../../docs/superpowers/specs/2026-09-11-mospulse-grounded-assistant-design.md) 与 [实施计划](../../../../docs/superpowers/plans/2026-09-11-mospulse-grounded-assistant-plan.md) 已建立。该方案要求保留正式事实、规则、限制和行动契约，普通测试使用 Fake Provider，不在常规验证中调用真实 DeepSeek；Task 8 仍须等待该计划与后续人工审核明确授权，当前不代表已开始实施。

### 2026-09-15 AI 第一批低风险瘦身实施记录

本批次是 Task 8 的受控增量，只处理 `/ai` 的展示层与 AI 专用展示映射；不改变问答服务、后端接口、规则计算、原始字段、五个右侧页签或当前可回溯信息。后续三页签收束、快捷问题调整和决策报告仍未开始。

- [x] **RED：** 在 `AiDecisionView.test.ts`、`DecisionSupportPanel.test.ts`、`mockAdapter.test.ts` 与 `processedDecisionMapper.test.ts` 增加单行上下文、技术详情默认收起、内部术语不外显和 mock/processed 展示映射断言；确认原实现因副标题、状态横幅、四栏上下文、来源等级、重复现场提示与内部映射文案失败。
- [x] **GREEN：** 删除 AI 页副标题、长横幅和重复上下文，改为 `区域 · 年份季度 · 分析范围 · 数据口径` 单行；保留区县范围时不伪造网格编号；保留五个右侧页签，将规则 ID/版本/匹配事实/来源 ID 放入默认收起的“技术详情”；调整可读字号与 MosPulse 青绿色主操作；仅清理 AI 展示边界的 mock/processed 文案，并在右栏增加同等的旧 API 文案展示兜底，底层 `sourceLevel` 等字段继续保留。
- [x] **验证：** `fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/AiDecisionView.test.ts src/components/ai-decision/DecisionSupportPanel.test.ts src/components/ai-decision/DecisionConversation.test.ts src/adapters/mockAdapter.test.ts src/adapters/processedDecisionMapper.test.ts`（5 个文件、20 个测试通过）；补充文案契约与 processed AI 入口定向复核（2 个选中测试通过、其余历史集成用例跳过）；`type-check` 通过；`build-only` 通过；`git diff --check` 通过。未启动浏览器、未截图、未运行 detector。
- [x] **边界核对：** 仅在 AI 专用 adapter/mapper 的展示边界更新用户文案，未改变数据字段、规则计算或数据源选择；未修改 Repository、Store、schema、路由、鉴权、问答服务或其他页面；保留当前区县上下文修复、会话历史与回答来源字段。
- [x] **MANUAL REVIEW GATE: AI 第一批瘦身**

  用户手动审核 `/ai`，不自动启动浏览器或截图。请分别在 `1366×768`、`1440×900`、`1920×1080` 检查：网格研判与区县分析上下文行、问答空态与回答态、右侧五个页签、技术详情默认收起、规则/限制仍可访问、文字可读性、青绿色查询按钮，以及 mock/empty/error 状态不出现内部术语。截图由用户自行放入 `docs/qa-evidence/manual-review/ai-first-slimming/` 对应模块文件夹。收到 `通过：AI 第一批瘦身` 前，停止执行，不进入 Task 8 后续页面或三页签/快捷问题改造。

  > 2026-09-15 用户在当前任务中确认通过 AI 第一批瘦身及两处竖线返修；本次未新增截图证据文件。

### 2026-09-15 AI 第二批结构优化实施记录

本批次继续只处理 `/ai` 的对话空态、快捷问题、右侧信息架构和交互可靠性；保留第一批单行上下文、字体/配色、文案清理及两处竖线删除结果，不改后端问答协议、DeepSeek、事实/规则计算或其他页面。

- [x] **RED：** 为 `DecisionConversation.test.ts` 增加区县/网格空态、三条快捷问题、IME 组合态、loading 禁止清空/重复提交、长回答滚动起点的真实挂载断言；为 `DecisionSupportPanel.test.ts` 锁定三页签和“当前事实 → 使用边界与环境核查线索 → 技术详情”顺序；为 processed/mock mapper 和服务错误归一化补充展示契约。现有实现按预期失败。
- [x] **GREEN：** 空对话按范围显示居中引导并在有记录后消失；快捷问题固定为“解释当前风险 / 给出核查建议 / 查看重点暴露对象”，仍触发真实 `ask`；“证据/规则/限制”合并为“依据与边界”，保留正式事实、重点暴露对象、限制、环境线索和默认收起技术详情；IME 候选确认不提交，loading 时清空/快捷问题/查询/重新生成均受保护；长回答定位到新回答起点；简报入口改为单一 RouterLink；错误文案保持产品语言。
- [x] **验证：** `fnm exec --using v24.18.0 npm.cmd --prefix D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend run test:unit -- --run src/views/AiDecisionView.test.ts src/components/ai-decision/DecisionSupportPanel.test.ts src/components/ai-decision/DecisionConversation.test.ts src/adapters/processedDecisionMapper.test.ts src/adapters/mockAdapter.test.ts src/services/decisionAssistantService.test.ts src/composables/useDecisionAssistant.test.ts`（7 个文件、41 个测试通过）；文案契约与 processed AI 入口复核通过（2 个选中测试通过、其余历史集成用例跳过）；`type-check`、`build-only`、`git diff --check` 通过。生产构建仅保留既有 MapGIS `eval`、大 chunk 与动态导入提示。
- [x] **边界核对：** 未修改后端问答协议、Adapter/Repository 数据结构、Store、schema、路由、鉴权或其他页面；processed/mock 的快捷问题仅为 AI 展示文案调整，底层事实、规则、限制与选择网格事件保持不变。
- [x] **MANUAL REVIEW GATE: AI 第二批结构优化**

  用户手动审核 `/ai`，不自动启动浏览器或截图。请检查：区县研判空状态、网格核查空状态、已有长回答、loading/错误态、从“重点网格”切换网格；确认三页签内容顺序、三条快捷问题、IME 输入、清空/重试/重新生成禁用、简报入口和右侧事实/边界/技术详情仍可用。建议截图分辨率为 `1366×768`、`1440×900`、`1920×1080`，截图由用户放入 `docs/qa-evidence/manual-review/ai-second-structure/` 对应模块文件夹。收到 `通过：AI 第二批结构优化` 前，停止执行，不进入后续 Task 8 页面或其他模块。

  > 2026-09-15 用户在当前任务中确认通过 AI 第二批结构优化；本次未新增截图证据文件。

### 2026-09-15 全站主操作色统一与 AI 建议卡收尾记录

本次独立收尾只处理 `/risk`、`/hotspot`、`/microhabitat`、`/ai` 的普通主操作交互色与 AI 建议卡重复小字；不改变风险/热点/错误/警告/成功语义色、地图与图表序列色、MapGIS/Cesium 标识或任何数据契约。

- [x] **RED：** 在 `DecisionSupportPanel.test.ts` 增加真实建议卡断言：当动作的 `confidenceLabel` 为 `辅助信息` 时不渲染该重复小标签，但仍保留动作类型、标题和描述；当前实现按预期失败。
- [x] **GREEN：** 将 Element Plus 主操作色变量在 `src/assets/base.css` 中映射到现有 MosPulse 深青色 token，并调整 `src/main.ts` 的全局样式加载顺序使映射覆盖 Element Plus 默认蓝色；刷新/查询按钮、标签页选中态和普通 primary 交互共用该色阶，既有页面级青绿色 segmented/模式切换样式保持不变。`DecisionSupportPanel.vue` 仅在 `confidenceLabel === '辅助信息'` 时隐藏重复 `<small>`，不改字段、映射或后端契约。
- [x] **验证：** AI 建议卡定向测试 RED→GREEN 通过；随后运行四页面及 AI 相关定向测试、`type-check`、`build-only`、`git diff --check`。未启动浏览器、未截图、未运行 detector、未暂存或提交。
- [x] **边界核对：** 未修改 Adapter、Repository、Store、schema、路由、鉴权、MapGIS/Cesium runtime、风险/热点/微生境数据语义；导出/报告仍为次级白底描边，语义色保持原样。
- [ ] **MANUAL REVIEW GATE: 全站主操作色统一**

  用户手动审核桌面宽屏 `1440×900`：`/risk`、`/hotspot`、`/microhabitat` 的刷新按钮；`/ai` 的查询按钮、三页签选中态和建议卡。确认普通主操作为 MosPulse 青绿色，hover/active/focus/disabled 层级可读，导出/报告仍为次级白底描边，风险/热点/错误/警告/成功和地图图例颜色未被染色；AI 建议卡保留动作类型、标题、描述且不再显示重复“辅助信息”。用户手动截图可放入 `docs/qa-evidence/manual-review/primary-interaction-color/`。收到 `通过：全站主操作色统一` 前，停止执行，不继续其他模块。

  > 2026-09-15 用户在当前任务中确认上一轮全站主操作色任务已完成；本轮保留其 token、Element Plus 加载顺序和 AI 建议卡收尾成果，未新增截图证据文件。

### 2026-09-15 全局壳层与地图工程标签清理实施记录

本轮只处理全局顶栏、全局搜索、正式三维页常态工具栏和风险/热点/微生境地图的 ready 工程浮层；不改变业务数据、路由、鉴权、MapGIS/Cesium runtime、地图图层、选择联动或错误恢复路径。

- [x] **RED：** 为 `AppHeader.test.ts` 锁定无状态 pill/通知入口；为 `GlobalSearch.test.ts` 锁定桌面标签与输入框同一控制行；为 `RiskWebClientSceneView.test.ts` 锁定 `/scene` 常态无返回二维入口且既有错误恢复入口保留；新增 `BaseMap.test.ts` 验证 ready 可按宿主配置隐藏、error 仍显示重试；为风险/热点/微生境地图面板锁定启用共享 ready 隐藏能力。首轮运行 7 个文件/38 个测试时按预期出现 7 项失败。
- [x] **GREEN：** 删除 AppHeader 的更新时间/演示模式 pill、通知铃铛及死样式；将 GlobalSearch 的桌面标签与输入框包入同一控制行，移动端继续使用原单输入弹层；删除 `RiskWebClientSceneView` 常态 `scene-navigation` 与其占位布局，保留 runtime 错误面板中的重试/返回二维；BaseMap 新增 `showReadyStatus` 能力，三个地图面板传入 `false`，只隐藏 ready 浮层，异常/空态/离线状态继续由 MapStatus 接管；复审修正后将用户区独立放入顶栏最右侧列。
- [x] **验证：** 初始 RED 定向测试按预期失败；最终定向回归 8 个文件/44 个测试通过，`type-check`、`build-only`、`git diff --check` 均通过。未启动浏览器、未截图、未运行 Impeccable detector、未暂存或提交；生产构建仅保留既有 MapGIS `eval`、大 chunk 与动态导入提示。
- [x] **边界核对：** 保留地图标题、ARIA 地图名称、图例、图层控制、比例尺、复位、网格/POI/区县边界和各模式业务信息；保留 loading/empty/error/offline 与重试；未改 mock/dashboard 元数据契约，只停止渲染本轮指定的顶栏工程入口。
- [x] **MANUAL REVIEW GATE: 全局壳层与地图标签清理**

  用户手动审核桌面宽屏 `1440×900`：全局顶栏与全局搜索；`/scene` 常态筛选位置和三维错误恢复；`/risk` 监测风险/历史重建/2026 风险展望三种模式；`/hotspot` Gi*/LISA/热点变化三种模式；`/microhabitat` 当前季度与全年/相关地图模式。确认顶栏不再有更新时间、演示模式、通知入口，搜索标签与输入框同排且搜索功能正常；用户区位于顶栏最右侧；三类地图 ready 状态无工程来源浮层，地图标题、图例、图层、比例尺、复位、业务数据与错误重试仍在；三维常态无返回二维入口但错误面板仍可返回二维。截图可由用户手动保存到 `docs/qa-evidence/manual-review/global-shell-map-labels/`。本轮人工确认其余壳层与地图标签清理通过，并完成用户区最右侧布局修正；未新增截图证据文件，当前门禁关闭，不继续其他模块。

- [ ] **Step 1: Write failing AI presentation tests**

Assert that:

- input and answer regions are present and labeled
- welcome text uses MosPulse
- `TRACEABLE DECISION SUPPORT` and user-visible `MosquitoAI` are absent
- evidence, rules and limitations remain accessible
- prompt chips do not overwhelm the primary input region

- [ ] **Step 2: Write failing report presentation tests**

Assert that:

- product signature uses MosPulse
- raw `not_available` is rendered as natural Chinese
- `核查与处置建议` replaces `候选核查建议`
- Rmax、人口和贡献度 retain their data values and show consistent units/precision

- [ ] **Step 3: Run the focused tests and observe expected failures**

```powershell
npm run test:unit -- --run src/views/AiDecisionView.test.ts src/views/DecisionBriefView.test.ts src/adapters/processedReportMapper.test.ts
```

Expected: FAIL on old brand/copy and raw status presentation.

- [ ] **Step 4: Refine AI decision support**

Make the composer and answer the dominant workspace. Reduce prompt-chip count and right-side microcopy. Keep evidence, rule and limitation data intact, using secondary hierarchy or existing disclosure behavior rather than deleting traceability.

- [ ] **Step 5: Run the AI page test**

```powershell
npm run test:unit -- --run src/views/AiDecisionView.test.ts
```

Expected: PASS.

- [ ] **MANUAL REVIEW GATE: AI 辅助决策**

按 Human Review Protocol 提交 AI 页面审核材料，展示输入、回答、证据、规则与限制的层级，并确认追溯信息仍可访问。收到 `通过：AI 辅助决策` 前，不得修改决策报告。

- [x] **Step 6: Refine report presentation and mapper output**

Update only presentation mappings and labels. Do not rename raw input fields or alter calculations. Ensure `not_available` conversion occurs at the presentation boundary, not by mutating source data.

- [x] **Step 7: Run report tests**

```powershell
npm run test:unit -- --run src/views/DecisionBriefView.test.ts src/adapters/processedReportMapper.test.ts
```

Expected: PASS.

### 2026-09-15 决策报告一页式重做实施记录（本次续跑）

本次接手时报告相关文件已有一版未完成的一页式实现和配套测试；先核对其工作树差异，保留所有其它页面、MapGIS、AI、鉴权、路由和数据链改动，仅在报告展示边界补齐缺口。

- [x] **RED：** 在 `DecisionBriefView.test.ts` 增加 2026 静态微生境标题必须为“静态微生境背景”、区域汇总不得渲染“区域汇总级”的真实挂载断言；在 `processedReportMapper.test.ts` 增加广州市区域汇总上下文覆盖。使用 `fnm exec --using v24.18.0 npm.cmd --prefix "D:\\yu\\Desktop\\MosquitoAI\\mosquito-ai-frontend" run test:unit -- --run src/views/DecisionBriefView.test.ts src/adapters/processedReportMapper.test.ts` 验证：2 个文件、9 个测试中 2 项按预期失败，失败原因分别为旧标题和区域级别后缀拼接。
- [x] **GREEN：** 报告证据区对区域汇总单独呈现“区域汇总”，不追加“级”；2026 分支标题改为“静态微生境背景”。保留已存在的一页 A4 结构、MosPulse 品牌、自然中文映射、历史/展望/区域分支、五项建议上限、打印入口、错误脱敏和底层报告数据链。
- [x] **报告边界：** `processedReportMapper` 仅负责 DTO 到展示 VM 的映射；保留原始报告字段在数据链中供审计，不修改 Repository、Store、schema、路由、鉴权、风险计算、MapGIS 或 DeepSeek。
- [x] **验证：** 报告页与 mapper 定向回归、报告 Repository/空间路由/展示文案/决策映射回归、`type-check`、`build-only` 和前端仓库 `git diff --check` 均通过；生产构建仅保留既有 MapGIS 依赖 `eval`、大 chunk 与动态导入提示。

- [ ] **MANUAL REVIEW GATE: 决策报告**

按 Human Review Protocol 提交 `/report` 桌面宽屏人工审核：分别打开 2025 网格、2026 网格和广州市/区县区域汇总，确认一页结构顺序、MosPulse 署名、中文状态、单位/精度、环境关联线索的历史/展望边界、最多五项核查建议、错误重试和打印入口。用户手动打印或保存 PDF 到 `docs/qa-evidence/manual-review/decision-brief/`，建议至少检查 `1440×900` 与 `1920×1080` 屏幕预览；不自动启动浏览器、不自动截图。收到 `通过：决策报告` 前，不得开始全站响应式与一致性审查。

---

## Task 9: Audit Responsive States, Keyboard Access and Cross-Page Consistency

**Files:**

- Modify only files with a verified issue from Tasks 2–8
- Modify paired tests for every behavior or copy change

- [ ] **Step 1: Check the four required states on each main workspace**

For map, table, AI and report regions, verify loading、empty、error and normal states. Add or update tests only where a state is currently ambiguous or regressed.

- [ ] **Step 2: Check keyboard paths**

Verify header search, navigation, form fields, filters, map-mode toggles, prompt actions, disclosure controls and retry buttons. Add accessible names to icon-only controls and preserve visible focus.

- [ ] **Step 3: Check responsive layouts**

Review 1920×1080, 1440×900, 1366×768 and 390×844. Fix only verified overflow, clipping, overlap or unreachable controls. On mobile, stack work areas or make internal regions deliberately scrollable; do not globally shrink text below the spec.

- [ ] **Step 4: Re-run all affected tests after the correction batch**

```powershell
npm run test:unit -- --run src/components/layout src/views src/adapters/processedReportMapper.test.ts src/config
```

Expected: PASS. If the command pattern is unsupported by the local Vitest version, run the explicit affected test files instead of changing package scripts.

- [ ] **MANUAL REVIEW GATE: 全站响应式、状态与最终一致性**

按 Human Review Protocol 提交四个目标视口的全站抽查，列出是否影响任何已经通过的页面。若有影响，先重新打开对应页面 gate；收到 `通过：全站响应式、状态与最终一致性` 前，不得进入最终完成验证。

---

## Task 10: Final Verification and Visual Acceptance

**Files:**

- Review: all changed files
- Do not create production changes unless a verification issue is confirmed

- [ ] **Step 1: Search presentation copy without global replacement**

```powershell
rg -n "MosquitoAI|CITY RISK OVERVIEW|TRACEABLE DECISION SUPPORT|MAPGIS WEBCLIENT SCENE CANDIDATE|候选场景|数字孪生|DEMO_ONLY|not_available|PASS|FAIL" src index.html
```

Expected: no banned user-visible occurrence remains. Internal compatibility occurrences are reviewed one by one and intentionally preserved.

- [ ] **Step 2: Run Impeccable detection once on the final changed UI targets**

```powershell
node C:\Users\yu\.codex\skills\impeccable\scripts\detect.mjs --json src/views src/components/layout src/components/dashboard src/components/data-management src/components/hotspot-analysis src/components/microhabitat src/components/risk-forecast src/assets/base.css src/assets/main.css
```

Expected: review every finding. Fix only findings that violate the approved design spec; do not mechanically chase false positives or change business behavior.

- [ ] **Step 3: Run the complete automated suite**

```powershell
npm run test:unit -- --run
npm run type-check
npm run build
git diff --check
```

Expected: all commands PASS. If a baseline failure from Task 0 remains, document evidence that it is unchanged and do not claim a clean completion without user acknowledgment.

- [ ] **Step 4: Perform one batched visual review**

This is a final confirmation pass and cannot replace the page-level manual gates. Capture all affected pages at the four required viewports using the same data/state as the baseline. Review in one batch for:

- exact MosPulse brand and image placement
- heading hierarchy and minimum readable text size
- removal of decorative English eyebrows and redundant microcopy
- map/table/chat/report dominance
- consistent units and precision
- all four UI states
- focus visibility and control reachability
- overflow, clipping and overlap
- preserved three-dimensional universe background

- [ ] **Step 5: Apply one consolidated correction batch**

Make only evidence-backed visual corrections. Update paired tests whenever copy, semantics or behavior changes.

- [ ] **Step 6: Run a confirmation pass**

Repeat the focused tests for corrected files, then re-run `npm run type-check` and `npm run build`. Capture only the corrected screens needed to confirm the fixes.

- [ ] **Step 7: Review the final diff for scope and user-change preservation**

```powershell
git status --short
git diff --stat
git diff --check
```

Inspect the complete diff. Confirm:

- only approved presentation files and assets changed
- no internal `mosquitoai` identifier was renamed
- no route, auth, data or MapGIS behavior changed
- no user-authored pre-existing change was removed
- no TODO, placeholder, skipped test or debug output remains
- no commit or push was performed

---

## Definition of Done

- [ ] 全站用户可见品牌统一为 `蚊风而动 MosPulse`
- [ ] 顶部图标和侧边栏城市插画使用用户指定图片
- [ ] 登录、首页、数据、风险、热点、微生境、AI、三维风险和报告均符合设计规范
- [ ] 三维页使用准确名称，且宇宙背景和 MapGIS 行为保留
- [ ] 字体、配色、布局、卡片层级和动效保持现有风格但更克制
- [ ] 无莫名英文眉题、过小装饰字、重复说明和过满页面
- [ ] 现有功能、数据、路由、鉴权和地图逻辑无回归
- [ ] 定向测试、完整单测、类型检查、构建和 diff 检查通过
- [ ] 四个视口完成同状态视觉对比和确认
- [ ] 现有未提交用户改动完整保留
- [ ] 所有 13 个人工审核 gate 均收到用户明确通过；受后续改动影响的页面已重新审核
- [ ] 未经授权没有 commit、push 或 PR

## Recommended Luna Execution Prompt

在 Codex 中选择 Luna，并将 reasoning effort 设为 max，然后使用：

```text
请在 D:\yu\Desktop\MosquitoAI\mosquito-ai-frontend 中执行 MosPulse 全站 UI 产品化计划。

先完整阅读：
1. AGENTS.md
2. docs/superpowers/specs/2026-08-29-mospulse-ui-productization-design.md
3. docs/superpowers/plans/2026-08-29-mospulse-ui-productization-plan.md

使用 frontend-skill、impeccable 和 superpowers:executing-plans，从 Task 0 开始严格按复选框顺序执行。先保护并记录现有未提交改动；所有改动必须采用 TDD，保持业务、数据、路由、鉴权和 MapGIS 行为不变。三维页保留宇宙背景。不要全局替换 mosquitoai，不要 commit 或 push。每完成一个 Task，更新计划复选框并报告测试结果；发现与现有用户改动冲突时先停止该文件并说明。

严格执行 Human Review Protocol：每完成一个页面或独立模块就提交预览、修改前后截图、改动文件和测试结果，然后停止。只有收到我明确回复“通过：模块名”后才能继续下一模块；收到修改意见时只迭代当前模块。不得把多个未审核页面合并处理。
```
