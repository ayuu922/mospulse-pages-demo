# Processed Hotspot Frontend Integration Plan

**Goal:** 将正式 Gi*、LISA、热点空间变化和暴露统计分片接入现有热点页，并保持风险页及根仓库不变。

**Architecture:** 构建期将四张 CSV 生成分片紧凑 JSON；热点专用 Repository 复用风险网格几何与特征；Mapper 产生三种模式统一但字段隔离的 ViewModel；现有页面组件只负责组合和交互。

**Tech Stack:** Vue 3、TypeScript、Pinia、Element Plus、ECharts、Vitest、Node.js 构建脚本、Canvas GeoJSON renderer。

---

### Task 1: 锁定热点数据契约

- 新增 Repository 与 Mapper 的失败测试。
- 覆盖按时间片加载缓存、Gi*/LISA 字段隔离、正式热点口径、区县筛选、migration 风险来源和 exposure 聚合。
- 运行目标测试，确认因实现缺失而失败。

### Task 2: 生成与校验分片资产

- 新增 `generate-processed-hotspot-assets.mjs` 与 `validate-processed-hotspot-assets.mjs`。
- 扩展 `data:prepare` 与 `data:validate` 串行执行风险和热点脚本。
- 生成 20 个 Gi*、20 个 LISA、migration、exposure 和 manifest，并验证正式样例。

### Task 3: 实现热点 Repository 与 Mapper

- 新增 processed hotspot DTO、manifest、dataset 类型。
- 实现分片缓存与风险几何/特征复用。
- 实现三种模式的地图、图例、指标、详情、趋势、暴露和区县排行 ViewModel。
- 运行 Repository/Mapper 测试至通过。

### Task 4: 接入现有热点页面

- 让 `processedAdapter.loadHotspotAnalysis` 使用新数据层。
- 调整热点页筛选、文案和模式联动，移除“重新计算真实算法”的伪交互。
- 让地图使用 `GeoJsonGridRenderer`，详情和 Top 区域按模式展示真实字段。
- 更新图表副标题和迁移重心提示，保持现有卡片布局。

### Task 5: 集成测试与构建验证

- 增加正式生成资产集成测试，覆盖 20 期、7866 格、关键数量、11 区和点击详情。
- 运行 `npm run data:prepare`、`npm run data:validate`、`npm run lint`、`npm run type-check`、`npm run test:unit -- --run`、`npm run build`。

### Task 6: 浏览器与 Git 验收

- 用本地浏览器检查 1920×1080 与 1366×900，切换模式、时间和区县。
- 核对 2024Q1、2026Q1 空间位置、地图图例、暴露排行、详情和控制台。
- 确认根仓库仍为 `92914b7` 且干净，生成资产未进入 Git。
- 提交前端仓库：`feat: integrate real hotspot analysis data`。
