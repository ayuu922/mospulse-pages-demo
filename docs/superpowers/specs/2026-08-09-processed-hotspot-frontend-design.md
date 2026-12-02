# MosquitoAI 真实热点分析前端接入设计

## 目标与边界

本阶段只在前端仓库把根工程正式 Gi*、LISA、热点空间变化和暴露统计结果接入现有 `/hotspot` 页面。保持现有页面布局、公共地图外壳和视觉变量，不修改风险预测页，也不触碰根核心仓库与正式 CSV。

## 数据资产

构建脚本从前端父目录下的 `data/processed/hotspot/` 读取四张正式表，并生成 Git 忽略的浏览器友好资产：

- `public/processed-data/hotspot/manifest.json`
- `gistar/{year}-q{quarter}.json`，20 个时间片
- `lisa/{year}-q{quarter}.json`，20 个时间片
- `migration.json`
- `exposure.json`

Gi* 与 LISA 使用紧凑表格式并按时间片加载；migration 和 exposure 体积较小，整体缓存。生成和校验脚本都验证时间片、主键、类别、风险来源及关键业务样例。网格几何不复制，由热点 Repository 复用风险资产中的 `grid-base.geojson` 与季度 grid features。

## 前端数据边界

数据流固定为：

`processed CSV → 生成资产 → ProcessedHotspotRepository → processedHotspotMapper → HotspotPageVM → 页面组件`

Repository 负责加载、缓存和恢复 DTO，不做页面统计；Mapper 负责区县筛选、类别颜色、地图单元、指标、趋势、暴露排行和详情。页面与图表不读取 `gi_zscore`、`lisa_cluster` 等原始字段，而只消费模式区分明确的 ViewModel。

## 三种分析模式

- Gi*：按 7 个 `hotspot_class` 渲染独立图例。正式热点只统计 `hotspot_95 + hotspot_99`，正式冷点只统计 `coldspot_95 + coldspot_99`。
- LISA：按 `HH / LL / HL / LH / NS` 渲染独立图例，统计卡展示四类显著聚类/离群数量。
- 热点变化：地图仍以当前期正式 Gi* 热点为底，叠加前一期到当前期的风险热点重心连线；指标来自 migration 汇总。跨越 2025Q4 到 2026Q1 时显示“历史推演 → 未来预测”。

暴露统计在三种模式下都按正式热点口径读取 exposure。广州市聚合 11 区，区县筛选读取对应区行；Top 区域按热点人口、热点网格与 POI 排序，不再伪造街道级排名。

## 状态与交互

热点页使用 2022—2026、Q1—Q4 和广州市 + 11 区。模式、年份、季度、区县任一变化时只触发当前时间片加载，并校验 `selectedGridId`，防止详情残留旧模式字段。点击地图后，Gi* 与 LISA 分别显示各自的统计字段；热点变化显示当前格网的 Gi* 分类，并在汇总区域解释重心变化语义。

## 错误与性能

沿用 `useAdapterResource` 的 loading、empty、error/offline 状态和请求竞争保护。单个时间片只加载 7,866 条 Gi* 或 LISA；热点变化额外加载当前 Gi* 分片及小型 migration/exposure，不把 157,320 行一次性送进浏览器。GeoJSON Canvas 命中机制保持不变。

## 验收

自动测试覆盖 20 期、每期 7,866 格、主键、类别映射、正式热点口径、风险来源、migration 边界、220 行 exposure、区县筛选和模式字段隔离。人工核对 2024Q1 619 个正式热点全部位于南沙，2026Q1 564 个正式热点分布为南沙 556、番禺 8，并检查 1920×1080、1366×900 和控制台。
