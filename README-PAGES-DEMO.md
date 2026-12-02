# MosPulse Vue GitHub Pages 演示版

这个 Pages 模式直接构建现有 MosPulse Vue 前端，保留项目应用框架、首页态势、地图组件与视觉样式。静态首页读取精选的天河区 2025 年季度处理数据。

## 已接入

- 天河区 140 个网格的 2025 年季度历史风险重建结果
- 同期监测记录、Gi* 热点分类、区县决策摘要和重点 POI 目录
- 现有首页布局、风险指标、季度切换和 GeoJSON 网格点选
- Pages 模式不显示需要后端数据的业务路由，不发起登录和 AI 请求
- 地图底图改为本地淡色背景，不需要 MapGIS Token

页面明确展示为静态演示。风险值采用历史重建口径，只有部分网格存在同期监测记录。

## 本地构建

    npm ci
    npm run build:pages-demo
    npm run preview

Pages 工作流从仓库根目录读取 pages-demo-public/data/demo.json，上传整个前端目录即可部署。

## 发布

将本目录中的文件作为 GitHub 仓库根目录内容提交，确认 .github/workflows/pages.yml 位于仓库根目录下。仓库 Settings → Pages 的来源选择 GitHub Actions。推送到 main 后自动构建并发布。

原有 Docker 与 processed 构建入口保留在源码中。Pages 构建会使用独立的数据目录，不会复制完整处理数据集。

