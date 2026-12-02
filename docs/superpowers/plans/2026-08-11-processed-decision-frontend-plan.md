# M5 正式决策支持前端实施计划

1. 先补生成资产与数据契约测试，验证其在功能实现前失败。
2. 实现 Decision 资产生成、校验脚本并接入 `data:prepare` / `data:validate`。
3. 建立 processed Decision DTO、Repository 及当前时间片缓存/索引。
4. 建立 Mapper/ViewModel，只做字段与中文语义转换。
5. 将 processed Adapter 的 AI 入口切换到正式数据，禁止 mock fallback。
6. 调整现有双栏页面、确定性决策问答和右侧追溯面板。
7. 增加典型网格、2026 无 SHAP、区县摘要和交互测试。
8. 运行数据、Lint、类型、单元测试和构建验证。
9. 在 1920×1080 与 1366×900 下完成浏览器检查，确认控制台无错误。
10. 检查两个 Git 仓库状态，仅提交 Frontend。
