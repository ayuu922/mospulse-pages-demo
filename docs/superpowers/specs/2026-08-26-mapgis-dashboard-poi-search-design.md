# 首页 MapGIS WebClient 底图与正式 POI 搜索设计

## 1. 文档目的、结论与实施边界

本设计定义 MosquitoAI 首页从自绘 Canvas 地图迁移到 MapGIS WebClient v17.8.1 二维 Runtime，并以本地 processed Scene 正式 POI Catalog 完全替换外部地址定位的架构、契约、状态优先级、错误降级、性能边界和验收标准。

正式采用方案 A：首页的标准 WMTS、风险网格、selected 网格和 selected POI 由同一个 `Map`、同一个 `MapView`、同一个 Runtime 和同一个地图 canvas 管理。方案 B 与方案 C 仅保留为否决记录，不进入实现。

本轮只完成只读审计和本设计文档，不修改源码、Root 数据、CSV、风险/热点/POI 生成逻辑，不执行暂存、提交或推送，也不生成实施计划。后续实施须在用户审阅并批准本设计后另行开始。

### 1.1 Task 0 / 实施前公开 API 探针门禁

正式实现前必须用 disposable probe 和真实 MapGIS v17.8.1 包完成以下硬探针。探针只验证公开契约和真实浏览器行为，不把探针代码、日志或截图带入正式功能。

| 探针 | 必须确认的公开行为 | 通过条件 |
| --- | --- | --- |
| 1. 截图签名 | `MapView.takeScreenshot()` 的准确参数、Promise/返回结构和 `dataUrl` 字段 | 能用不猜测的公开参数得到可消费的结果；参数或返回不符即停止 |
| 2. 截图内容 | 标准 WMTS、风险 Layer、selected 网格和 selected POI 是否真实进入截图 | 正常联网且 WMTS 已加载时四类内容均可从导出图确认；缺任一项即停止 |
| 3. WMTS 截图跨域 | 天地图 WMTS 是否因 CORS、WebGL taint 或其他浏览器安全限制导致截图失败 | 正常联网截图不因 WMTS 跨域失败；若失败，截图硬门禁不通过，不得宣称能力已实现 |
| 4. 定位调用 | `flyTo()` 或 `goTo()` 定位网格 `Extent` 的准确公开调用方式、完成时机和失败行为 | 能用公开签名可靠定位到网格 extent；否则停止 |
| 5. Renderer 原位切换 | 替换同一 `GeoJSONLayer.renderer` 后调用 `refresh()` 是否可靠切换风险等级、Rmax、热点三种模式 | 不重建 Layer 且三种模式均正确刷新；否则停止 |
| 6. WMTS load | `WMTSLayer.load()` 的真实 Promise、成功值和失败行为 | 成功/失败均可被 Runtime 明确观察和清理；否则停止 |
| 7. 容器尺寸响应 | 不调用 `innerView.resize()`、Mapbox `resize()`，不重建 MapView 时，容器尺寸变化是否自动更新 MapView | 1920×1080、1366×768 和响应式断点往返后内容与唯一 canvas 正确；否则标记 `BLOCKED_BY_PUBLIC_RESIZE_API` 并停止 |
| 8. resize 事件语义 | `ViewEventType.resize` 是公开通知事件还是可触发 resize 的能力 | 只把它当通知监听；若无法通过公开能力完成第 7 项，停止并请求 MapGIS 官方方案 |
| 9. 生命周期唯一性 | Runtime 生命周期内 Map、MapView 和地图 canvas 的实例数 | 各自始终为 1，模式/数据/尺寸变化不新增实例；否则停止 |

九项均为硬门禁。任一关键能力未通过时立即停止正式实现并报告证据；不得用 `any`、私有 API、直接 Mapbox、读取底层 canvas、重建 MapView 或合成内部事件绕过。disposable probe、运行日志和截图只用于门禁审计，不得进入正式提交。

## 2. 审计基线与事实结论

### 2.1 Git 基线

审计时 Frontend 仓库状态与给定基线一致：

- 分支：`feature/m8-2-m8-3-integration`；
- HEAD：`e7a1b3e288076edc8ef839235d8bd96a74c56763`；
- 暂存区为空；
- 既有 tracked 修改：`.gitignore`、`src/components/risk-forecast/ForecastMapPanel.test.ts`、`src/components/risk-scene/MapGisRiskSceneRuntime.test.ts`、`src/components/risk-scene/MapGisRiskSceneRuntime.vue`、`src/config/mapGisRuntime.test.ts`、`src/config/mapGisRuntime.ts`、`src/map/mapGisMapboxRuntime.ts`、`src/map/mapGisRiskRuntimeModel.ts`；
- 既有 untracked：`mapgis-cesium-probe.html`、`src/probes/`。

上述 dirty 与 untracked 内容属于既有工作，后续实施不得清理、回退、覆盖或纳入本功能的提交边界。本设计未操作 Root 仓库。

### 2.2 现有首页与截图链路

当前首页数据由 `HomeView.vue` 调用 `dataAdapter.loadDashboard()`，`processedDashboardRepository` 并行读取风险、Gi* 和决策事实，`processedDashboardMapper` 将正式结果映射为 `DashboardPageVM`。广州首页正式风险网格为 7,866 个，区域裁剪使用正式 `district_code`。

当前地图链路为：

```text
HomeView.vue
→ DashboardMapPanel.vue
→ GeoJsonGridRenderer.vue
→ 可见 Canvas + 命中 Canvas
```

背景仅是 CSS 渐变。截图由 `HomeView.saveMapImage()` 调用 `DashboardMapPanel.capturePng()`，再调用 `GeoJsonGridRenderer.capturePng()` 和可见 canvas 的 `toBlob()`。迁移后不得继续读取该 canvas；首页截图入口和下载文件名保持不变，底层改为 MapGIS 公开截图 API。

`AddressGridLocator.vue` 当前调用外部 `AddressServer`/`PoiServer`，再在浏览器执行点落网格计算。正式 POI 已自带 `grid_id`，因此该组件、外部服务调用和浏览器空间归属计算全部退出首页正式链路。

### 2.3 可复用的 MapGIS 边界

现有二维风险页只作为行为和公开 API 使用方式的参考，不作为首页 Runtime 的默认依赖。可参考的边界包括：

- `mapGisWebClient.ts` 中标准 WMTS 的 `Basemap + Collection<WMTSLayer>` 配置；
- 现有 Runtime 中单 `Map`、单 `MapView`、`flyTo()`、`destroy()` 和底图引用管理的生命周期模式；
- 现有 Risk Layer Adapter 中正式风险 `GeoJSONLayer`、selected `GraphicsLayer`、公开 Renderer/Symbol 与 Layer 原位更新模式；
- `MapGisWebClientRiskRuntime.vue` 中 `ViewEventType.immediateClick + MapView.hitTest()`、Layer ID 过滤、事件清理和销毁后抑制异步命中的模式；
- `spatialRouteContext.ts` 中 `year/quarter/region/grid` 的 URL 双向同步；
- `spatialContext.ts` 中共享 `selectedGridId` 与正式网格集合校验。

首页正式路径不得调用现有 Runtime 的 `innerView.resize()`；风险页包装组件会创建区县、热点和全量 POI 等首页不需要的 Layer；现有风险 Renderer 只支持风险等级，尚未覆盖首页 Rmax 与正式热点三种表现；现有 POI Layer 面向 Scene 全量 POI，不符合首页仅保留一个 selected POI Feature 的约束。因此首页默认建立自己的公开 API Runtime 和 Dashboard Layer Adapter，不要求修改正式 Risk WebClient 的 Runtime、Adapter 或私有 resize 行为。

## 3. 正式 POI 数据审计

正式资产位于 `public/processed-data/scene/manifest.json` 与 `poi.json`，由 `src/generated/processedSceneManifest.ts` 提供入口。审计结果：

- `schemaVersion = mosquitoai_processed_scene_v1`；
- 7,866 个唯一正式网格，几何全部为 `Polygon`；
- 11 个正式区县；
- POI 共 11,820 条，`poi_id` 全部唯一；
- 字段列为 `poi_id, poi_type, name, wgs84_lon, wgs84_lat, district_code, grid_id`；
- 11,820 条 POI 的 `grid_id` 均存在于正式 7,866 网格集合；
- 坐标全部为有限值，区县编码均有效；
- 当前资产没有 null/空名称，但 ViewModel 仍必须保留 null fallback 契约；
- POI 文件约 1.31 MB，适合作为一次加载、内存索引、跨页面复用缓存的轻量 Catalog。

正式类型与区县计数如下，集成测试必须锁定这些数值：

| 区域 | 学校 | 医院 | 市场 | 合计 |
| --- | ---: | ---: | ---: | ---: |
| 广州市 | 7,983 | 1,807 | 2,030 | 11,820 |
| 荔湾区 440103 | 404 | 110 | 245 | 759 |
| 越秀区 440104 | 443 | 132 | 137 | 712 |
| 海珠区 440105 | 791 | 137 | 127 | 1,055 |
| 天河区 440106 | 1,113 | 141 | 187 | 1,441 |
| 白云区 440111 | 1,331 | 322 | 498 | 2,151 |
| 黄埔区 440112 | 527 | 124 | 73 | 724 |
| 番禺区 440113 | 1,147 | 146 | 224 | 1,517 |
| 花都区 440114 | 699 | 212 | 239 | 1,150 |
| 南沙区 440115 | 414 | 115 | 93 | 622 |
| 从化区 440117 | 335 | 130 | 46 | 511 |
| 增城区 440118 | 779 | 238 | 161 | 1,178 |

当前 ViewModel/Repository 契约缺少派生计数元数据，但正式 POI 原始数据没有缺口。现有 TypeScript `ProcessedSceneManifest` 遗漏了资产中已经存在的 `poiTypeCounts`，实施时可补齐契约，不修改资产生成逻辑。

## 4. 方案比较与正式选择

### 4.1 方案 A：首页整体迁移到 MapGIS WebClient，正式采用

WMTS、风险网格、selected 网格和 selected POI 使用相同 WGS84 空间参考、相同 Map 与 MapView。地图点击、定位、截图、尺寸变化和销毁集中在一个 Runtime。模式和数据变化只更新已有 Layer，不重建地图对象。

优点是坐标、命中、相机、DPR、截图和生命周期只有一个权威来源；能参考正式二维风险页已验证的 MapGIS Layer 与点击模式，同时把首页实现与正式 Risk Runtime 隔离；错误和性能边界可独立测试。

### 4.2 方案 B：MapGIS 底图与现有 Canvas 网格叠加，否决

两个独立渲染器需要同步缩放、平移、旋转限制、DPR、容器尺寸、投影、截图时序和命中坐标。任何一个事件丢失或舍入差异都会让网格与底图漂移；截图还必须合成两个 canvas，并处理跨域与帧同步。该方案无法稳定满足单 Runtime、单 canvas 和准确命中的要求。

### 4.3 方案 C：保留假底图，仅新增 POI 搜索，否决

该方案不能提供真实标准 WMTS，也不能让 POI、网格与底图共享 MapGIS 空间视图，无法满足准确定位、地图成果输出和 MapGIS 平台能力验收。

## 5. 目标组件与职责边界

### 5.1 页面组合

`HomeView.vue` 继续作为组合根，职责为：

- 独立加载 Dashboard 主数据和 POI Catalog，二者失败互不阻塞；
- 持有仅当前首页会话有效的 `selectedPoi`；
- 通过共享 Store 读写 `selectedGridId`；
- 执行 POI 选择、地图点击、搜索清空、区域/时间变化的状态优先级；
- 在现有网格详情上方渲染 `DashboardPoiSummary`；
- 继续调用 `DashboardMapPanel.capturePng()` 下载 PNG。

`DashboardMapPanel.vue` 负责地图卡片组合：模式按钮、正式 POI 搜索、图例、工具栏、非阻断底图警告和 Runtime 错误态。它不持有业务选择真相，只将 `select-grid`、`select-poi`、`clear-poi` 事件传给页面。

新增 `DashboardPoiSearch.vue`，只负责搜索输入、结果状态、键盘与鼠标交互；搜索排序作为纯函数放在独立模块并单测。新增 `DashboardPoiSummary.vue`，只显示名称、类型、区县和所属网格。

新增首页专用 `MapGisDashboardRuntime`（Runtime 模块与 `MapGisDashboardRuntime.vue` 包装）和 `Dashboard Layer Adapter`，只创建首页所需的三层业务 Layer，不复用会创建区县边界和全量 Scene POI 的风险页包装组件。首页实现只依赖 Task 0 证明过的公开 API；现有 `mapGisWebClientRuntime.ts` 与 `mapGisWebClientRiskLayerAdapter.ts` 默认只作参考，不要求修改。只有确实存在无法隔离的共享能力时，才允许最小修改共享文件，并在设计变更中写明影响面、Risk WebClient 全量回归和浏览器验收范围。

### 5.2 首页地图唯一层级

```text
标准 WMTS Basemap
→ Dashboard risk GeoJSONLayer：当前区域正式网格
→ selected grid GraphicsLayer：0 或 1 个 Feature
→ selected POI GraphicsLayer：0 或 1 个 Feature
```

首页不创建独立热点 Layer、区县边界 Layer、全量 POI Layer、Canvas 网格覆盖或第二个 MapView。正式热点模式通过切换同一个 risk Layer 的 Renderer 实现。

## 6. ViewModel 与 Adapter 契约

POI Catalog 与 `DashboardPageVM` 分开加载，避免 POI 失败把首页风险主数据降为不可用。新增契约为：

```typescript
type DashboardPoiTypeVM = 'school' | 'hospital' | 'market'

interface DashboardPoiVM {
  poiId: string
  name: string | null
  poiType: DashboardPoiTypeVM
  longitude: number
  latitude: number
  districtId: RegionId
  districtName: string
  gridId: string
}

interface DashboardPoiCatalogVM {
  totalCount: 11820
  typeCounts: Record<DashboardPoiTypeVM, number>
  districtTypeCounts: Record<RegionId, Record<DashboardPoiTypeVM, number>>
  pois: DashboardPoiVM[]
}
```

`DataAdapter` 增加独立的 `loadDashboardPoiCatalog()`：

- `processedAdapter` 返回正式 Catalog；
- `apiAdapter` 允许注入同契约 loader，未配置时返回 offline；
- `mockAdapter` 明确返回 empty，不伪造正式 POI；
- 页面只依赖 Adapter 和 ViewModel，不读取 Scene DTO 或静态文件路径。

`poiId/name/poiType/longitude/latitude/districtId/gridId` 全程保留。`districtName` 由 Scene manifest 的正式区域表映射，不读取区县边界。Catalog Mapper 只做字段命名、区县映射和契约校验，不执行空间归属计算。

## 7. Repository、缓存与数据流

在现有单例 `sceneRepository` 上新增 `loadPoiCatalog()`，复用其 URL Promise cache：

```text
processedSceneAssetManifestUrl
→ loadCached(manifest.json)
→ 读取 poiFile
→ loadCached(poi.json)
→ decodeCompactTable<ProcessedScenePoiRecord>()
→ 校验数量、唯一 poi_id、三类、区县、有限坐标和 grid_id 格式
→ ProcessedScenePoiCatalog
→ processedDashboardPoiMapper
→ DashboardPoiCatalogVM
→ processedAdapter.loadDashboardPoiCatalog()
→ HomeView 独立 useAdapterResource
→ 一次构建规范化搜索索引
```

该入口不得读取 `periodFiles`、Scene 网格记录、三维数据、`geometryFile` 或 `districtBoundaryFile`。`loadDataset()` 与 `loadPoiCatalog()` 使用同一个 repository 实例和同一 cache；成功 Promise 跨首页/Scene 复用，失败 Promise 从 cache 移除，允许用户主动重试。

现有 Dashboard 风险主链保持不变：风险、Gi* 和决策仓库继续并行加载；Catalog 不是 `processedDashboardRepository.loadDataset()` 的依赖。

## 8. MapGIS Runtime 与 Layer 生命周期

### 8.1 单实例创建

Runtime 状态为 `idle → creating → ready/degraded → destroyed`，同步构造失败或 WebGL 失败进入 `error`。一个组件挂载周期只创建一次 Map、一次 MapView 和一组固定 Layer。创建完成以公开 `ViewEventType.loaded` 为准，不在构造函数返回后提前报告 ready。

风险、selected 网格和 selected POI Layer 在创建时按固定顺序加入同一 Map，引用保持到卸载。年份、季度、区域、展示模式、`selectedGridId` 和 `selectedPoi` 变化不得调用 Runtime `create()` 或创建新的 Layer。

卸载时依次取消公开事件、取消待执行的 requestAnimationFrame、断开 ResizeObserver、移除 WebGL DOM 监听并调用 `MapView.destroy()`。销毁后到达的 hitTest、Catalog 请求或定位任务不得再发出事件。

### 8.2 数据与表现更新

下列调用形态只有在 Task 0 逐项通过后才是实施契约；探针未通过时不得用其他私有或未验证调用替代。

- 年份/季度/区域变化：更新同一个 risk `GeoJSONLayer` 的 collection，并等待公开 `load()/refresh()` 完成；
- 模式变化：只替换同一个 risk Layer 的 `renderer` 并 `refresh()`，不重载 Feature；
- selected 网格变化：同一个 selected grid `GraphicsLayer` 执行 `removeAll()` 后最多 `add()` 一个 Feature；
- selected POI 变化：同一个 selected POI `GraphicsLayer` 执行 `removeAll()` 后最多 `add()` 一个 Point Feature；
- POI 选择：只更新两个 selected Layer，并对所属网格执行一次受控 `flyTo({ extent })`；
- 快速连续 POI 选择：使用递增 selection epoch 和单个 requestAnimationFrame 合并，旧 epoch 不提交状态、不定位，最终仅保留最后一次选择。

风险 collection 的广州上限为 7,866 Features；区县为其正式子集。地图上 selected grid 和 selected POI 各自上限为一个 Feature，绝不把 11,820 个 POI 放入地图 Layer。

## 9. 三种首页展示模式

展示模式继续为 `risk-level | rmax | hotspot`，默认 `risk-level`，只留在 `DashboardMapPanel` 会话态，不写入 URL。

- 风险等级：公开 `UniqueValueRenderer(field='riskLevel')`，沿用 `riskLevelPresentation` 四级颜色和图例；
- Rmax：公开 `ClassBreakRenderer(field='riskValue')`，按当前正式 collection 的有限最小/最大值生成固定数量分段，颜色沿用现有低风险绿色到高风险红色的 HSL 方向，图例保持连续标尺语义；
- 正式热点：公开 `UniqueValueRenderer(field='gistarClass')`，H99、H95 使用现有正式热点颜色，其他网格为中性灰色。

模式切换不得修改风险值、风险等级或正式热点事实，不使用 expression、shader 或浏览器重新计算 Gi*。空 collection 使用安全默认 Renderer 和空状态，不产生非有限分段。

## 10. POI 搜索规范

Catalog ready 后只构建一次规范化索引，每条索引保存原始 POI、源文件顺序、规范化名称、区县名和类型中文名。区域变化只过滤已有索引，不重建索引；每次按键不得重新构建 11,820 条记录。

规范化函数使用 Unicode NFKC、首尾裁剪、连续空白折叠为一个空格和 locale 小写。搜索不做拼音、模糊编辑距离或网络补全。

匹配与排序规则：

1. 规范化名称与完整查询相等；
2. 规范化名称以前缀匹配查询；
3. 规范化名称包含查询；
4. 区县名称、类型中文名或三字段组合文本匹配查询。

同级结果按源文件 `sourceOrder` 升序，保证稳定。先按当前区域过滤：`guangzhou` 搜索 11,820 条，区县只搜索相应 `districtId`；最后截取 20 条。输入使用约 120 ms 的轻量 debounce，查询和结果计算不触发地图更新。

null/空名称显示为“未命名学校”“未命名医院”或“未命名市场”，同时参与类型和区县搜索，但不虚构原始名称。

交互采用可访问 combobox/listbox：鼠标点击选择；下键进入或移动到下一项；上键移动到上一项；Enter 选择当前项；Esc 关闭结果并清除活动项但不清除既有 POI/网格选择。输入被清空时立即回到空查询状态并发出 `clear-poi`，只清除 selected POI 标记和摘要，不清除 selected 网格或 URL `grid`。

状态文案明确区分：空查询、正在加载正式 POI、Catalog 加载失败、无结果“未找到匹配的正式 POI”和 ready 结果数。

## 11. 选择状态、URL 与变化优先级

`selectedGridId` 是跨页面共享状态；`selectedPoi` 是 `HomeView` 的会话态，不进入 Pinia，不新增 `poi` URL 参数。URL 继续只同步 `year/quarter/region/grid`。

| 事件 | selectedPoi | selectedGridId / URL grid | 地图动作 |
| --- | --- | --- | --- |
| 选择有效 POI | 更新为最后一次 POI | 设为 POI 正式 `gridId` | 更新两个 selected Layer，定位所属网格一次 |
| POI `gridId` 不在当前网格集合 | 保持原值 | 保持原值 | 不定位，显示数据契约错误 |
| 地图点击不同网格 | 清除 | 更新为命中网格 | 更新高亮，不主动定位 |
| 地图点击 POI 所属同一网格 | 保留 | 保留 | 不重复定位 |
| 清空搜索输入 | 清除 | 保留 | 只清空 POI Layer |
| 年份/季度变化 | 保留 | 保留并在新数据到达后校验 | 更新 risk Layer，不重建 Runtime，不重复定位 |
| 区域变化且 POI 属于新区域 | 保留 | 暂时保留并由正式网格集合校验 | 更新 risk Layer和搜索过滤 |
| 区域变化且 POI 越界 | 先清除 | 暂时保留并由 Store 校验 | 清空 POI Layer，再按正式网格集合处理 |
| 刷新页面 | 不恢复 | 从 URL `grid` 恢复 | 恢复网格高亮与详情，不显示 POI |

现有 `setRegionId()` 与 `setQuarterId()` 默认会立即清除网格，和首页保留语义冲突。实施时给 Store setter 增加可选的 `preserveSelectedGrid` 选项，默认值保持现有页面行为；首页筛选明确传入 preserve，待新 Dashboard 数据到达后调用既有 `reconcileSelectedGrid()`。这样不改变其他业务页的默认契约，也不会制造第二套 URL watcher。

POI 选择前先以当前 `page.map.grids` 构建的 Set 验证 `gridId`，验证成功后才原子更新 `selectedPoi` 和 Store。坐标非有限的 POI 在 Catalog Mapper 中标记为契约错误并排除出可选搜索结果，绝不创建 MapGIS Feature。

## 12. 地图工具、定位、截图与 resize

地图工具继续保留放大、缩小、复位和适配当前区域。Runtime 只使用 Task 0 证明过的公开 `MapView.getZoom()`、`flyTo()` 或 `goTo()` 和正式 collection extent；区域变化或用户点击复位可适配区域，年份/季度/模式变化不复位相机。具体 overload、返回 Promise 和完成时机不得在探针前写死。

POI 定位以所属网格 Polygon 的 extent 为目标，不以 POI 点作为相机目标。定位后 selected POI 点仍显示在网格内，满足“定位网格并显示点标记”的双重语义。

“保留首页地图截图”是硬验收项，必须使用 Task 0 已证明的公开 `MapView.takeScreenshot()` 参数和返回结构。正常联网且 WMTS 已加载时，截图必须包含 WMTS、风险网格、selected 网格和 selected POI；不能只证明返回了一个 `dataUrl`。如果 WMTS 加载失败，可以导出纯业务 Layer 截图，但 UI 和结果必须明确标记底图缺失；如果 WMTS 因 CORS/WebGL taint 无法进入正常截图，则 Task 0 截图门禁失败，必须停止并报告，不得声称完整截图能力通过。任何情况下都不得读取 MapGIS canvas、`innerView` 或底层 Mapbox canvas 绕过。

首页布局首先提供稳定、确定的地图容器尺寸，优先依赖 MapView 通过公开能力自动响应容器变化。`ResizeObserver` 只用于检测尺寸和验收记录，不主动派发全局 `window.resize`，不制造尺寸反馈环；`ViewEventType.resize` 只作为公开通知事件监听，不描述成命令式 resize 能力。若 Task 0 证明 MapView 无法通过公开能力响应容器变化，立即将功能标记为 `BLOCKED_BY_PUBLIC_RESIZE_API`，停止实施并请求 MapGIS 官方方案。不得回退到 `innerView.resize()`、Mapbox `resize()` 或重建 MapView；现有 Risk Runtime 的 resize 行为和 `innerView` 类型声明属于单独技术债，不纳入本功能。

## 13. MapGIS v17.8.1 公开 API 边界

随包 `@mapgis/webclient-common@17.8.1` 与 `@mapgis/webclient-mapboxgl-plugin@17.8.1` 的静态文档审计列出以下公开 API 候选面；准确参数、返回结构和真实浏览器行为以 Task 0 为准，未通过探针前不得把候选面当成已验证实施事实：

- `Map`、`Basemap`、`Collection`、`WMTSLayer` 与 `WMTSLayer.load()`；
- `GeoJSONLayer` 的公开 `renderer`、`load()`、`refresh()`；
- `GraphicsLayer.add()/addMany()/removeAll()`；
- `Feature`、`Point`、`Polygon`、`Extent`、`SpatialReference`；
- `UniqueValueRenderer`、`ClassBreakRenderer`、`SimpleFillSymbol`、`SimpleLineSymbol`、`SimpleMarkerSymbol`、`Color`；
- `MapView` 构造、`on()/off()`、`getZoom()`、`flyTo()/goTo()`、`hitTest()`、`takeScreenshot()`、`destroy()`；
- `ViewEventType.loaded`、`immediateClick`、`resize`；
- `PictureFormat.PNG`。

截图文档的返回表写作 Object，示例以 Promise 使用并展示 `{ dataUrl }`；本地声明和调用签名只能在 Task 0 证明准确后收口为实际结构，不能用猜测或 `any` 先行实现。

两个 npm 包没有随包 `.d.ts`，项目使用 `src/types/mapgis-webclient-*.d.ts` 手工声明。现有声明缺少部分截图、Renderer 和 WMTS 公开面，却暴露了私有 `innerView`。首页不要求删除现有 `innerView` 类型声明，也不要求为了首页改写正式 Risk Runtime 的 resize 行为；如果 TypeScript 确实需要声明扩展，只能最小补充 Task 0 证明过的公开 API，并触发共享类型回归门禁。

首页正式路径禁止读取或调用内部 `innerView`、Cesium、`@mapgis/mapbox-gl` 对象方法、shader、expression、Mapbox source/layer/filter/paint/query API。`@mapgis/webclient-mapboxgl-plugin` 是本项目公开 MapGIS 二维插件入口，不等同于直接调用 Mapbox API。删除现有 `innerView` 声明或清理旧 Risk 私有调用属于单独技术债切片，不纳入本功能。

## 14. 错误与降级设计

### 14.1 WMTS

若 Task 0 证明该调用链的真实成功/失败行为，Runtime 可先以空 `Basemap` 创建 Map 和业务 Layer，再通过公开 `WMTSLayer.load()` 加载标准 WMTS；成功后把同一 Map 的 basemap 指向标准底图。缺 token、网络或元数据失败只设置 `basemapUnavailable` 警告，保持风险网格、点击、selected 与详情可用，不自动切换影像底图。若跨域限制使 WMTS 无法进入截图，则按截图硬门禁停止，不把它降格为“完整截图已通过”。

### 14.2 POI Catalog

Catalog 加载失败只禁用搜索并显示失败原因和用户主动重试入口；Dashboard 主数据、MapGIS 地图、风险模式、网格点击与截图仍工作。重试复用 repository 的失败移除缓存语义，不循环请求。

### 14.3 数据契约

- POI `gridId` 不在当前网格集合：不改变原 POI、原网格或 URL，显示契约错误；
- POI 坐标非有限：不进入可选索引，不创建 Feature，报告被排除记录数；
- 未知 `poiType`、未知区县或重复 `poiId`：Catalog 进入错误态，不静默改写；
- 无结果：显示“未找到匹配的正式 POI”；
- null 名称：使用类型 fallback，不视为 Catalog 失败。

### 14.4 Runtime 与 WebGL

同步创建失败、loaded 前失败或标准 `webglcontextlost` 进入可恢复错误态。容器在 capture phase 监听标准 WebGL DOM 事件，不读取底层 canvas 引用。错误 UI 提供一次用户主动重试；重试前完整销毁旧 Runtime，只有用户点击才能重建，不使用定时器或无限重试。完整堆栈进入开发日志，主要 UI 显示可读摘要。

## 15. 性能边界

- 广州市 risk Layer 为 7,866 Features，区县为正式子集；
- selected grid Layer 为 0/1，selected POI Layer 为 0/1；
- 地图中从不创建 11,820 POI 常驻 Layer；
- Catalog 文件只加载一次，规范化索引只构建一次，查询约 120 ms debounce；
- 模式切换只替换 Renderer，目标 JavaScript 处理时间不超过 100 ms；
- 年份、季度、区域和数据更新只刷新现有 risk Layer，不重建 Map/MapView/Runtime/canvas；
- POI 选择只提交最后一个 selection epoch，更新现有 selected Layers 并执行一次网格定位；
- Runtime 创建次数、Map 构造次数、MapView 构造次数和地图 canvas 数在组件生命周期内均为 1；
- 连续切换三种模式、四个季度、11 个区县和快速选择 POI 后，不出现 Layer/监听/ResizeObserver 数量增长；
- Chrome 与 Edge 控制台无应用错误、WebGL context loss、shader/expression 报错或未处理 Promise rejection。

## 16. 预计源码变更边界

以下是设计级文件预测，不代表本轮实施：

新增：

- `src/components/dashboard/DashboardPoiSearch.vue` 及测试；
- `src/components/dashboard/DashboardPoiSummary.vue` 及测试；
- `src/components/dashboard/MapGisDashboardRuntime.vue` 及测试；
- `src/adapters/processedDashboardPoiMapper.ts` 及测试；
- `src/map/mapGisDashboardRuntime.ts` 及测试，创建首页专用 Map、MapView 和公开生命周期；
- `src/map/mapGisDashboardLayerAdapter.ts` 及测试，只管理首页 risk、selected grid、selected POI 三层；
- `src/map/mapGisDashboardRuntimeModel.ts` 及测试，独立完成 `DashboardMapVM → MapGisRuntimeGridCollection`，避开已有 dirty 的 Scene/Risk Runtime Model；
- `src/utils/dashboardPoiSearch.ts` 及测试。

默认修改：

- `src/views/HomeView.vue`、`HomeView.test.ts`；
- `src/components/dashboard/DashboardMapPanel.vue`、`DashboardMapPanel.test.ts`；
- `src/adapters/dataAdapter.ts`、`processedAdapter.ts`、`apiAdapter.ts`、`mockAdapter.ts`；
- `src/types/viewModels/dashboard.ts`、`src/types/processedScene.ts`；
- `src/repositories/processedSceneRepository.ts` 及测试；
- `src/stores/spatialContext.ts` 及测试；
- `.env.example`、`env.d.ts`，移除首页不再使用的外部地址/POI 服务配置声明。

默认不修改：

- `src/map/mapGisWebClientRuntime.ts`；
- `src/map/mapGisWebClientRiskLayerAdapter.ts`；
- `src/types/mapgis-webclient-common.d.ts`、`src/types/mapgis-webclient-mapboxgl-plugin.d.ts` 中现有 `innerView` 声明。

条件性共享修改：

- 只有在实现阶段证明某项公开能力无法在首页专用 Runtime/Adapter 内隔离时，才允许对共享 Runtime、Risk Layer Adapter 或 ambient declarations 做最小修改；变更前必须写明受影响页面，并加入 Risk WebClient 全量回归测试和 `/risk` 浏览器验收；
- `mapGisWebClientRiskLayerAdapter.ts` 只有在可证明复用不会引入首页不需要的热点、区县或全量 POI 生命周期时才可修改，否则继续使用首页专用 Adapter；
- 任何共享类型扩展只能增加 Task 0 证明过的公开 API，不删除 `innerView` 声明，也不改写正式 Risk Runtime 的现有 resize 行为。

删除或在确认无其他调用后删除：

- `src/components/dashboard/AddressGridLocator.vue` 及测试；
- 仅为该组件服务的 `src/services/geocoding/`；
- 仅为外部地址落网格服务的 `src/utils/gridPointLocator.ts` 及测试。

清理 `innerView` 声明、旧 Risk 私有 resize 调用和相关共享技术债是独立切片，不纳入本功能。`GeoJsonGridRenderer.vue` 仍被热点和微生境等页面使用，不删除；首页只停止引用。`vite.config.ts` 与 `package.json` 不需要修改，不新增依赖。Root 数据、Scene manifest、`poi.json`、CSV、生成脚本、风险/热点/POI 计算均不修改。

## 17. 自动化测试矩阵

### 17.0 Task 0 探针矩阵与停止条件

- 使用真实 MapGIS v17.8.1 和 disposable probe，逐项记录截图参数/返回、截图像素内容、WMTS 跨域结果、定位调用、Renderer 刷新、WMTS Promise、容器尺寸响应、resize 事件语义和单实例计数；
- 9 项探针全部通过后，才允许进入首页正式实现；任一项失败立即停止并报告 `BLOCKED_BY_PUBLIC_RESIZE_API` 或对应能力的具体失败证据；
- 探针不得使用 `any`、`innerView`、Mapbox `resize()`、直接读取 canvas、重建 MapView 或合成内部事件；探针资产、日志和截图不得进入正式提交；
- 截图探针通过的必要条件是正常联网状态下导出图同时包含 WMTS、风险网格、selected 网格和 selected POI。仅能导出纯业务 Layer 不代表完整截图通过；该结果只能进入 WMTS 失败降级验证。

### 17.1 数据、Repository 与 Adapter

- `loadPoiCatalog()` 只请求 manifest 与 POI 文件，不请求 period、geometry 或 district boundaries；
- 成功结果跨调用复用同一 cache Promise，失败后允许主动重试；
- 正式 11,820 条、唯一 `poiId`、7,983/1,807/2,030 类型计数和 11 区精确计数；
- 正式字段、有限坐标、有效区县和 `gridId` 契约；
- Catalog Mapper 保留字段、补 districtName、保留 null name；
- processed Adapter 返回 ready，mock 返回 empty，API 支持注入和 offline；
- Catalog 失败不影响 `loadDashboard()`；
- Dashboard Adapter/ViewModel 仍传递 7,866 网格和三种模式所需字段。

### 17.2 搜索与组件

- NFKC、大小写、首尾/连续空白规范化；
- 名称完全、前缀、包含、区县、学校/医院/市场关键词和组合文本；
- 四级优先级、同级源顺序稳定、最多 20 条；
- 广州全量与 11 区过滤；
- null 名称三类 fallback；
- 空查询、loading、Catalog error、无结果和 ready；
- 鼠标、上下键、Enter、Esc、ARIA combobox/listbox；
- 清空输入只发出 `clear-poi`。

### 17.3 Runtime、Layer 与截图

- 单 Map、单 MapView、单 Runtime、单地图 canvas；
- `MapGisDashboardRuntime` 默认只依赖首页专用 Runtime/Layer Adapter，正式首页依赖链不导入共享 Risk Runtime 或 Risk Layer Adapter；
- 标准 WMTS 创建且首页没有底图切换控件；
- risk Layer 三种 Renderer 只在同一 Layer 引用上切换；
- 广州 7,866 与区县子集更新不重建 Runtime；
- selected grid 和 selected POI Layer 各自最多一个 Feature；
- hitTest 只接受当前 risk Layer 和当前网格集合；
- 地图点击不同网格清除 POI，同网格不重复定位；
- 快速连续选择只提交最后一个 epoch；
- Task 0 证明的 `takeScreenshot()` 参数和返回结构转 Blob，等待 Layer 更新，正常联网截图包含 WMTS、风险网格、selected 网格和 selected POI；
- WMTS 加载失败仍显示业务网格，并允许导出明确标记“底图缺失”的纯业务 Layer 截图；WMTS 跨域导致正常截图缺失时门禁失败；Catalog 失败只禁用搜索；
- Runtime 创建失败、webglcontextlost、用户主动重试和无无限重试；
- 稳定地图容器尺寸、ResizeObserver 检测、公开 `ViewEventType.resize` 监听和 MapView 在卸载时全部清理，不主动派发全局 `window.resize`；
- 禁止 `innerView`、Cesium、直接 Mapbox、shader 和 expression 的源码扫描。

### 17.4 页面、Store 与 URL

- POI 选择更新共享 `selectedGridId` 与 URL `grid`，URL 不出现 `poi` 或搜索文本；
- POI 摘要在网格详情上方；
- 刷新恢复网格高亮和详情，不恢复 POI；
- 年份/季度变化保留 POI 与网格；
- 区域变化保留区内 POI、清理越界 POI，再由 Store 校验网格；
- 清空搜索保留网格和 URL；
- 地图点击新网格保留新网格、URL 和详情；
- 模式、年份、季度、区域和选择变化不重建 Map/MapView。

### 17.5 工程验证

- `npm run type-check`；
- 全量 Vitest；
- `npm run build-only`；
- `git diff --check`；
- 正式首页依赖链禁止私有 MapGIS/Mapbox/Cesium API 扫描；
- 暂存区为空，变更范围默认只包含首页专用 Runtime/Adapter、POI/共享状态和必要配置；任何共享文件变更都必须同时满足 17.6 的回归门禁。

### 17.6 共享路径回归（仅条件触发）

若实施最终修改任何共享 Runtime、Risk Layer Adapter 或 MapGIS ambient declaration，除首页测试外必须额外运行并通过：

- Risk WebClient Runtime 定向测试；
- Risk Layer Adapter 定向测试；
- `ForecastMapPanel` 测试；
- `/risk` 浏览器验收；
- 风险网格点击、高亮、热点、POI、区县、WMTS 和截图相关回归；
- 单 Map、MapView、Runtime、canvas 生命周期检查。

若首页实现完全隔离，上述共享文件保持不变；17.6 不因首页新增功能而扩大为共享路径修改授权，但全量工程验证仍需执行。

## 18. 浏览器验收矩阵

Chrome 与 Edge 均执行：

1. 首页 DOM 中只有一个 MapGIS 地图 canvas，且没有旧首页 Canvas 覆盖；
2. 广州 7,866 风险网格显示在标准 WMTS 上，网格、底图和命中位置一致；
3. 风险等级、Rmax、正式热点三种模式均正确，切换不新增 MapView/canvas；
4. 搜索学校、医院、市场、区县名和具体 POI 名均有效，结果不超过 20；
5. 选择 POI 后定位所属网格，显示 POI 点、明显网格高亮、POI 摘要、网格详情和 URL `grid`；
6. 点击其他网格清除 POI 标记与摘要，并保留新网格详情和 URL；
7. 清空搜索只清 POI；刷新只恢复网格；
8. 年份/季度切换保留 POI 与网格且不重建 Runtime；
9. 区域切换正确过滤搜索并清理越界 POI；
10. 正常联网且 WMTS 已加载时，截图必须包含 WMTS、风险网格、selected 网格和 selected POI；WMTS 加载失败时只允许导出明确标记底图缺失的纯业务 Layer 截图；若 WMTS 跨域导致完整截图失败，Task 0 和浏览器门禁均不通过；
11. 首页提供稳定地图容器尺寸，1920×1080、1366×768 和响应式断点往返后地图尺寸正确，唯一 canvas 不拉伸、不裁切，不主动派发全局 `window.resize`；
12. Catalog、WMTS、Runtime/WebGL 错误态符合降级与手动重试契约；
13. 控制台无应用错误、未处理 Promise、WebGL context loss 或禁止 API 痕迹。

## 19. Git 提交边界与设计审阅门槛

本功能后续实施默认只能提交 Frontend 内与首页专用 Runtime/Layer Adapter、组件、Repository、类型、测试和必要配置直接相关的变更。`mapGisWebClientRuntime.ts`、`mapGisWebClientRiskLayerAdapter.ts`、现有 `innerView` 声明和正式 Risk Runtime resize 行为均不在默认范围；只有经过隔离失败证明的最小共享修改，才可在明确影响面和 17.6 全量回归通过后纳入。旧 Scene、Mapbox、LISA、candidate priority、`.gitignore`、disposable probe、Root 数据和其他既有 dirty/untracked 内容全部排除。

Task 0 的 disposable probe、日志和截图不属于正式提交；若其结果阻断公开 API 能力，必须停在门禁并报告，不得通过读取底层 canvas、私有 API 或重建 MapView 继续实现。

本设计完成后停在用户审阅门槛。只有用户明确批准设计后，才可另行生成实施计划；设计批准本身不授权暂存、提交、推送或 Root 仓库操作。
