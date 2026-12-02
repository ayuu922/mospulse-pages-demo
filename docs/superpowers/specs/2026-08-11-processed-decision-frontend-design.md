# M5 正式决策支持前端接入设计

## 目标

在不引入 LLM、后端或新规则计算的前提下，将 Root 已封板的 Decision Facts、Structured Recommendation、Rule Trace 和区县摘要接入现有 `/ai` 页面。前端只负责加载、筛选和中文展示，Root Rule Engine 仍是唯一决策逻辑来源。

## 数据边界

构建脚本从相邻 Root 仓库的 `data/processed/decision/` 读取正式输出，并生成 Git ignore 的前端资产：

- `grid/{year}-q{quarter}.json`：当前时间片的精简事实、结构化建议和规则追踪；
- `district/{year}-q{quarter}.json`：当前时间片 11 区摘要；
- `microhabitat-profile.json`：7,866 格静态微生境背景；
- `attribution/q1.json` 至 `q4.json`：仅供 2022—2025 使用的季度环境归因；
- `rules.json`、`knowledge.json`：透明规则及知识来源目录；
- `manifest.json`：版本、分片、数量和来源摘要。

生成阶段负责按主键连接并精简字段。浏览器每次只加载当前 `year + quarter` 网格和区县分片；静态画像与当前季度归因由 Repository 缓存。2026 不请求 attribution 分片。

## 前端职责

- Repository：校验 manifest、加载当前分片、建立 `grid_id` 索引并缓存；不加载其他年份季度。
- Mapper：DTO 转 ViewModel、中文标签和历史/展望语义转换；不计算 priority、actions、热点、暴露或 SHAP 规则。
- Adapter：`processed` 模式直接调用正式 Repository/Mapper；失败时返回正式错误状态，不回退 mock。
- View：保留左右双栏，支持广州/11区、2022—2026、Q1—Q4、区县/网格两种范围；跨筛选时清理或校验旧网格。

## 交互与语义

左侧“决策问答”使用当前 ViewModel 即时组织确定性回答，不模拟 LLM 等待或工具调用。右侧展示候选核查优先级、建议行动、重点网格、证据链、规则追踪和限制说明。

候选优先级与风险等级分开表达，不出现数值 AI score。2022—2025 区分实际监测和模型补齐，并保留 OOD/现场核实限制；2026 使用“风险展望下的预防性部署参考”，不加载 SHAP，也不暗示风险已发生。

## 验证

资产校验覆盖 20 个时间片、每期 7,866 格、每期 11 区、正式 priority 总量、典型 2025/2026 网格及 2026 无归因契约。前端测试覆盖 Repository 分片加载、Mapper 语义、processed 无 mock fallback、问答确定性和筛选联动。
