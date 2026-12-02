# MapGIS WebClient 正式三维场景整合实施计划

> For agentic workers: REQUIRED SUB-SKILL: Use superpowers:executing-plans to execute this plan task by task. Every behavior change follows superpowers:test-driven-development; unexpected failures follow superpowers:systematic-debugging.

本计划与设计文档一致，正式采用架构 B：二维和三维风险 Layer 均一次构造并常驻，模式切换只修改可见性。计划不授权 Git 暂存、提交、推送或 Root 仓库操作。

## Goal

将正式 /scene 迁移到 MapGIS WebClient Scene Runtime，并保留 /scene-webclient 作为同页 QA 别名。最终默认 columns，一个 Map/SceneView/canvas，两个风险 Layer 各 7,866 Features，任意时刻只有一个风险 Layer 可见。

必须保留：

- createFormalSceneGridCollection(page) 与 page.districtBoundaries；
- year / quarter / region / grid 和唯一 spatialRouteContext；
- 固定 P99 Rmax 平方映射，最大 2400，selected 最大 2405；
- 30°初始倾角、南向补偿 0.3537964826125、initialGoTo:false 和仅一次初始定位；
- 二维专属区县边界/名称、单按钮模式切换和 WebGL 错误降级。

禁止 Mapbox API、内部 Cesium、shader、expression、flyTo、cluster、抽样、减少网格或第二套 URL/地图生命周期。

## Architecture contract

### Risk layers

~~~text
flatLayer.features = 7,866
columnsLayer.features = 7,866
columns.visible = true
flat.visible = false
~~~

首次创建和数据集合真正变化时，两个 Layer 各执行一次完整更新。普通模式切换不执行风险 removeAll()、addMany()、Feature/Symbol 构造、map.remove() 或 map.add()，只改变两个 Layer 的 visible、selected 表现和二维区县可见性。

### Modes and UI

~~~typescript
type SceneRiskMode = 'grid' | 'columns'
~~~

risk:columns 是权威模式输入，risk:grid 是兼容镜像。默认 columns；一个按钮在“切换到二维风险网格”和“切换到三维风险柱体”间切换。preparing/switching 时按钮禁用并显示状态文本，一次点击一次 Runtime 更新。

### Preparation

首次 loaded 后构造并挂载两套风险 Feature，按 flat→columns 顺序各等待至少两帧预热，恢复目标模式后才启用点击和按钮。数据周期/区域真正变化时两套 Layer 各更新一次并重新预热。准备失败或 WebGL context lost 进入友好错误状态，不自动循环重建；用户可主动重试或返回二维页面。

### Districts

三维区县覆盖已被正式诊断为 BLOCKED_BY_MAPGIS_3D_DEPTH_SEMANTICS。columns 模式区县边界和名称为 0 并隐藏；grid 模式为 11+11，risk:districts 同步控制二者。不得以私有 API、shader、DOM 覆盖或表达式绕过。

## Global constraints

- 开始和结束确认分支 feature/m8-2-m8-3-integration、HEAD 41786f33d899e41092e45e54feafbd31d33272ea、暂存区为空；不一致即停止。
- 不创建 worktree、不切换分支、不转移 dirty 内容；保护 .gitignore、旧 Scene/Mapbox、LISA、candidate priority 等既有 hunk。
- 不操作 Root，不运行 npm run build、npm audit fix，不安装依赖。
- 任何 Task 先 RED 后 GREEN；正常目标 RED 不停止，mock/type/fixture 假失败必须先修正测试证据。

## Task 1: Baseline and implementation-surface audit

Files：只读最新设计、当前候选 Runtime、Adapter、页面、配置、路由和专用测试。

1. 核对分支、HEAD、暂存区和受保护 dirty 内容。
2. 读取设计并确认正式数据入口、模式、Layer 数量和排除项。
3. 建立源码导出、props、事件和测试 fixture 对照表。
4. 运行相关定向测试并记录基线。

Acceptance：不修改受保护文件；确认修改面只限新增 Scene 文件及其专用测试、页面和本计划/设计。

## Task 2: Add the single risk-mode contract

Files：src/config/mapGisWebClientScene.ts、对应测试。

TDD 先覆盖 columns-only、grid-only、同时 true、同时 false/缺失和镜像 visibility，观察 RED；再实现 SceneRiskMode、resolveSceneRiskMode、createSceneRiskModeVisibility。

Acceptance：默认 columns；模式不写 URL；不修改受保护 mapGisRuntime.ts；只有一个权威模式解析。

## Task 3: Lock presentation, target and Rmax contracts

Files：src/map/mapGisWebClientScenePresentation.ts、对应测试。

TDD literal 覆盖 0→0、P99/2→600、P99→2400、超 P99 封顶、非有限→0、有效范围严格递增、selected 实际高度+5 最大 2405、collection/selected center、空集合不定位、经度不变、纬度减 0.3537964826125、pitch -Math.PI/6 和无额外 orientation。

实现命名常量：

~~~text
SCENE_RMAX_DOMAIN_MIN = 0
SCENE_RMAX_DOMAIN_MAX = 2.6131780982017516
SCENE_RMAX_PREVIOUS_MAX_HEIGHT = 1200
SCENE_RMAX_MAX_HEIGHT_MULTIPLIER = 2
SCENE_RMAX_MAX_HEIGHT = 2400
~~~

Acceptance：riskValue 是唯一 Rmax 输入；无动态 global min/max；目标点和相机调用契约稳定。

## Task 4: Build both complete risk layers once

Files：src/map/mapGisWebClientSceneLayerAdapter.ts、对应测试。

TDD 先将测试改为两个 Layer 各 7,866、默认仅 columns 可见、模式往返不构造/不 removeAll()/不 addMany()，确认旧按需实现准确 RED。

实现 createRiskSceneLayers(collection)、updateRiskSceneLayers(adapter, collection)：二维和三维 Feature/Symbol 各构造一次并批量加入；setRiskSceneMode(adapter, mode) 只写 visible，不接收 collection。

Acceptance：两个 Layer 引用稳定；10 次往返无风险 Feature 构造、removeAll 或 addMany；集合变化时两层各更新一次；风险 RGB、alpha、edge 和 Rmax 映射不变。

## Task 5: Make selected representation mode-aware

Files：同一 Scene Layer Adapter 及对应测试。

TDD 覆盖 columns 亮黄色不透明 Extrude（实际高度+5）和 grid 亮黄色二维 Fill；同一 selected GraphicsLayer 最多一个 Feature；模式切换保留 selectedGridId、URL、详情且不调用 goTo。

实现只更新现有 selected Layer 的 Feature/symbol 表现，不创建第二个 selected Layer，不重建风险 Layer。

Acceptance：P99 selected 为 2405；无效 ID/空集合安全清空；模式切换不移动相机。

## Task 6: Keep district overlays 2D-only

Files：src/map/mapGisWebClientSceneDistrictAdapter.ts、对应测试。

TDD 覆盖 grid 11 边界+11 名称、columns 0+0 且隐藏、往返引用稳定、risk:districts 同步显隐和无效几何跳过。

实现只在二维模式显示正式区县 FeatureCollection；MultiPolygon 使用最大主体 label point。不得实现三维 Z 覆盖或私有深度绕过。

Acceptance：三维区县覆盖硬门禁保持 BLOCKED_BY_MAPGIS_3D_DEPTH_SEMANTICS；二维线和名称可测试且共同受开关控制。

## Task 7: Runtime lifecycle, preparation and WebGL failure

Files：src/map/mapGisWebClientSceneRuntime.ts、对应测试。

TDD 覆盖 loaded 后一次创建/挂载两层、preparing→ready、至少两帧预热、更新后两层各更新一次、模式切换只改 visible、点击只查询活动 Layer、首次 goTo 最多一次、空数据不定位、预热失败不自动重试、SceneView/context failure 错误态。

实现 ScenePreparationState = idle|preparing|ready|failed 和 onPreparationStateChange。preparing 时暂停点击/模式切换；ready 后启用交互；失败时报告可读错误，不循环创建 Map/SceneView/Runtime；destroy 允许清理 Layer。

Acceptance：一个 Runtime/Map/SceneView/canvas；数据更新不重建它们；模式切换不 goTo。

## Task 8: Wrapper preparation state and overlay

Files：src/components/risk-scene/MapGisWebClientSceneRuntime.vue、对应测试。

TDD 覆盖 preparation callback 转发、preparing 遮罩、ready 后按钮/地图可交互、失败事件和单 Runtime。

实现“正在准备三维风险场景…”的地图内遮罩，不用固定 timeout；只透传 Runtime 状态，不创建第二个 Map/SceneView。

## Task 9: Formal page single-button interaction

Files：src/views/RiskWebClientSceneView.vue、对应测试。

TDD 覆盖单一模式按钮、快速连点保护、preparing/switching disabled、完成后文案、二维模式区县控件可用、三维模式区县控件禁用/提示、超过 20 秒性能警告、URL/详情/相机保持。

实现页面层 requestSceneRiskMode(nextMode) 单入口；一次点击一次 Runtime 更新；不修改共享 LayerPanel 的其他页面行为。

## Task 10: Formal route and integration contract

Files：仅纳入 /scene 与 /scene-webclient 同页所需的独立路由和专用测试 hunk；受保护混合 hunk 不得纳入。

TDD 覆盖两条路径、唯一 spatialRouteContext、year/quarter/region/grid 深链恢复和更新、页面不重复挂载。

Acceptance：不创建 mode URL 参数、第二套 watcher、旧 Scene loader 或第二个 canvas。

## Task 11: Verification, browser QA and document synchronization

1. 运行所有 Scene 定向测试，再运行全量 Vitest、type-check、build-only、diff-check 和禁止 API 扫描。
2. 如 dashboard 测试出现偶发 5 秒超时，关闭 QA 资源后按既有规则独立运行三次，不改 timeout。
3. 在首个可用 5202+ 端口以 127.0.0.1 启动 QA 服务，不启动不必要的 browse daemon；工具连续失败两次则保留服务并请求人工 QA，标记 NEEDS_MANUAL_QA。
4. Chrome/Edge 验收：默认 columns、预热遮罩、两层各 7,866、任意时刻单一可见、10 次往返、selected、URL/详情/相机、二维区县 11+11、三维区县 0+0、单 canvas、FPS/heap 和 WebGL 状态。
5. 只在验证后同步设计和计划，删除所有按需重建、非活动 0 Feature、常驻 <=7,866 和临时方案措辞。

Acceptance：预热目标 <=15s/硬上限20s；heap <=600MB目标/650MB停止；切换 JS <=100ms、视觉 <=4s；平均 FPS>=24；无 shader/context loss；保留服务等待人工确认，不执行 Git 写操作。

## Final handoff

报告 11 个 Task 状态、修改/新增文件、两层 Feature 数量、selected 表现、二维区县行为、Runtime/Map/SceneView/canvas 生命周期、WebGL 错误处理、自动化和浏览器结果、性能数据、禁止 API 扫描、Git 状态及三个 commit 边界建议。除非另行授权，不执行 git add、commit、push、merge、rebase、amend、reset、restore、checkout、stash 或 clean。
