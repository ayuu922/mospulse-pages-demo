# M8.2 成果输出闭环实施计划

> 已获用户批准在当前 Frontend 工作区按方案 A、TDD 方式实施；本计划不创建 commit。

**Goal:** 建立正式、可追溯、可离线演示的报告、CSV 与地图图片输出闭环。

**Architecture:** 构建期生成报告轻量分片；Repository 只加载当前上下文；Mapper 统一业务语义；页面仅消费 ViewModel；导出工具只格式化当前页面正式数据。

**Tech Stack:** Vue 3、TypeScript、Pinia、Vue Router、Element Plus、Vitest、浏览器 Blob/Canvas/Print API。

---

### Task 1：报告契约与轻量资产

**Files:**
- Create: `src/types/processedReport.ts`
- Create: `src/types/viewModels/report.ts`
- Create: `scripts/generate-processed-report-assets.mjs`
- Create: `scripts/validate-processed-report-assets.mjs`
- Modify: `package.json`
- Test: `src/__tests__/processedReportAssets.spec.ts`

1. 先写资产结构、时间片、轻量字段、2026 无 attribution 的失败测试。
2. 运行专项测试确认 RED。
3. 实现生成与校验脚本，接入 `data:prepare`/`data:validate`。
4. 运行脚本与专项测试确认 GREEN。

### Task 2：Repository 与 Mapper

**Files:**
- Create: `src/repositories/processedReportRepository.ts`
- Create: `src/adapters/processedReportMapper.ts`
- Modify: `src/adapters/dataAdapter.ts`
- Modify: `src/adapters/processedAdapter.ts`
- Test: `src/__tests__/processedReportRepository.spec.ts`
- Test: `src/__tests__/processedReportMapper.spec.ts`

1. 先写当前分片加载、grid index、区域汇总、2026 边界、缺失章节裁剪测试。
2. 运行确认 RED。
3. 最小实现 Repository/Mapper 与 processedAdapter 入口。
4. 运行确认 GREEN，并确保 processed 模式无 mock fallback。

### Task 3：`/report` 与打印闭环

**Files:**
- Create: `src/views/DecisionBriefView.vue`
- Modify: `src/router/index.ts`
- Modify: `src/router/spatialRouteContext.ts`
- Modify: `src/views/AiDecisionView.vue`
- Test: `src/__tests__/DecisionBriefView.spec.ts`
- Test: `src/__tests__/spatialRouteContext.spec.ts`

1. 先写 deep link、历史/2026语义、A4打印、AI入口测试并确认 RED。
2. 实现只读报告页、状态处理、打印按钮和 AI 跳转。
3. 确认报告不触发 DeepSeek，2026 不显示 SHAP/环境归因。

### Task 4：CSV 导出

**Files:**
- Create: `src/utils/resultExport.ts`
- Modify: `src/views/RiskForecastView.vue`
- Modify: `src/views/HotspotAnalysisView.vue`
- Modify: `src/views/MicrohabitatView.vue`
- Test: `src/__tests__/resultExport.spec.ts`

1. 先写 CSV 转义、BOM、文件名、当前筛选、H90 非正式热点、2026 微生境边界测试。
2. 实现通用 Blob 下载与三个页面的 VM→CSV 映射。
3. 运行专项测试确认 GREEN。

### Task 5：首页 Canvas PNG

**Files:**
- Modify: `src/components/map/GeoJsonGridRenderer.vue`
- Modify: `src/components/dashboard/DashboardMapPanel.vue`
- Modify: `src/views/HomeView.vue`
- Test: `src/__tests__/dashboardMapExport.spec.ts`

1. 先写公开捕获接口、无 Canvas/空 Blob 错误测试并确认 RED。
2. 通过 `defineExpose` 逐层暴露 `toBlob` 捕获，不重构地图。
3. 将首页按钮改为“保存地图图片”；Scene 截图保持 P1。

### Task 6：回归与浏览器验收

1. 串行运行 `npm run data:prepare`、`npm run data:validate`、`npm run test:unit -- --run`、`npm run type-check`、`npm run lint`、`npm run build`、`git diff --check`。
2. 浏览器核验 2025Q3 `R098_C041` 与 2026Q2 `R087_C036`，检查报告、CSV、PNG、A4打印和控制台。
3. 检查 Root/Frontend status，确认无 Root 修改、无生成资产和秘密进入 Git；停止，不 commit。
