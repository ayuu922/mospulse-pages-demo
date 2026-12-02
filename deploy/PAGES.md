# 发布 MosPulse 静态演示

演示站点提供越秀区、海珠区和两区汇总，保留 2022–2026 年原有时段。两区共 127 个网格。访客直接进入首页，AI 决策页展示对应区县和季度的固定问答示例。全市热点迁移、模型归因等参考项保留原始统计口径。

## 首次发布

1. 在目标 GitHub 仓库的 **Settings → Pages → Build and deployment**，把 **Source** 设为 **GitHub Actions**。仓库须支持 Pages。公开演示链接的访问权限以该仓库的 Pages 设置为准。
2. 将 `.github/workflows/publish-pages-demo.yml` 推送到仓库的 `main` 分支。建议同时提交 `deploy/pages_demo.py`、`deploy/PAGES.md` 和 `tests/test_pages_demo.py`，方便后续重打包。演示构建只使用下面的输入包。
3. 在 **Releases** 创建并发布标签为 `pages-demo-inputs-v1` 的 Release，上传本地 `dist/mospulse-pages-inputs.zip`。这个附件包含两区的静态数据和演示版前端构建输入。请使用允许分发这些内容的仓库，公开仓库的 Release 附件可公开下载。
4. 如需显示在线天地图，在 **Settings → Secrets and variables → Actions** 添加 `PAGES_MAPGIS_BASEMAP_TOKEN`。使用允许嵌入浏览器产物的演示 Token。没有 Token 时，在线底图不可用，站点仍可加载自身网格及专题数据。
5. 在 **Actions → Publish MosPulse Pages demo → Run workflow** 选择 `main`。部署完成后，使用工作流或 **Settings → Pages** 显示的网址分享演示。项目站点的地址通常是 `https://OWNER.github.io/REPOSITORY/`。

## 更新演示输入

在项目根目录执行以下命令。打包脚本要求输出是新文件，使用临时副本生成演示输入。GitHub Release 附件名使用 `mospulse-pages-inputs.zip`。

```powershell
python deploy/pages_demo.py dist/pages-demo-inputs-v2/mospulse-pages-inputs.zip
Get-FileHash dist/pages-demo-inputs-v2/mospulse-pages-inputs.zip -Algorithm SHA256
```

把新附件上传到对应版本的 Release，更新工作流里的 `INPUT_RELEASE` 和 `INPUT_SHA256`，再运行工作流。工作流验证附件 SHA-256，并限制解包后的站点文件总大小为 1 GB。

## 发布后验收

用无痕窗口打开部署链接。检查首页，两区切换，风险、热点、微生境、报告、三维场景和 AI 示例。复制带区划和季度的页面地址，在新标签打开并刷新，检查资源成功加载。需要验证在线天地图时，使用已设置演示 Token 的构建。
