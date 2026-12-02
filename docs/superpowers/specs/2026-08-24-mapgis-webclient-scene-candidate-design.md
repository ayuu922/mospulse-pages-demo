# MapGIS WebClient 正式三维场景整合设计

## 1. 文档目的与状态

本设计定义正式 /scene 的 MapGIS WebClient v17.8.1 三维整合边界、数据入口、风险模式、图层生命周期、点击选择、错误降级、性能门槛和验收契约。

正式 /scene 使用 MapGIS WebClient Scene Runtime；/scene-webclient 是同一页面的 QA 别名。旧 Scene/Mapbox 源码保留用于回溯和独立功能，但退出正式 /scene 路由。本设计正式接受架构 B，不是临时方案：二维和三维风险 Layer 均一次构造并常驻，任意时刻仅一个风险 Layer 可见，模式切换只写可见性和选中表现，首次进入允许预热较慢以换取后续切换流畅。

本设计不授权 Git 暂存、提交、推送或 Root 仓库操作；旧的按需重建计划不得继续使用，实施计划必须与本设计同步。

## 2. 目标与非目标

目标：

- /scene 与 /scene-webclient 使用同一个 MapGIS WebClient Scene 页面。
- 全程只有一个 Runtime、一个 Map、一个 SceneView 和一个 canvas。
- 复用 RiskScenePageVM、createFormalSceneGridCollection(page)、page.districtBoundaries 和唯一 spatialRouteContext。
- 保持 year / quarter / region / grid 深链、selected、详情和网格点击语义。
- 默认 columns，通过一个模式按钮切换二维风险网格和三维风险柱体。
- 保留固定 P99 Rmax 平方映射、30°初始倾角、固定南向纬度补偿和仅一次初始定位。
- 仅使用 MapGIS v17.8.1 公开 API。

非目标：

- 删除或重构旧 Scene/Mapbox Runtime；
- IGServer、M3D、3D Tiles、Voxel、ModelCache 或服务化替代；
- 内部 Cesium camera/primitive/material、shader、DOM 地图覆盖或 expression；
- featureExpressionInfo、valueExpression、labelExpressionInfo、Parser/evaluate；
- Mapbox addSource、Mapbox-style addLayer、setData、setFilter、setPaintProperty、setLayoutProperty、queryRenderedFeatures；
- POI 点击、popup、cluster、LISA、candidate priority、2.5D；
- 修改 CSV、processed 数据、风险计算、颜色、风险等级或 URL 语义；
- 第二套 URL watcher、第二个 SceneView、第二个 canvas 或新的 GIS 技术路线。

## 3. 正式路由、状态与数据入口

- /scene 指向新的正式 MapGIS WebClient Scene 页面。
- /scene-webclient 指向同一页面，仅作为 QA 别名。
- 两条路径复用同一 spatialRouteContext，继续读取、规范化、恢复和更新 year / quarter / region / grid；模式不写入 URL。
- 有效深链 grid 在正式数据准备完成后恢复 selected；无效 ID 安全清空，不改变其他查询参数。
- 点击通过现有 spatialContext.selectGrid(gridId) 更新 URL、selected 和详情。
- 模式切换不修改 URL、不清空 selectedGridId、不清空详情，也不调用相机定位。

正式数据流：

~~~text
RiskScenePageVM
├→ createFormalSceneGridCollection(page)
│  → 当前完整风险 Grid Collection
│  → 独立构造二维风险 Feature
│  → 独立构造三维风险 Feature
└→ page.districtBoundaries
   → 区县边界 Feature
   → 区县名称 Feature
~~~

正式三维页面禁止改用二维 Risk 页的 createRiskForecastGridCollection()，不重新读取 CSV、不重新计算风险、不从风险等级推断 Rmax。

## 4. 风险模式与显隐契约

~~~typescript
type SceneRiskMode = 'grid' | 'columns'
~~~

默认模式为 columns；状态键继续为 risk:grid、risk:columns、risk:districts。

规范化规则：

- risk:columns === true → columns；
- risk:grid === true 且 risk:columns !== true → grid；
- 两者同时为 true → 优先 columns，并将二维镜像归一为关闭；
- 两者均为 false、缺失或 undefined → 恢复 columns；
- risk:districts 不决定模式，只控制二维区县边界和名称。

页面不再显示两个独立风险开关，而显示一个模式按钮：columns 显示“切换到二维风险网格”，grid 显示“切换到三维风险柱体”，preparing/switching 时显示状态文本并禁用。一次点击只能调用一次 Runtime 模式更新。

## 5. 正式 Layer 架构与生命周期

### 5.1 两层常驻

首次创建后始终保持：

~~~text
flatLayer.features = 7,866
columnsLayer.features = 7,866
~~~

默认 flat.visible=false、columns.visible=true；grid 模式反之。任意时刻仅一个风险 Layer visible=true。非活动风险 Layer 保留完整 Feature、Symbol 和对象引用但 visible=false，不得通过 removeAll() 清空。

columns 模式：

~~~text
WMTS Basemap
→ 三维风险柱体 Layer：7,866
→ selected 三维高亮 Layer：0/1
→ 区县边界 Layer：0
→ 区县名称 Layer：0
~~~

grid 模式：

~~~text
WMTS Basemap
→ 二维风险网格 Layer：7,866
→ selected 二维高亮 Layer：0/1
→ 区县边界 Layer：11
→ 区县名称 Layer：11
~~~

风险 Layer、selected、区县边界和名称的引用在 Runtime 生命周期内稳定。模式切换不得重建 Map、SceneView、Runtime、canvas、风险 Feature 或风险 Symbol。

### 5.2 首次预热与数据更新

首次 loaded 或正式 collection 真正变化时进入 preparing：

1. 构造并 addMany() 二维 7,866 Features；
2. 构造并 addMany() 三维 7,866 Features；
3. flat.visible=true、columns.visible=false，等待至少两个 requestAnimationFrame；
4. flat.visible=false、columns.visible=true，等待至少两个 requestAnimationFrame；
5. 恢复当前模式，更新 selected 和二维区县可见性；
6. 进入 ready，启用按钮和点击。

不使用固定延迟。记录预热起止时间；超过 20 秒显示性能警告，但无 WebGL/shader/context failure 时允许继续。预热失败进入错误状态，不自动循环重试。

普通模式切换只写 flatLayer.visible、columnsLayer.visible、selected 模式表现和区县 visible，不执行风险 Layer removeAll()、addMany()、Feature/Symbol 重建、map.remove()、map.add() 或 goTo()。数据集合真正变化时两层各更新一次并重新预热；不重建 Map、SceneView 或 Runtime。destroy 时才允许清理两层。

## 6. 正式数据和 Rmax 高度

二维和三维风险 Feature 共用 gridId、geometry、riskLevel 和颜色，但分别构造。三维高度的唯一权威输入是 MapGisRuntimeGridProperties.riskValue，禁止使用 extrusionHeight、riskLevelHeight、rmaxVisualHeight 或 riskLevel 代替。

~~~text
SCENE_RMAX_DOMAIN_MIN = 0
SCENE_RMAX_DOMAIN_MAX = 2.6131780982017516
SCENE_RMAX_PREVIOUS_MAX_HEIGHT = 1200
SCENE_RMAX_MAX_HEIGHT_MULTIPLIER = 2
SCENE_RMAX_MAX_HEIGHT = 2400
~~~

~~~text
t = clamp(
  (riskValue - SCENE_RMAX_DOMAIN_MIN)
  / (SCENE_RMAX_DOMAIN_MAX - SCENE_RMAX_DOMAIN_MIN),
  0,
  1,
)

height = t ** 2 * SCENE_RMAX_MAX_HEIGHT
~~~

契约值：riskValue <= 0 为 0；非有限或缺失为 0；P99/2 为 600；P99 为 2400；高于 P99 封顶 2400；selected 为实际三维高度 +5，最大 2405。在 0 < riskValue < P99 内严格递增，含下限和封顶区间整体单调非递减。所有年份、季度和区域共用固定标尺。风险 RGB、完全不透明材质和高度映射不因模式切换改变。

## 7. selected 表现

selected 使用一个稳定的 MapGIS GraphicsLayer，selectedGridId、URL 和详情不随模式切换改变。

- columns：亮黄色不透明 PolygonSymbol3D + ExtrudeSymbol3DLayer，实际高度 +5；
- grid：亮黄色二维填充和高对比描边，不创建三维柱体；
- 无选择、无效 ID、空 collection 时清空；
- 更新不调用 goTo()，不重建 Map、SceneView、Runtime 或风险 Layer；
- 风险 Layer 关闭或模式切换不清空已有 selected 逻辑状态。

## 8. 区县边界和名称仅二维

正式全量诊断撤销了区县稳定覆盖三维柱体的结论：地面高度被遮挡，Z=2410 以及边界 2410/名称 2430 仍不可靠，根因为 BLOCKED_BY_MAPGIS_3D_DEPTH_SEMANTICS。

因此区县边界和名称只在 grid 模式显示；columns 模式两个 Layer 清空并隐藏，Feature 数为 0；grid 模式为正式 11 个边界和 11 个名称。risk:districts 同时控制二者，默认开启；columns 模式区县开关禁用并提示“二维模式可用”；三维侧栏仍显示 selected 所属区县。无效 Polygon/MultiPolygon 或 label point 只跳过对应 Feature，MultiPolygon 只使用最大主体生成一个名称。

禁止内部 Cesium、shader、DOM 投影覆盖、Mapbox 或 expression 绕过深度语义。

## 9. 点击、显隐与相机

- columns 模式只接受三维风险 Layer 的 SceneView.hitTest() 命中；
- grid 模式只接受二维风险 Layer 的命中；
- selected、区县边界和名称不是选择来源；
- 非活动或隐藏风险 Layer 命中必须过滤；
- preparing/switching 期间忽略点击；两层都不可见时不得产生新选择；
- 点击、模式切换、selected、年份、季度、区域和 Layer 更新不重新定位相机。

相机契约：initialGoTo=false；完整 collection 准备完成后最多一次 goTo(..., { animate:false })；有效 selected 用 selected 网格中心，无 selected 用当前 collection extent center 或最近有效网格中心，空 collection 不定位；基础倾角 30°，固定南向纬度补偿 0.3537964826125；不使用 flyTo、动态纠偏、定时器、内部 Cesium camera 或第二次定位。

## 10. WebGL 错误和恢复

捕获 SceneView 同步创建失败并监听标准 webglcontextlost。错误状态显示友好摘要、一次用户主动重试和返回现有二维风险页面入口；不自动循环重建，不把完整 Cesium 堆栈作为主要 UI。用户重试前销毁旧 Runtime，重试只能由用户触发。fragment shader failure、WebGL 初始化失败和外部 WMTS 网络错误分别记录。

## 11. 性能门槛

正式接受两层常驻：

~~~text
二维风险层：7,866 Features
三维风险层：7,866 Features
常驻风险 Feature：15,732
~~~

- 首次预热目标 <=15 秒，硬上限 20 秒；
- heap 目标 <=600MB，硬停止线 650MB；
- 后续 JavaScript 模式切换 <=100ms，视觉恢复 <=4 秒；
- 连续往返 10 次不持续恶化；
- 稳定平均 FPS >=24；
- 无 fragment shader failure、webglcontextlost 或重复 canvas；
- 单 Map、单 SceneView、单 Runtime、单 canvas。

必须记录构造、挂载、首次可交互、预热、切换、FPS、heap 和 Feature 数量。超过门槛即停止并报告，不得抽样、cluster、减少网格、合并回单一 symbol Layer 或使用私有 API 绕过。

## 12. 公开 API、安全边界和测试矩阵

以本地 MapGIS v17.8.1 类型和随包文档为准，使用 Map、SceneView、WMTSLayer、GraphicsLayer、Feature、Polygon/MultiPolygon、SimpleFillSymbol、PolygonSymbol3D、FillSymbol3DLayer、ExtrudeSymbol3DLayer、ColorMaterial、公开事件和 SceneView.hitTest()。

测试必须覆盖：正式 /scene 路由、/scene-webclient QA 别名和唯一 route context；两层各 7,866 且默认只有 columns 可见；10 次往返不调用风险 removeAll()/addMany() 且引用稳定；同模式直接返回；模式切换不重建 Map/SceneView/Runtime/canvas；selected 二维/三维表现、实际高度 +5、URL 和详情；二维区县 11+11、三维区县 0+0、risk:districts 同步显隐；Rmax literal、非有限、P99 封顶和单调性；活动 Layer hitTest 过滤；空数据、无效 grid/geometry；WebGL 失败不重复创建、context lost 错误态和用户重试；初始相机最多一次；Chrome/Edge 预热、FPS、heap、切换、canvas 和 WebGL QA。

自动化使用定向 Vitest、全量 Vitest、npm run type-check、npm run build-only、git diff --check 和禁止 API 扫描。不得提高 timeout、删除断言或将工具失败当业务通过。

## 13. 实施切片与 Git 边界

实施按计划的 11 个 Task 顺序执行。建议最终按三个逻辑边界审阅：一是模式契约、presentation/Rmax 和 Layer Adapter；二是 Runtime、wrapper、页面单按钮、预热和 WebGL 错误处理；三是路由、测试、文档和验证收尾。本设计不提前锁定 commit message。

所有边界排除旧 Scene/Mapbox dirty hunk、Root、LISA、candidate priority、POI 点击、probe、.gstack 和工具文件。实施阶段不得执行 Git 写操作，除非另行授权。

## 14. 自审标准

- 两层各 7,866 Feature 一次构造并常驻，模式切换只写 visible；
- 不出现“非活动风险 Layer 为 0 Feature”或“按需重建风险 Feature”的正式架构表述；
- 区县三维覆盖明确为 BLOCKED_BY_MAPGIS_3D_DEPTH_SEMANTICS，区县只在二维显示；
- Rmax 固定 P99 平方映射、2400/2405、30°、南向补偿和单次初始定位保持；
- WebGL 错误处理、性能门槛和双浏览器 QA 可验证；
- 无 TODO/TBD，章节连续，无尾随空白；
- 设计和计划同步后运行 git diff --check；
- 除设计、计划和本阶段明确源码/测试外，不产生或清理其他用户文件。
