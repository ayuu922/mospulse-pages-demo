# Historical Risk Estimation Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有风险预测中心接入 2022—2025 历史风险推演，并保持监测风险链路和统计口径不变。

**Architecture:** 扩展现有 processed manifest、repository、adapter 和 mapper；不增加平行数据架构。页面只增加私有数据模式状态，所有 CSV 字段在构建资产和适配层消化。

**Tech Stack:** Vue 3、TypeScript、Pinia、Element Plus、ECharts、Vitest、Node.js 构建脚本。

## Global Constraints

- 只修改 `mosquito-ai-frontend` 仓库；根核心仓库保持只读。
- 不接入 2026、热点、SHAP、AI、数据库或模型验证指标。
- 不安装新依赖；生成资产不提交 Git。
- 风险分类仅使用 `src/config/riskClassification.ts`。
- 完成后执行五项命令、两种桌面分辨率浏览器检查并提交一次前端 commit。

---

### Task 1: 历史推演资产契约

**Files:**
- Modify: `scripts/generate-processed-risk-assets.mjs`
- Modify: `scripts/validate-processed-risk-assets.mjs`
- Modify: `src/types/processedRisk.ts`
- Test: `src/repositories/processedRiskRepository.test.ts`

**Interfaces:**
- Produces: `historicalEstimationFiles`, `historicalEstimationCount`, `historicalModelVersion` manifest 字段。
- Produces: `ProcessedRiskEstimation` DTO。

- [ ] 先增加 repository 契约测试，要求 manifest 能定位历史推演分片。
- [ ] 运行定向测试并确认因契约缺失而失败。
- [ ] 扩展生成脚本，读取根 processed prediction CSV 并生成 16 个紧凑分片。
- [ ] 扩展校验脚本检查 16×7,866、主键、grid_id、数值和版本。
- [ ] 扩展 TypeScript manifest 与 DTO 类型。
- [ ] 执行 `npm run data:prepare` 与 `npm run data:validate`。

### Task 2: Repository 按模式加载

**Files:**
- Modify: `src/repositories/processedRiskRepository.ts`
- Modify: `src/repositories/processedRiskRepository.test.ts`
- Modify: `src/types/processedRisk.ts`

**Interfaces:**
- Consumes: `RiskDataModeVM = 'monitoring' | 'historical-estimation'`。
- Produces: `loadForecastDataset(year, quarter, dataMode)`，返回带模式区分的 dataset。

- [ ] 增加监测与历史分片选择、缓存及四季度趋势数据测试。
- [ ] 运行测试确认新模式入口缺失。
- [ ] 实现模式化分片加载，继续复用 geometry/features。
- [ ] 运行 repository 测试确认通过。

### Task 3: Mapper 双口径 ViewModel

**Files:**
- Modify: `src/types/viewModels/riskForecast.ts`
- Modify: `src/adapters/processedRiskMapper.ts`
- Modify: `src/adapters/processedRiskMapper.test.ts`

**Interfaces:**
- Produces: 同一个 `RiskForecastPageVM`，但文案、指标、图例、Top5、趋势和详情按 `dataMode` 生成。

- [ ] 增加历史全网格、统计分母、区县、Top5、详情关联与监测空网格回归测试。
- [ ] 运行测试确认历史模式未实现。
- [ ] 抽取共享网格筛选和 feature 详情逻辑，增加模式化风险记录映射。
- [ ] 验证历史记录风险等级只调用统一分类函数。
- [ ] 运行 mapper 测试确认通过。

### Task 4: Adapter 与页面双模式交互

**Files:**
- Modify: `src/adapters/processedAdapter.ts`
- Modify: `src/__tests__/processedAdapter.test.ts`
- Modify: `src/views/RiskForecastView.vue`
- Modify: `src/components/risk-forecast/ForecastMapPanel.vue`

**Interfaces:**
- Query 增加 `dataMode`，页面模式切换同步触发 page/detail 重新加载。
- Map panel 接收数据模式并切换标题、aria 和底部提示。

- [ ] 增加 adapter 16 期、7,866、模式隔离、区县和详情集成测试。
- [ ] 运行测试确认失败。
- [ ] 扩展 adapter query 与详情加载。
- [ ] 将现有禁用“模型预测”切换替换成监测/历史推演按钮。
- [ ] 模式切换时清理旧 selectedGridId，防止详情串期串模式。
- [ ] 让地图标题、提示和刷新消息按模式变化。
- [ ] 运行定向测试确认通过。

### Task 5: 全量验证、浏览器 QA 与提交

**Files:**
- Generated only: `public/processed-data/risk/historical-estimation/*.json`
- Generated only: `src/generated/processedRiskManifest.ts`

**Interfaces:**
- Produces: 浏览器可加载的 16 期历史推演资产和最终前端 commit。

- [x] 执行 `npm run data:prepare`。
- [x] 执行 `npm run lint`。
- [x] 执行 `npm run type-check`。
- [x] 执行 `npm run test:unit`。
- [x] 执行 `npm run build`。
- [x] 在 1920×1080 检查双模式及所有统计区域。
- [x] 在 1366×900 检查地图、详情和无横向溢出。
- [x] 核对根核心仓库无修改，生成文件未暂存。
- [ ] 提交 `feat: add historical risk estimation mode`。
