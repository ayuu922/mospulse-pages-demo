# MosPulse Vue · GitHub Pages 演示

本仓库内容是 MosPulse 原有 Vue 前端的 Pages 静态演示构建。网站保留原项目的应用框架、首页、指标卡、风险地图、图例、网格详情、侧栏和视觉样式。

## Pages 演示范围

- 广州市天河区 440106，140 个网格
- 2025 年 Q1—Q4 历史风险重建与同期监测记录
- 按季度切换首页指标和地图颜色，点击网格查看 Rmax 和热点分类
- 当前只开放已连接精选静态数据的首页
- 不启用登录、AI 后端或在线 MapGIS 底图

风险地图使用项目处理后的历史重建结果。只有部分网格存在同期监测记录，页面会保留这一数据口径提示。

## GitHub Pages 设置

1. 把本文件夹的内容直接放在 GitHub 仓库根目录，不要再套一层目录。
2. Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
3. 推送 main 分支，Actions 中的 Deploy MosPulse Pages demo 工作流会自动构建发布。

工作流位于 .github/workflows/pages.yml。发布构建使用页面项目路径 base 和 hash 路由。

## 本地构建

    npm ci
    npm run build:pages-demo
    npm run preview

构建直接使用 pages-demo-public/data/demo.json。此 Pages 构建不会运行全量数据准备脚本。

## 完整项目信息

Vue 源码和原有 Docker 部署文件保留。Pages 模式只替换地图运行组件并选择天河区静态适配器，不影响正常 Docker 与 processed 数据构建入口。

