# MosPulse 天河区静态演示

这是一个可直接放进 GitHub 仓库并由 GitHub Pages 发布的轻量演示包。页面使用 MosPulse 项目处理后的天河区数据，包含 140 个网格和 2025 年四个季度的风险、热点与环境归因资产。

## 在线发布

1. 将本目录中的文件上传到一个新的 GitHub 仓库。
2. 在仓库 Settings → Pages 中将 Source 设为 GitHub Actions。
3. 推送 main 分支，或在 Actions 页面手动运行 Deploy MosPulse Pages demo。

网页只读取 site/data/demo.json。风险图、季度筛选、热点表格、网格详情和问答示例都在浏览器本地完成。

## 本地预览

在本目录运行：

    python -m http.server 8000 --directory site

然后打开 http://localhost:8000。

## 更新数据

完整处理数据目录中的网格资产可重新提取：

    node scripts/prepare-data.mjs <processed-data目录>

例如将 processed-data 目录的完整路径作为最后一个参数。生成器只写入 site/data/demo.json，并在该文件已存在时停止，避免覆盖手工修改。

## 数据范围

- 天河区，行政代码 440106，140 个空间网格。
- 2025 年 Q1 至 Q4 的监测风险与处理结果。
- Gi*、LISA、环境归因、网格级 POI 和区县边界的项目处理资产。
- 网页内问答为预置示例，不连接在线模型或后端。

页面将风险与热点分析标记为静态快照，环境关联不解释为因果影响。
