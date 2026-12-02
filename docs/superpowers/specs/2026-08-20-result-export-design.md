# M8.2 成果输出闭环设计

## 目标与边界

M8.2 将现有正式 processed 数据转为三类可交付成果：当前空间上下文研判简报、风险/热点/微生境 CSV，以及首页地图 PNG。实现保持只读，不调用 Backend、DeepSeek、IGServer，不重算风险、热点、环境归因或决策规则。

## 数据链

```text
Root processed 正式成果
  → 构建期 report 轻量分片
  → processedReportRepository（每次只读当前时间片/当前网格）
  → processedReportMapper（DTO → ExportContextVM / DecisionBriefVM）
  → /report 只读页面
  → 浏览器打印 / CSV 下载 / 首页 Canvas PNG
```

M5 原始网格决策分片体积较大，报告链不得在浏览器加载完整分片。构建脚本从同一正式 Decision Facts 与 Structured Recommendation 来源生成轻量报告资产；只投影既有 priority、actions、limitations 和 provenance，不重新实现 Rule Engine。

## 资产结构

```text
public/processed-data/report/
├─ manifest.json
├─ grid-index.json
├─ region/{year}-q{quarter}.json
└─ grid/{year}-q{quarter}/{district-code}.json
```

- `region`：20 个时间片的 11 区摘要，供广州汇总和区县简报使用。
- `grid`：按时间片和区县拆分的轻量网格决策事实，避免加载整期 M5 文件。
- `grid-index`：仅提供 `grid_id → district_code` 定位。
- 生成资产继续由 Git ignore 管理，不进入提交。

## ViewModel

- `ExportContextVM`：year、quarter、region、可选 grid、periodType、periodLabel、generatedAt。
- `DecisionBriefVM`：header、context、risk、hotspot、exposure、microhabitat、decision、sources、limitations、generatedAt。
- 2022—2025 使用“历史风险重建”；2026 使用“2026风险展望”。
- 2026 的 attribution/drivers 必须为空；微生境只作为静态空间背景。
- SHAP 仅可表达为环境模型关联贡献，禁止因果措辞。

## 导出

- 风险 CSV：从当前风险页统一 VM 导出，保留正式风险值、等级和来源。
- 热点 CSV：从当前 Gi*/LISA VM 导出；正式热点只认 H95/H99。
- 微生境 CSV：导出当前筛选范围的静态画像；2026 不包含 SHAP/环境归因。
- 首页 PNG：由现有 Canvas 渲染器暴露只读捕获方法，通过 `toBlob` 下载。
- Scene 当前 MapGIS Runtime 未启用安全截图缓冲；本轮不改变运行参数，列为 P1。
- PDF：通过 `/report` 的 A4 print CSS 与 `window.print()`，不引入 PDF 依赖。

## 错误与安全边界

- 核心风险数据缺失时报告进入 error；非核心章节缺失时显示“当前范围暂无该项正式结果”。
- 导出只包含当前 year/quarter/region/grid，不包含地址搜索原文、密钥、内部模型指标或本机路径。
- 离线环境下依赖静态 processed 资产即可工作。
