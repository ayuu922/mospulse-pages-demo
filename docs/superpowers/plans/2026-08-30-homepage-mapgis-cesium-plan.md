# 首页 MapGIS Cesium 运行时替换实施计划

> 本计划在共享且已有大量未提交用户改动的工作区内执行。所有现有改动均视为用户资产，只增量修改本文件列出的首页 runtime 文件；不使用 reset、checkout 或覆盖式恢复。

## 目标

将首页地图切换到按需加载的 MapGIS Cesium SceneView，维持既有 DashboardMapPanel 公开契约和首页业务语义；在 Cesium 不可用时自动回到现有二维 runtime；完成自动化验证后停在独立人工审核门禁。

## 文件范围

### 创建

- `src/map/mapGisCesiumDashboardLayerAdapter.ts`
- `src/map/mapGisCesiumDashboardLayerAdapter.test.ts`
- `src/map/mapGisCesiumDashboardRuntime.ts`
- `src/map/mapGisCesiumDashboardRuntime.test.ts`
- `src/map/mapGisHomepageRuntime.ts`
- `src/map/mapGisHomepageRuntime.test.ts`

### 修改

- `src/components/dashboard/MapGisDashboardRuntime.vue`
- `src/components/dashboard/MapGisDashboardRuntime.test.ts`
- 本计划、对应 spec 和总产品化计划的独立 gate 记录

### 只读保护

- `src/components/dashboard/DashboardMapPanel.vue`、`DashboardMapPanel.test.ts`：只在集成契约无法满足时改动；默认不改。
- `src/views/HomeView.vue`、`HomeView.test.ts`：只读确认已有职责拆分成果，不改业务。
- `src/probes/**`：只读参考，不导入正式实现。
- `src/views/RiskForecastView.vue`、`src/components/risk-forecast/**`、`src/map/mapGisMapboxRuntime.ts`、Adapter/Repository/Store/schema/路由/鉴权：不得改动。

## Task 0：基线、约束与计划落盘

- [x] 重新检查 `git status --short`，确认已有未提交改动完整保留。
- [x] 完整阅读 `AGENTS.md`、两份 MosPulse 总设计/计划、两份首页职责拆分设计/计划以及本模块所需技能。
- [x] 复核现有 `mapGisCesiumProbeMain.ts`、`mapGisCesiumRuntime.ts`、probe 测试、既有 Dashboard runtime 契约和已安装 17.8.1 依赖。
- [x] 确认 Vite 已将 Cesium 静态资源复制到 `/cesium/`；不安装新依赖。
- [x] 写入本模块设计文档、本实施计划，并在总计划增加独立 MANUAL REVIEW GATE。

## Task 1：TDD RED——Cesium adapter

**目标文件：** `src/map/mapGisCesiumDashboardLayerAdapter.test.ts`

- [x] 为 Polygon 与 MultiPolygon 写要素转换测试，锁定 grid_id、业务属性、空间参考、正式风险颜色和固定等级高度（该初始高度断言已由 2026-08-31 用户复审的平面化决定覆盖，历史执行记录保留）。
- [x] 写三层稳定图层和选中层 0/1 要素测试；锁定更新时复用图层、不创建第二风险层。
- [x] 写完整正式网格数量不截断测试和 destroy 后不再写入测试。
- [x] 运行 adapter 单测，确认在没有实现文件/导出时按预期 RED；记录失败原因后才创建生产实现。

## Task 2：TDD GREEN——实现 Cesium adapter

**目标文件：** `src/map/mapGisCesiumDashboardLayerAdapter.ts`

- [x] 实现与 probe 解耦的 SDK 结构类型和 Polygon/MultiPolygon Feature 转换。
- [x] 实现风险层、选中网格层、选中 POI 层的稳定创建和增量替换；只读取现有 `riskLevelPresentation` 与 Dashboard VM，风险格网使用非挤出平面 fill 层，选中格网使用高亮平面填充与深色边界。
- [x] 运行 adapter 单测至 PASS，并确认不触碰 Adapter/Repository/Store/schema。

## Task 3：TDD RED——Cesium runtime

**目标文件：** `src/map/mapGisCesiumDashboardRuntime.test.ts`

- [x] 写 loader 注入测试，锁定 Cesium 仅在 `create()` 时加载、设置 `/cesium/` 资源基址和原生样式链接不重复挂载。
- [x] 写创建/loaded/WMTS 测试，锁定 Basemap、SceneView、业务图层、近二维俯视初始 goTo 和 ready/degraded 状态。
- [x] 写点击、selected grid、selected POI、季度更新、工具动作、PNG 导出、resize、destroy 和迟到回调忽略测试。
- [x] 写 SceneView/Map/图层构造错误进入 error 的测试。
- [x] 运行 runtime 单测，确认先以失败用例锁定缺失实现；不把 probe 通过当作首页 runtime 通过（Vitest 报正式 runtime 文件不存在）。

## Task 4：TDD GREEN——实现 Cesium runtime

**目标文件：** `src/map/mapGisCesiumDashboardRuntime.ts`

- [x] 实现动态 loader：Cesium 引擎、Cesium plugin、Common 构造器按需加载；设置 `CESIUM_BASE_URL`，复用现有 WMTS 配置。
- [x] 实现 SceneView 生命周期、固定近二维视角、完整网格/选中网格/选中 POI 图层、点击事件和更新复用。
- [x] 实现 reset/fit/zoom/locate、resize、PNG 导出、WMTS degraded、初始化 error、监听器清理和 destroy。
- [x] 运行 runtime 单测至 PASS，并确认正式实现没有任何 `src/probes` 导入。

## Task 5：TDD RED——首页降级编排与组件集成

**目标文件：** `src/map/mapGisHomepageRuntime.test.ts`、`src/components/dashboard/MapGisDashboardRuntime.test.ts`

- [x] 写 Cesium 成功路径测试，锁定统一 runtime 公开方法和 `runtimeKind: cesium`。
- [x] 写 Cesium 初始化失败后先 destroy 再创建二维 fallback 的测试，锁定只有 fallback 可见、降级中文消息和旧事件被忽略。
- [x] 写运行期更新/关键操作失败后的 fallback 和 fallback 二次失败 error 测试。
- [x] 扩展组件测试，锁定使用新首页 runtime、watcher 转发、ResizeObserver 转发、降级提示和 unmount destroy。
- [x] 运行新测试与既有 DashboardMapPanel 测试，确认先因缺少编排实现而 RED，随后 GREEN 通过。

## Task 6：TDD GREEN——接入首页并保持公开契约

**目标文件：** `src/map/mapGisHomepageRuntime.ts`、`src/components/dashboard/MapGisDashboardRuntime.vue`、对应测试

- [x] 实现 Cesium 主 runtime/二维 runtime 的单一可见降级编排，并以代数保护回收迟到回调。
- [x] 将 Dashboard runtime 组件切换到新的首页 runtime 工厂；保留容器 id、ARIA、公开方法和中文状态。
- [x] ResizeObserver 在存在 `resize()` 时通知当前 runtime；不添加移动端专用布局。
- [x] 运行 adapter/runtime/homepage wrapper/DashboardMapPanel/HomeView 定向测试至 PASS。

## Task 7：范围复核与自动化验证

- [x] 检查 `git diff --`，确认只新增/修改文件范围内的首页 runtime 与文档，保留所有已有用户 diff。
- [x] 运行首页与 dashboard 定向测试及完整前端单测批次；不自动启动浏览器或截图。
- [x] 运行 `npm run type-check`。
- [x] 运行生产构建验证：`npm run build` 已启动并完成数据准备阶段，但受该阶段耗尽命令窗口，未返回最终构建结果；随后独立运行 `npm run build-only` 并通过。
- [x] 运行 `git diff --check`。
- [x] 实现完成后只运行一次 Impeccable mechanical detector，范围限于实际受影响首页文件；无报告命中。

### 自动化验证记录（2026-08-31）

- 首页 Cesium adapter/runtime/homepage 编排、wrapper、`DashboardMapPanel` 与 `HomeView` 定向批次：6 个测试文件、25 个测试通过。
- 完整 `src/views/HomeView.test.ts src/components/dashboard` 批次：9 个测试文件、36 个测试通过。
- 完整前端 Vitest 默认批次：2 个既有历史数据测试文件中的 3 项用例在默认 5 秒窗口超时——`src/__tests__/dashboardAdapter.integration.test.ts` 2 项、`src/__tests__/processedAdapter.test.ts` 1 项；未修改其测试、Adapter、数据层或全局超时。两文件分别使用临时 `--testTimeout=120000` 复跑后为 3/3 与 15/15 通过。
- `npm run type-check`：通过。
- `npm run build`：`prebuild` 数据准备已输出正式数据摘要后，命令窗口在最终构建前超时；`npm run build-only`：通过。构建保留既有 MapGIS `eval` 与大分包警告。
- `git diff --check`：通过。
- Impeccable mechanical detector：仅运行 1 次，范围为本轮 4 个首页生产文件，未报告命中。
- 数据准备输出正式广州网格数量为 7,866；本轮未启动浏览器，无法在无浏览器条件下可靠测量 SceneView 初始化/交互耗时，不虚构性能数值，留给人工审核。

### 人工审核复审修正记录（2026-08-31）

用户复审决定：“Cesium 引擎保留，格网二维平面显示，不做 3D 挤出”。同一复审中追加决定：“选中格网黄色提高亮度与不透明度”。本次只修正首页 Cesium 图层适配器的符号表达，未修改 Cesium runtime、首页编排契约、二维 fallback、HomeView、DashboardMapPanel、风险分析页、三维风险页或数据层。

- [x] 平面格网 TDD RED：先在 `mapGisCesiumDashboardLayerAdapter.test.ts` 断言风险格网和选中格网必须是 `PolygonSymbol3D` 内的 `type: 'fill'` 平面层，且没有 `ExtrudeSymbol3DLayer`、`size`、`height` 或 `extrudedHeight`；POI 仍为 `SimpleMarkerSymbol`。
- [x] 平面格网 RED 验证：当前生产代码的风险/选中格网均返回挤出层，适配器单测按预期 2 项失败；未出现数据、POI 或选择契约错误。
- [x] 平面格网 TDD GREEN：删除首页 Cesium adapter 对 `ExtrudeSymbol3DLayer` 和风险等级 `pillarHeight` 的使用，改为 `PolygonSymbol3D` 的非挤出 `type: 'fill'` 平面层；runtime 桥接与其余行为保持不变。
- [x] 平面格网 GREEN 验证：适配器单测 1 个文件、2 项通过；风险颜色、Polygon/MultiPolygon 属性、选中网格和 POI 点标记断言保留。
- [x] 选中高亮 TDD RED：追加选中格网的平面 fill、无挤出/高度、RGB(255,214,0)、alpha 0.90–0.95 和深色边界断言；旧 RGB(255,204,77)、alpha 0.84 且无边界时按预期 1 项失败。
- [x] 选中高亮 TDD GREEN：选中平面填充曾调整为 `#FFD600`、alpha `0.92`，边界使用 `#0f172a`、size `3.5`；该色值随后由同日最新复审覆盖，常态风险格网颜色和 POI 标记不变。
- [x] 选中高亮 GREEN 验证：适配器单测 1 个文件、3 项通过。
- [x] 已同步本 spec 与本计划的平面化及高亮决定；Impeccable detector 不重复运行（本模块此前已按要求仅运行一次且无命中）。
- [ ] 人工审核 gate 仍未通过；截图路径保持为 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-ready.png` 与 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-selected.png`，等待用户审核后停止。

### 同日最新人工复审修正（2026-08-31）

用户最终决定以本记录覆盖前一条 `#FFD600` 方案：选中格网高亮使用精确 `#00FF55`（RGB 0, 255, 85），alpha 保持 `0.92`，继续保留深色清晰边界；POI 必须是位于格网上层的平面屏幕点标记。

- [x] TDD RED：将选中格网断言改为精确 RGB(0,255,85)、alpha 0.90–0.95，同时保留 `type: 'fill'`、无挤出/高度和深色边界约束；旧 `#FFD600` 实现按预期 1 项失败。
- [x] TDD GREEN：仅将选中格网颜色改为 `#00FF55`；alpha `0.92`、`#0f172a`/size `3.5` 边界、常态风险格网颜色和 POI 标记保持不变。
- [x] POI 平面约束：测试明确 `SimpleMarkerSymbol` 不含 `model`、`extrude`、`height`、`verticalOffset`；未引入 3D 模型、柱体、挤出或抬升。
- [x] 图层顺序约束：runtime 现有 `Map.add` 顺序已验证为风险格网 → 选中格网 → 选中 POI，因此只增加回归断言，不修改 runtime。
- [x] 最新 GREEN 验证：adapter 1 个文件、3 项通过；runtime 图层顺序回归 1 个文件、4 项通过。
- [x] 最终定向验证：Cesium adapter/runtime、homepage runtime、dashboard wrapper、`DashboardMapPanel` 与 `HomeView` 共 6 个文件、26 项通过；`type-check` 通过；`build-only` 通过（保留既有 MapGIS eval 与大分包警告）；最终 `git diff --check` 通过。
- [x] 已同步本 spec 与本计划的最终颜色、平面 POI 和上层渲染决定；Impeccable detector 不重复运行。
- [ ] 人工审核 gate 仍未通过；截图路径保持为 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-ready.png` 与 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-selected.png`，等待用户审核后停止。

### 同日人工复审修正历史记录：搜索定位后额外放大 2 级（2026-08-31，已被最终 zoom=10 决定覆盖）

- [x] receiving-code-review 调查：确认首页 POI 搜索选择通过 `HomeView.queuePoiLocation()` 调用 `DashboardMapPanel.locateGrid(gridId)`；普通地图点击仅进入 `selectGrid` 上下文选择，不调用定位入口。
- [x] TDD RED/GREEN 与验证曾完成，但本记录中的两次增量放大行为已被下方最终决定覆盖；保留此处作为历史执行记录。

### 同日最新人工复审修正：搜索定位成功后的最终 zoom=10（2026-08-31）

- [x] 根因调查：底层 Cesium/二维 runtime 已将有效网格定位通过 `goTo({ center, zoom: 10 })` 设为最终 zoom 10；此前统一首页 runtime 又追加两次 `zoom-in`，近真实相机状态因此从 10 变为 12。组件 watcher 仅更新选中 POI/网格图层，没有后续复位。
- [x] MapGIS API 核对：本地 17.8.1 SceneView 文档明确支持 `center + zoom` 的 `goTo` 目标，并给出相同调用示例；无需 camera height/distance 转换。
- [x] TDD RED：将 `mapGisHomepageRuntime.test.ts` 的 fake runtime 改为跟踪实际 zoom 状态，断言 Cesium 与二维 fallback 定位后的最终 zoom 为 10；当前两次 `zoom-in` 实现按预期将结果变为 12，2 项失败。
- [x] TDD GREEN：删除首页统一编排层的两次 `zoom-in`，直接返回 recovery-wrapped 的底层定位结果；普通点击、初始加载、复位和手动缩放路径不变。
- [x] 近真实 Cesium 回归：`FakeSceneView` 跟踪 `goTo` 目标后的 zoom，断言底层定位最终视图为 10；未修改 Cesium runtime。
- [x] GREEN 验证：`mapGisHomepageRuntime.test.ts` 7/7 通过；Cesium 近真实 `SceneView` 状态回归通过；定向批次 6 个测试文件、30 项通过；`type-check`、`build-only` 和 `git diff --check` 通过。`npm run build` 的既有 prebuild 全量数据准备曾耗尽执行窗口，未得到最终 Vite 结果，本次以独立 `build-only` 为准。
- [ ] 人工审核 gate 仍未通过；需手动复核搜索定位后的最终可见视图为 zoom 10，并继续使用 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-ready.png` 与 `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-selected.png`，未通过前不继续下一模块。

## Task 8：独立 MANUAL REVIEW GATE——首页 MapGIS Cesium 运行时替换

- [x] 提交自动化结果、降级路径是否发生及原因、正式广州网格数量的可观察方式和已知限制。
- [x] 只告知用户手动审核页面/状态/分辨率，不打开浏览器、不自动截图。
- [x] 建议用户手动保存：
  - `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-ready.png`：广州 / 2025 Q3 / ready / 未选中 POI / 1440×900。
  - `docs/qa-evidence/change_manualreview/homepage-mapgis-cesium-selected.png`：广州 / 2025 Q3 / 选中有效网格和 POI / 定位完成 / 1440×900。
- [x] 明确输出“等待人工审核，未通过前不会继续下一模块”，然后停止等待。

## Definition of Done

- [x] 首页主 runtime 为 MapGIS Cesium，默认近二维俯视，完整渲染正式广州风险网格并以二维平面覆盖保持风险颜色与图例一致（自动化契约已覆盖；视觉完整性留给人工 gate）。
- [x] 网格点击、选中高亮、POI 定位/标记/上下文、年份季度区域更新、工具动作和 PNG 导出均有测试覆盖。
- [x] Cesium 按需加载，WMTS 配置和原生版权/MapGIS 标识保留，不接入 ion 或 World Terrain。
- [x] Cesium 失败时二维 runtime 是唯一可见且可操作的安全降级，旧 runtime 无重复事件。
- [x] 既有 `DashboardMapPanel`、HomeView 业务、风险分析页、正式三维页和受保护目录行为不变。
- [x] 定向测试、临时延长窗口后的正式数据集成测试、type-check、build-only、diff-check 通过；默认完整批次的 2 个历史数据测试文件共 3 项用例仅因 5 秒窗口超时；Impeccable detector 只运行一次。
- [x] 已提交本模块人工审核材料并停在 gate；2026-08-31 用户在当前任务中人工确认首页最终 zoom=10 通过。未提供新的截图文件，因此不虚构截图证据。
