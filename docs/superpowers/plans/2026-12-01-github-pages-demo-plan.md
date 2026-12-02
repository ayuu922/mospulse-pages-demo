# GitHub Pages 轻量演示实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**Goal:** 生成一个以天河区处理数据驱动、可由 GitHub Pages 静态托管的 MosPulse 演示版。

**Architecture:** Pages 模式复用现有 processedAdapter 与 Vue 页面，单独构建到精选静态数据目录。数据准备脚本以 grid geometry 的 district_code=440106 为依据过滤表格和 GeoJSON，Pages 工作流负责无后端构建与发布。

**Tech Stack:** Vue 3, TypeScript, Vite, Node.js scripts, GitHub Actions Pages.

**Spec:** docs/superpowers/specs/2026-12-01-github-pages-demo-design.md

## Global Constraints

- 使用现有 Vue 3、Vite、TypeScript、Vue Router 与 Element Plus。
- 默认区域为天河区，district_code 为 440106。
- Pages 构建不包含完整 public/processed-data 或 Docker 镜像。
- Pages 运行时不请求登录、决策助手或其他后端 API。
- 静态问答必须标明为预置示例，处理数据沿用项目说明中的来源与边界。
- 现有普通构建与 Docker Compose 入口继续可用。
- 保留当前分支所有未提交变更，不暂存、不提交、不推送。

## Review Focus

- Pages 子路径下资源 URL 与路由刷新可用。
- 每个筛选后 manifest 的文件引用与计数一致。
- 任何问答或登录路径都不会发起后端 API 请求。
- 发布目录不包含 .env、完整处理数据或 Docker 镜像。
- 默认时间、区域和可选时期均与筛选后资产一致。

## 文件结构

- 创建 scripts/prepare-pages-demo-data.mjs，生成天河区静态资产。
- 创建 pages-demo-public/processed-data，保存可发布的数据子集。
- 创建 .env.pages-demo，固定 Pages 模式数据源并留空底图 token。
- 修改 vite.config.ts 与 package.json，增加独立 Pages 构建入口。
- 修改 src/config/dataSource.ts、src/router/index.ts 与 src/router/authGuard.ts，设置天河区默认值、Hash 路由并跳过 Pages 登录。
- 修改生成 manifest 的脚本，使资产 URL 使用 Vite base。
- 修改 AI 决策服务和页面，在 Pages 模式返回清楚标记的本地示例回答。
- 修改 AppLayout.vue 或 AppHeader.vue，显示静态演示状态。
- 创建 .github/workflows/pages.yml 与 docs/github-pages-demo.md，配置部署和用户设置步骤。
- 调整 .gitignore，只纳入 Pages 必需的生成 manifest 与精选资产。

## Tasks

### Task 1: 生成天河区处理数据子集

- [ ] 创建数据准备脚本，从风险网格几何取得天河区 grid_id。
- [ ] 对紧凑表和 GeoJSON 按网格及区县字段过滤，对区县级资产只保留 440106。
- [ ] 重写静态清单中的绝对数据路径为同源相对路径，并同步实际网格、POI、热点和时期计数。
- [ ] 生成 pages-demo-public/processed-data，只保留脚本引用的精选文件。
- [ ] 允许七个轻量 src/generated manifest 进入版本控制。

### Task 2: 增加 GitHub Pages 构建入口

- [ ] 增加 pages-demo Vite mode，采用 pages-demo-public 作为 publicDir，并读取 GitHub Actions 提供的 base path。
- [ ] 增加 build:pages-demo 命令，避免触发完整数据重建。
- [ ] 令生成的 processed manifest URL 使用 import.meta.env.BASE_URL。
- [ ] 使用 Hash 路由，支持 GitHub 项目站点下直接刷新。
- [ ] 增加 Pages Actions workflow，先构建再部署 dist。

### Task 3: 加入静态演示行为

- [ ] Pages 模式默认区域使用天河区，其他模式保留现有默认区域。
- [ ] Pages 模式绕过登录守卫及会话请求。
- [ ] AI 问答在 Pages 模式返回上下文匹配的预置示例并清楚标记。
- [ ] 页面显示数据范围和静态演示提示。
- [ ] 补充 GitHub Pages 设置、底图 token 和本地预览说明。

### Task 4: 验证

- [ ] 执行 npm run type-check。
- [ ] 执行 npm run build:pages-demo。
- [ ] 检查构建产物大小、所选数据资产和生成 URL。
- [ ] 查看 Git 状态，确认既有改动仍保留，未暂存或提交。
