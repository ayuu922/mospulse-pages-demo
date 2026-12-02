# 首页 MapGIS Cesium 运行时替换设计

日期：2026-08-30

状态：已确认，进入 TDD 实施

## 1. 目标与产品边界

首页继续承担“30 秒跨域态势总览与研判分流”。本模块只替换首页地图的渲染运行时：从现有 MapGIS WebClient 二维 `MapView` 切换为 MapGIS Cesium `SceneView`，不改变首页已经确认的风险等级定位、四项指标、连续右栏、网格详情、前三行热点暴露区县排行、POI 搜索与选中上下文。

首页 Cesium 默认采用近二维的广州俯视构图：中心覆盖正式广州网格，heading 固定为 0，pitch 使用 Cesium 俯视方向，不使用夸张倾斜、地球旋转、地形或数字孪生叙事。当前风险分析页和正式三维页不参与本模块。

## 2. 硬边界

- 只修改首页地图运行时包装层和新增的首页 Cesium runtime/adapter；不修改 Adapter、Repository、Store、schema、路由、鉴权、MapGIS runtime 的既有业务实现或 `risk-forecast` 目录。
- 不修改 `src/probes/**`。探针仅用于技术验证，正式首页代码不得导入 probe。
- 继续读取 `resolveMapGisWebClientConfig` 返回的现有天地图 WMTS 与 token 配置；不新增 Cesium ion、ion Token、World Terrain 或其它底图来源。
- 不手工叠加截图中的 MapGIS 标识。Cesium/MapGIS 原生版权和标识区由运行时保留；现有首页图例和工具条使用独立安全区。
- 只考虑桌面宽屏，不新增或专门优化移动端窄屏。
- 不删除当前二维 runtime。Cesium 初始化、运行时更新或关键操作失败时，先销毁 Cesium，再切换到现有二维 runtime；两个 runtime 不得同时可见或同时派发选择事件。
- 不提交、不推送、不创建 PR，不启动可见浏览器，不自动截图。

## 3. 架构与职责

### 3.1 页面边界

`DashboardMapPanel.vue` 的公开 props、events、`capturePng` 和 `locateGrid` 暴露保持不变。它继续只组合 `MapGisDashboardRuntime.vue`、图例、工具条和 POI 搜索，不直接导入 Cesium 或 probe。

`MapGisDashboardRuntime.vue` 只负责容器、状态提示、ResizeObserver、props watcher 和 runtime 生命周期。它通过新的 `createMapGisHomepageRuntime` 获取统一 Dashboard runtime 契约，因此 HomeView 和业务页面不感知 Cesium SDK。

### 3.2 Cesium adapter

新增 `src/map/mapGisCesiumDashboardLayerAdapter.ts`，只把已经准备好的 `DashboardRuntimeGridCollection` 和选中 POI 投影为 MapGIS Common/Cesium 可消费的图层要素：

- 一个稳定 id 的风险 `GraphicsLayer`，每个正式网格转换为 Polygon/MultiPolygon、`Feature` 和仅包含非挤出平面 `type: 'fill'`（等价于 `FillSymbol3DLayer`）的 `PolygonSymbol3D`。
- 风险等级颜色只读取 `riskLevelPresentation`；格网不设置 `size`、`height`、`extrudedHeight` 或其它体积/立体侧面属性，不重算 riskValue、热点或人口语义。若底图发生 z-fighting，只允许统一且不可感知的贴面偏移，不得随风险等级变化。
- 一个选中网格 `GraphicsLayer`，最多一个高亮要素；一个选中 POI `GraphicsLayer`，最多一个标记要素。
- 更新季度/年份/区域时复用已有 `SceneView`、`Map` 和三个图层，只替换图层要素；选中状态更新不新建地图。
- adapter 不读取网络、不读取 Store、不改变 ViewModel。

### 3.3 Cesium runtime

新增 `src/map/mapGisCesiumDashboardRuntime.ts`，实现既有 `MapGisDashboardRuntime` 行为，但在 `create()` 内按需加载：

1. 动态加载 `@mapgis/cesium`、`@mapgis/webclient-cesium-plugin` 和所需 Common 构造器；设置 `CESIUM_BASE_URL` 到 Vite 已复制的 `/cesium/` 静态资源目录。
2. 首次使用时按需挂载 Cesium Widgets 样式链接；不把 Cesium 引擎静态导入登录页或其它页面。
3. 以现有标准 WMTS 配置创建 `Basemap`，以 `Map` + `SceneView` 创建首页视图，并在加载完成后挂载业务图层。
4. 使用固定广州中心和 `initialGoTo: false`，随后按当前网格 extent 执行无动画近二维俯视定位。
5. 注册 `loaded`、`immediateClick`、`resize` 监听器。点击只接受当前风险图层中的有效 grid_id，并通过当前回调向 Dashboard 边界派发一次选择事件。
6. `locateGrid`、复位、适应窗口和缩放只操作当前 SceneView 相机；`capturePng` 调用原生 `takeScreenshot({ format: PNG, isDownload: false })`，不清除版权/标识节点。
7. destroy 按注册顺序解除监听器、清空三个业务图层并销毁 SceneView；迟到的异步 hitTest 或更新不得再写入新状态。

WMTS 加载失败时保留业务风险图层，runtime 报告 `degraded`；Cesium 引擎初始化、图层构造或关键视图能力失败时抛出错误，由外层降级编排处理。

### 3.4 降级编排

新增 `src/map/mapGisHomepageRuntime.ts`，组合 Cesium 主 runtime 与既有二维 `createMapGisDashboardRuntime()`：

- 创建时先尝试 Cesium；Cesium 失败后立即销毁主 runtime，再创建二维 runtime。
- 降级消息明确说明“首页 Cesium 初始化失败，已切换为二维风险地图”，但不伪装成 Cesium 已就绪。
- 运行期更新或关键操作失败时沿用同一代数保护切换流程；旧 runtime 的回调在销毁后全部忽略。
- 对外保留现有 Dashboard runtime 方法，增加仅供组件 ResizeObserver 使用的可选 `resize()` 能力和测试可观察的 `runtimeKind`，不改变 HomeView 业务契约。
- fallback 创建完成后整体状态保持 `degraded`，因此用户可见降级提示；若 fallback 也失败才进入 `error` 和重试入口。

## 4. 数据与交互流程

```text
HomeView / DashboardMapPanel
        │ 既有 Dashboard VM、selectedGrid、selectedPoi
        ▼
MapGisDashboardRuntime.vue
        │ 统一 MapGisDashboardRuntime 契约
        ▼
MapGisHomepageRuntime
        ├─ Cesium 主 runtime（动态 SDK + 首页 Cesium adapter）
        └─ 现有二维 runtime（Cesium 失败时唯一可见）
        │
        ├─ grid collection → 风险 GraphicsLayer + 选中网格层
        ├─ selectedPoi    → 选中 POI 层
        └─ hitTest        → 有效 grid_id → Dashboard select-grid
```

季度、年份和区域变化只调用 `updateGridCollection`，不得重建整个页面或留下旧 SceneView。POI 搜索仍由现有 DashboardPoiSearch 完成，选中 POI 仍由 HomeView 调用 `locateGrid(poi.gridId)` 并通过 selectedPoi 传入地图 runtime。

## 5. 视觉与版权安全区

- 风险网格保持 `riskLevelPresentation` 的四级颜色与首页图例一致；选中网格使用独立高亮层，选中 POI 使用独立标记层。
- 风险网格与选中网格均保持二维面覆盖和清晰边界，不使用柱高、挤出或按风险值变化的立体高差；选中网格使用最终确定的 `#00FF55` 平面填充和深色边界。POI 使用平面屏幕点标记，不含模型、挤出、高度或 `verticalOffset`。
- 地图默认使用近二维俯视，避免复用正式三维页的 MapboxGL 2.5D 构图和宇宙背景；本模块也不删除三维页现有宇宙背景。
- Cesium 原生版权/MapGIS 标识保持可见，不覆盖、不裁切、不使用装饰图片重贴。首页外层图例左上、工具条右上，原生标识区由底部运行时保留。
- 不新增英文眉题、说明性小字、装饰徽章或新的卡片。

## 6. 测试设计

测试先锁定以下行为，再实现：

- adapter：Polygon/MultiPolygon 转换、正式四级颜色、稳定三层、选中层 0/1、更新复用和 destroy 清理。
- Cesium runtime：按需 loader、Map/Basemap/WMTS/SceneView 创建、俯视初始定位、风险网格挂载、点击有效网格、选中网格/POI、季度更新复用、工具动作、PNG 导出、WMTS degraded、初始化错误、resize 与 destroy。
- Homepage runtime：Cesium 成功路径、Cesium 初始化失败后的二维 fallback、fallback 唯一可见、旧回调忽略、更新失败后的降级、fallback 失败后的 error。
- Dashboard 包装组件：仍只创建一个统一 runtime，props watcher 转发更新，ResizeObserver 转发 resize，错误/降级中文提示，unmount destroy。
- 既有 HomeView/HomeView.test.ts 和 DashboardMapPanel 事件契约保持通过。

## 7. 性能与人工观察

正式广州网格数量由当前 Dashboard VM 决定，runtime 不截断网格。自动化测试覆盖完整规模 collection 的要素数量和“更新不重建 SceneView”；不在无浏览器条件下虚构首屏或交互毫秒数。人工审核时记录实际页面显示的正式网格数量，并观察首次初始化、点击网格、POI 定位和切换季度是否有明显卡顿或残留旧场景。

### 7.1 2026-08-31 用户复审决定

保留 MapGIS Cesium 引擎与首页默认俯视构图；格网改为二维平面面覆盖在底图上方，不做 3D 挤出、柱高、`height` 或按风险等级变化的立体高差。为保持 runtime 文件与对外契约不变，adapter 使用 MapGIS `PolygonSymbol3D` 可消费的 `type: 'fill'` 平面符号层描述（等价于 `FillSymbol3DLayer`）；风险颜色、边界、选中/点击/POI/工具/导出行为继续沿用原契约。选中格网高亮在本次复审中最终确定为精确 `#00FF55`（RGB 0, 255, 85）、alpha 0.92，并保留深色边界；此前的 `#FFD600` 决定由本次最终复审覆盖。POI 层保持在风险格网和选中格网之后，并使用无模型、无挤出/高度/抬升的平面点标记。

### 7.1 2026-08-31 用户复审决定

保留 MapGIS Cesium 引擎与首页默认俯视构图；格网改为二维平面面覆盖在底图上方，不做 3D 挤出、柱高、`height` 或按风险等级变化的立体高差。为保持 runtime 文件与对外契约不变，adapter 使用 MapGIS `PolygonSymbol3D` 可消费的 `type: 'fill'` 平面符号层描述（等价于 `FillSymbol3DLayer`）；风险颜色、边界、选中/点击/POI/工具/导出行为继续沿用原契约。选中格网高亮调整为 RGB(255, 214, 0)、alpha 0.92，并保留深色边界。

### 7.2 2026-08-31 用户复审决定（搜索定位最终 zoom=10）

首页搜索定位链路保持为 `HomeView.queuePoiLocation()` → `DashboardMapPanel.locateGrid(gridId)` → 首页统一 runtime 的 `locateGrid`。MapGIS Cesium 与二维 runtime 的底层定位均通过 `goTo({ center, zoom: 10 })` 将定位成功后的最终视图设为 zoom 10；首页统一 runtime 直接复用该结果，不再叠加 `zoom-in`。`locateGrid` 返回 `false` 时不改变视图。普通地图点击、默认视角、`resetView` 和手动地图工具不受影响；POI/网格 watcher 只更新图层，不会在定位后再次复位。此前“定位后相对放大 2 级”的编排方案由本次用户最新指示覆盖。

## 8. 验收与独立人工审核门禁

自动化验收必须完成：

- 首页/地图库定向单测和完整前端单测批次；
- `npm run type-check`；
- `npm run build`；
- `git diff --check`；
- 实现完成后只运行一次 Impeccable mechanical detector，范围限于本次实际受影响的首页文件。

自动化完成后提交独立门禁“首页 MapGIS Cesium 运行时替换”，并停止。用户手动在桌面宽屏检查：默认近二维俯视、正式广州网格完整、风险色与图例、网格点击与详情、POI 定位与上下文、放大/缩小/复位/适应窗口/全屏工具、PNG 导出、MapGIS 左下原生标识、图例不遮挡、切换季度不残留。建议截图：

- `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-ready.png`：广州 / 2025 Q3 / ready / 未选中 POI，桌面 1440×900。
- `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-selected.png`：同一时间片 / 通过搜索选中有效网格和 POI / 定位完成后的最终 zoom=10，桌面 1440×900。

截图由用户手动完成；未收到明确通过前不继续数据管理或其它模块。
