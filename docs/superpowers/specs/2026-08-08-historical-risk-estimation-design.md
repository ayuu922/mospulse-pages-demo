# 风险预测中心历史推演模式设计

## 目标

在现有风险预测中心增加“监测风险 / 历史推演”双模式。监测模式继续展示真实监测网格；历史推演模式展示 2022—2025 年 16 个季度的 GLM + GES-SC 全空间推演结果，不增加 2026 预测能力。

## 数据边界

- 正式源数据为根项目 `data/processed/prediction/risk_estimation_grid_quarter.csv`。
- 前端页面和组件不得读取 CSV 字段；构建脚本把正式结果转换为 16 个紧凑 JSON 分片。
- manifest 统一记录监测与历史推演分片、记录总数、分类版本和模型版本。
- `public/processed-data/` 与 `src/generated/` 仍为可重建目录，不进入 Git。
- 历史推演值使用 `risk_score_estimated`；风险等级只调用 `riskClassification.ts` 中的 `gzcdc_rmax_v1`。

## 架构

数据流保持：

`processed CSV → generate assets → processedRiskRepository → processedAdapter → processedRiskMapper → RiskForecastPageVM → RiskForecastView`

repository 根据页面模式选择监测或历史推演分片，同时复用几何、季度 features 和缓存。mapper 对两种记录使用统一地图与统计输出，但明确区分统计分母、无数据语义、文案和详情字段。

## 页面行为

- 页面标题区沿用现有结果类型切换位置，替换为“监测风险 / 历史推演”。
- 模式是风险页面私有状态，不写入跨页面 Pinia，避免污染热点、微生境等页面。
- 模式切换时清理旧网格选择，由当前模式重新选择默认高风险网格。
- 两种模式均支持 2022—2025、Q1—Q4、广州市与 11 个区县。
- 监测模式：基础网格全部展示，只有有监测记录的网格着色；无监测网格为灰色，统计分母为有效监测网格。
- 历史推演：当前范围全部基础网格均有风险值；不显示无监测灰色图例，统计分母为当前行政区全部推演网格。
- 历史推演指标为网格总数、平均推演风险、最大推演风险、需关注网格数；Top5 按当前筛选范围的推演 Rmax 排序。
- 趋势图展示当前年份 Q1—Q4 的当前区域平均风险，数据口径随模式同步切换。
- 详情继续关联当前季度 features；历史模式只展示推演 Rmax、风险等级、模型版本和环境/静态特征，不展示模型验证指标或置信度。

## 错误与校验

- 生成阶段校验 16 个时间片、每期 7,866 网格、总计 125,856 行、复合主键唯一、grid_id 集合一致、数值有限非负、分类与模型版本唯一。
- CSV 自带风险等级必须与 `gzcdc_rmax_v1` 重新计算结果一致，否则生成或测试失败。
- repository 继续使用失败后清缓存的加载策略；页面沿用 loading、empty、offline/error 状态。

## 测试与验收

- 单元测试覆盖模式分片加载、监测空网格、历史全网格、统计分母、区县筛选、Top5、详情 features 关联和分类边界。
- 执行 `data:prepare`、lint、type-check、unit、build。
- 浏览器检查 1920×1080 与 1366×900，重点检查切换、地图、图例、Top5、分布、详情和灰色网格逻辑。
