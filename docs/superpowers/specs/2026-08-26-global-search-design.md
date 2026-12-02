# MosquitoAI 右上角全局搜索正式设计

## 1. 文档目的、状态与边界

本设计为 MosquitoAI 顶部右侧的“区域、指标或功能”全局搜索定义正式交互、数据契约、导航语义和测试边界。它只覆盖页面功能、业务指标、11 个正式区县和精确网格 ID；首页正式 POI 搜索继续由 DashboardPoiSearch 独立负责，不被本功能替换、复用或并入同一状态。

本轮只完成前端只读审计和本设计文档，不修改源码、测试、配置、依赖或实施计划，不启动开发服务器或浏览器，不操作 Root 仓库，不暂存、提交或推送，也不删除、回退、restore、clean、覆盖或整理既有 dirty/untracked 内容。本文档经用户审阅批准后，才进入单独的实施计划阶段。

本设计采用已批准的三个选择：

- 搜索范围方案 A：页面功能、指标、区县和精确网格；
- 顶栏下拉方案 B：输入框下方分组下拉，不进入独立搜索页或居中命令面板；
- 智能空间跳转方案 A：区县和网格选择复用现有 spatialContext 与 spatialRouteContext。

## 2. 只读审计结论

### 2.1 应用壳层与 Header

当前调用关系为：

~~~text
src/App.vue
  → src/layouts/AppLayout.vue
    → AppHeader.vue
    → AppSidebar.vue
    → RouterView
~~~

AppHeader.vue 当前的 global-search 只是一个不可交互的胶囊占位元素，显示“搜索区域、指标或功能”，没有输入框、搜索索引、下拉层、键盘处理、外部点击关闭或导航逻辑。Header 使用 sticky、z-index 30；header-actions 还包含通知和用户入口。没有已存在的 AppHeader 测试或可直接复用的全局搜索组件。

AppLayout.vue 不承载业务导航编排，也没有需要复制的搜索状态。GlobalSearch 应作为 AppHeader 的子组件放入 header-actions，搜索层以该搜索组件为定位基准；除非实现时发现共享布局的裁剪阻断结果层，否则不修改 AppLayout。

只读扫描未发现通用的 onClickOutside、搜索索引、组合框或 listbox 工具。DashboardPoiSearch.vue 和 dashboardPoiSearch.ts 只服务首页正式 POI，不能作为全局搜索的数据源或共享状态。

### 2.2 真实路由集合

router/index.ts 的正式页面路由为：

| 页面/功能 | 路径 | 路由名 | 是否允许作为搜索结果 |
| --- | --- | --- | --- |
| 首页态势 | / | home | 是 |
| 数据管理 | /data | data | 是 |
| 风险预测 | /risk | risk | 是 |
| 热点分析 | /hotspot | hotspot | 是 |
| 微生境解释 | /microhabitat | microhabitat | 是 |
| AI 决策 | /ai | ai | 是 |
| 三维场景 | /scene | scene | 是 |
| QA 场景别名 | /scene-webclient | scene-webclient | 否 |
| 决策简报 | /report | report | 是 |
| 关于 | /about | about | 是 |

未纳入搜索结果的还有 3 个仅在 DEV 编译分支插入的 MapGIS probe 路由，以及 catch-all 重定向。/scene-webclient 仅保留为现有 QA/兼容入口，搜索目录不得把它展示给用户；三维场景结果唯一指向 /scene。

### 2.3 空间路由与 Store 事实

src/router/spatialRouteContext.ts 当前明确维护以下空间同步路径：

~~~text
/
/risk
/hotspot
/microhabitat
/ai
/scene
/scene-webclient
/report
~~~

这些路径共享 year、quarter、region、grid 四个 URL 字段。parseSpatialRouteQuery 会按有效年份、季度和正式区县规范化输入；serializeSpatialRouteContext 只输出这四个字段；buildSpatialRoute 是正式的路径构造入口；installSpatialRouteSync 在路由进入前完成 URL → Store hydration，并在 Store 变化后去重 replace。网格格式校验当前已经是准确的：

~~~text
^R\d{3}_C\d{3}$
~~~

src/stores/spatialContext.ts 提供 setRegionId、setQuarterId、setSpatialContext、selectGrid 和 reconcileSelectedGrid。区域或季度默认变更会清除 selectedGridId；setSpatialContext 可原子更新区域和季度；reconcileSelectedGrid 只在页面加载正式有效网格集合后执行。全局搜索不得复制 query 拼接、hydration、路由同步或网格回退规则。

### 2.4 正式区县来源

src/config/dataSource.ts 的 regionOptionsVM 直接引用 src/generated/processedRiskManifest.ts 的 processedRiskRegionOptions，生成文件注释明确该列表来自正式 grid_base。审计得到的真实条目为一条广州市范围和 11 条正式区县：

| id | 名称 | districtCode |
| --- | --- | --- |
| district-440103 | 荔湾区 | 440103 |
| district-440104 | 越秀区 | 440104 |
| district-440105 | 海珠区 | 440105 |
| district-440106 | 天河区 | 440106 |
| district-440111 | 白云区 | 440111 |
| district-440112 | 黄埔区 | 440112 |
| district-440113 | 番禺区 | 440113 |
| district-440114 | 花都区 | 440114 |
| district-440115 | 南沙区 | 440115 |
| district-440117 | 从化区 | 440117 |
| district-440118 | 增城区 | 440118 |

全局搜索的“区县”组只展示这 11 个 district 条目，不在目录中手工复制名称或行政代码；广州市是空间范围默认值，不作为这组的第 12 个区县结果。

### 2.5 正式风险网格链路与网格验证结论

正式风险链路为：

~~~text
dataAdapter
  → processedAdapter
    → createProcessedRiskRepository
      → ProcessedRiskDataset / ProcessedGridFeature
        → processedRiskMapper
          → Risk 页面与 GridDetailVM
~~~

Repository 已有 manifest、grid geometry、季度 features、监测/历史重建/展望分片的 Promise cache。其正式资产位于 public/processed-data/risk/，manifest 声明 gridCount 为 7,866，geometryFile 为 grid-base.geojson，featureFiles 为四个季度分片。只读读取正式 grid-base.geojson 得到 7,866 个 Feature，当前扫描的 grid_id 全部符合 R 加三位数字、下划线、C 加三位数字的正式规则；没有发现必须复制第二份网格资产才能验证精确 ID 的缺口。

精确网格验证将使用该正式 Repository/DataAdapter/ViewModel 事实来源，而不是读取 CSV、首页 MapGIS Runtime 或新建搜索专用网格文件。验证结果需要同时返回规范化 gridId、所属 RegionId/名称和当前 period；因此实现应通过正式风险数据的结构化 feature 字段获得 district_code，不从展示字符串反推区县。

### 2.6 首页 POI 搜索边界

当前首页由 HomeView.vue 独立加载 DashboardPageVM 和 DashboardPoiCatalogVM，DashboardPoiSearch.vue 使用 dashboardPoiSearch.ts 对正式 POI Catalog 建索引，结果上限为 20，并维护首页自己的查询、选择、清空和重试事件。全局搜索明确不加载 11,820 个 POI，不导入该索引，不写入 selectedPoi，也不触碰首页 MapGIS Runtime。

### 2.7 审计结论

审计确认全局搜索可以在不复制正式数据资产的前提下实现。需要的结构化网格事实已经存在于正式风险 Repository 的 ProcessedGridFeature 中；不触发精确网格查询时不加载网格数据。未发现需要停止设计并报告的数据契约缺口。

## 3. 产品范围与不支持项

### 3.1 覆盖范围

1. 页面功能；
2. 业务指标；
3. 11 个正式区县；
4. 完整匹配正式规则的网格 ID。

至少提供以下别名：

- 风险、风险预测、风险等级、Rmax；
- 热点、Gi*、LISA、正式热点；
- 微生境、SHAP、PSPNet；
- AI、AI 决策、防控建议；
- 三维、三维场景、MapGIS；
- 数据、数据管理；
- 报告、决策简报；
- 首页、态势；
- 上述 11 个正式区县名称；
- 已验证存在的网格 ID，例如 R087_C036。

### 3.2 明确不支持

全局搜索不覆盖 11,820 个正式 POI、地址搜索、报告正文全文、数据资产全文、DeepSeek/LLM、后端搜索接口、拼音、拼音首字母、错别字纠正、编辑距离模糊匹配、语义推断、最近搜索、搜索历史持久化。不得把 /scene-webclient 或 DEV probe 路由当作用户搜索结果。

## 4. 顶栏交互与响应式布局

### 4.1 桌面端

AppHeader 的 header-actions 顺序改为：

~~~text
GlobalSearch → 通知 → 用户入口
~~~

GlobalSearch 保留当前胶囊视觉语言，但替换为真实 input。输入框 placeholder 为“搜索区域、指标或功能”。输入非空且有结果时，结果层紧贴搜索框下方展开，宽度约 420–480px，最大高度约 420px，最多渲染 8 条结果，超出部分在层内部滚动。结果层的定位上下文是 GlobalSearch 根节点，不使用固定的页面坐标，也不依赖地图或页面组件。

结果层的层级高于普通页面内容，低于全局模态框；Header 的 z-index 30 应保持，结果层不得穿透到通知或用户入口，也不得被主内容遮住。外部点击、Escape 或选择结果后关闭。

### 4.2 窄屏与移动端

移动端 Header 只显示搜索图标入口；点击图标后在 Header 内展开可用宽度的输入框和结果层。展开状态不得遮挡品牌、移动菜单或用户入口，输入框可以占据剩余弹性宽度。结果层应能超出输入框本身但不能被 Header 或页面主容器裁切；不得在地图 Canvas 或普通内容层内创建第二个搜索浮层。

桌面和移动端都保留相同结果顺序、键盘语义、ARIA 状态和选择事件。改变的是入口和布局，不是搜索数据或导航契约。

### 4.3 选择后的状态

选择任意结果后：

1. 先清空本地 query；
2. 收起结果层；
3. 取消活动项；
4. 调用导航组合式；
5. 导航完成或失败后将焦点返回搜索输入框/移动搜索入口；
6. 不把搜索词写入 URL、Pinia、SessionStorage 或 LocalStorage。

输入为空时不展开结果、不显示最近搜索、不预加载网格或 POI。无匹配时只显示一条紧凑状态，不创建大面积空白 listbox；如需无障碍通知，使用视觉隐藏的 aria-live 文本。

## 5. 搜索数据模型与目录

### 5.1 类型契约

~~~typescript
export type GlobalSearchKind = 'feature' | 'metric' | 'district' | 'grid'

interface GlobalSearchCatalogBase {
  id: string
  title: string
  description: string
  aliases: readonly string[]
  stableOrder: number
  icon: string
}

export interface GlobalSearchFeatureMetricEntry extends GlobalSearchCatalogBase {
  kind: 'feature' | 'metric'
  routePath: string
}

export interface GlobalSearchDistrictEntry extends GlobalSearchCatalogBase {
  kind: 'district'
  regionId: RegionId
}

export type GlobalSearchCatalogEntry =
  | GlobalSearchFeatureMetricEntry
  | GlobalSearchDistrictEntry

export interface GlobalSearchGridResult {
  id: string
  kind: 'grid'
  title: string
  description: string
  gridId: string
  regionId: RegionId
  regionName: string
  year: number
  quarter: QuarterNumber
  stableOrder: number
}

export type GlobalSearchResult = GlobalSearchCatalogEntry | GlobalSearchGridResult
~~~

GlobalSearchCatalogEntry 只描述轻量静态页面、指标和区县事实。网格不进入初始静态目录；只有完整格式查询通过正式验证后才产生 GlobalSearchGridResult。

### 5.2 功能目录

| 标题/别名 | 目标路径 | 说明 |
| --- | --- | --- |
| 首页、首页态势、态势 | / | 全市风险总览 |
| 数据、数据管理 | /data | 多源数据底座与质量中心 |
| 风险、风险预测、风险等级 | /risk | 季度风险预测和网格详情 |
| 热点、热点分析、正式热点 | /hotspot | Gi*、LISA 和热点变化 |
| 微生境、微生境解释、SHAP、PSPNet | /microhabitat | 环境归因和街景解释 |
| AI、AI 决策、防控建议 | /ai | 结构化事实和防控建议 |
| 三维、三维场景、MapGIS | /scene | 正式三维风险场景 |
| 报告、决策简报 | /report | 当前空间上下文的决策简报 |
| 关于 | /about | 正式关于页 |

### 5.3 指标目录

指标结果不创建独立指标页面，而是进入正式承载页：

| 指标/别名 | 目标路径 |
| --- | --- |
| Rmax、风险等级、风险预测 | /risk |
| Gi*、LISA、正式热点 | /hotspot |
| SHAP、PSPNet、微生境 | /microhabitat |
| AI 决策、防控建议 | /ai |

功能和指标的 stableOrder 在 catalog 文件中显式声明，不能依赖对象枚举顺序或运行时排序副作用。

### 5.4 区县目录

globalSearchCatalog.ts 只从 regionOptionsVM 过滤出 id 不为 guangzhou 的 11 个正式区县，映射为 district 结果。它不复制中文名称、行政代码、边界或网格数量。若正式区县配置增加或顺序变化，搜索目录随配置变化而变化；设计不为本功能增加第二份事实源。

## 6. 纯搜索规则

### 6.1 归一化

globalSearch.ts 提供无副作用的纯函数：

- 对普通关键词做 NFKC 归一化、去首尾空格、合并连续空白；
- 英文和英文缩写忽略大小写；
- Gi* 的星号保留并映射到唯一规范别名；
- Rmax 统一为不区分大小写的规范 token；
- 网格候选单独执行大写归一化，并只移除允许的空白，不改变下划线；
- 空字符串直接返回空结果。

归一化不包含拼音、首字母、编辑距离、错别字修正或语义推断。

### 6.2 匹配与排序

对每个目录项及其别名计算最优匹配等级：

1. 完全匹配；
2. 前缀匹配；
3. 包含匹配。

同等级按以下稳定规则排序：

1. 完整且已验证有效的网格 ID可以排在最前；
2. 功能与指标优先于区县；
3. 类别内使用显式 stableOrder；
4. 最后按 id 做确定性兜底。

排序完成后再全局截取最多 8 条，并按 feature/metric、district、grid 三组输出非空组。不是每组各取 8 条。结果按钮显示类型图标、主标题、简短说明和右侧类别标签。

### 6.3 网格格式与异步结果

只有完整匹配当前正式规则 R 加三位数字、下划线、C 加三位数字的查询才触发异步验证；例如 R087_C036。普通包含文本、格式不完整的 R087、非法字符或其他长度不会触发验证，也不会读取风险资产。

完整格式查询在验证期间显示紧凑 loading。成功后合并一个网格结果；不存在的网格显示紧凑的“无法验证该网格”状态，不导航、不写 Store、不写 URL。验证失败显示可重试的紧凑错误，不影响功能、指标和区县的同步结果。

## 7. 组件、纯函数与导航边界

### 7.1 GlobalSearch.vue

GlobalSearch 只负责：

- input 与移动搜索图标；
- 本地 query、打开/关闭和活动索引；
- 调用 globalSearch.ts 完成同步匹配；
- 接收或显示网格验证 loading/error/success 状态；
- 结果分组和最多 8 条渲染；
- ArrowUp、ArrowDown、Enter、Escape、Tab；
- compositionstart、compositionend 及输入法组合态处理；
- 点击外部关闭；
- combobox/listbox/option ARIA。

它不得直接读取页面组件、地图实例、Dashboard POI Catalog、Router、Pinia 或业务 Repository。导航通过明确的选择事件或注入的导航回调完成。

### 7.2 globalSearchCatalog.ts

该模块维护功能项、指标项、别名、目标路由和 stableOrder，并从 regionOptionsVM 生成区县项。它不加载网络、不读取 POI、不读取网格文件，不持有组件状态。

### 7.3 globalSearch.ts

该模块只暴露归一化、完整网格格式识别、匹配评分、稳定排序、分组和结果上限函数。它不得访问 Router、Pinia、网络或 DOM，纯函数测试不使用真实墙钟时间。

### 7.4 useGlobalSearchNavigation.ts

该组合式是唯一的导航编排边界，负责：

- Router 调用；
- 当前 spatialContext 读取和目标 context 构造；实际 Store 写入由空间路由守卫完成；
- buildSpatialRoute 与空间字段连续性；
- 区县选择；
- 精确网格验证；
- 最终页面跳转。

AppHeader 只连接 GlobalSearch 的事件、当前路由和该组合式，不直接拼接 URL，不直接调用业务 Repository，不把选择逻辑散落到 Header 模板。

必要时，spatialRouteContext.ts 只增加一个公开的空间路径判定出口，例如 isSpatialRoutePath(path)，其实现必须复用现有 spatialPaths；不得在搜索模块重新维护另一套路径集合。若现有出口可以直接复用，则不修改该共享文件。

## 8. 导航语义

### 8.1 功能与指标

功能和指标都使用当前空间上下文作为输入。若目标路径属于正式空间同步路径，则使用 buildSpatialRoute(targetPath, spatialContextFromStore(store))，保留当前 year、quarter、region、grid。/data 和 /about 不在空间同步路径中，导航到这两个页面时使用其正式路径，不人为附加未消费的空间 query。

### 8.2 区县

选择区县的顺序为：

1. 读取当前 spatialContextFromStore，复制出目标 context，将 region 替换为结果区县并将 grid 置为 null；
2. 当前路径属于空间同步集合时，使用 buildSpatialRoute(currentPath, targetContext) 保留当前页面；
3. 当前路径不属于空间同步集合时，使用 buildSpatialRoute('/', targetContext) 返回首页；
4. 先执行 Router 导航，不预先写入 spatialContext；
5. 由现有 installSpatialRouteSync 的路由守卫完成 URL → Store hydration，并由其既有规则清理旧 selectedGridId。

不得在搜索组件中手工判断网格归属或拼写 year/quarter/region/grid query。路由失败时 Store 保持原值；区县无效时不写 Store、不导航。

### 8.3 精确网格

验证输入是当前 Store 的 year、quarter 和规范化 gridId。生产验证器通过正式风险 Repository 的结构化数据集获取 feature：

~~~typescript
export interface GlobalGridValidator {
  validate(input: {
    gridId: string
    year: number
    quarter: QuarterNumber
  }): Promise<{
    gridId: string
    regionId: RegionId
    regionName: string
    year: number
    quarter: QuarterNumber
  } | null>
}
~~~

默认实现使用现有 createProcessedRiskRepository 的 loadGridContext(quarter) 入口。该入口只加载 manifest、共享 grid-base.geojson 和一个季度的 grid-features 分片，返回带有 grid_id 与 district_code 的 ProcessedGridContext；它不调用 loadForecastDataset，不加载四个风险记录分片。验证接口仍接收当前 year 和 quarter，并把 year 保留在验证结果和最终导航上下文中；网格几何和区县归属本身按季度网格上下文读取。

验证器按 quarter 缓存 ProcessedGridContext Promise：同一季度的每个新 gridId 都在已缓存的 context.features 中重新查找，不能把不含 gridId 的验证结果 Promise 作为 year-Qquarter 的唯一缓存值。若实现额外缓存单个结果，键必须至少包含 quarter:gridId。加载失败时删除对应的 quarter cache，允许重试；不读取原始 CSV，不创建第二份 geometry 或网格资产。

验证成功后：

1. 复制当前 spatialContextFromStore，构造 region 为所属区县、grid 为规范化 gridId 的 targetContext；
2. 使用 buildSpatialRoute('/risk', targetContext) 执行 Router 导航，不预先写入 Store；
3. 由 installSpatialRouteSync 路由守卫统一写入 region 和 selectedGridId；
4. 交由 Risk 页面已有深链 hydration、正式数据加载和网格高亮恢复。

验证无结果或出错时不改变 Store、不改变 URL、不导航。快速修改关键词或组件卸载后，epoch/取消标记抑制旧 Promise 的状态写入；旧结果不得闪回。

## 9. 可访问性与交互细节

- 输入框使用 role=combobox；
- 使用 aria-expanded 表示结果层是否打开；
- 使用 aria-controls 指向唯一 listbox；
- 下拉层使用 role=listbox；
- 每条结果使用 role=option；
- aria-activedescendant 始终指向唯一活动项 ID，未选中时为空；
- 活动项使用 aria-selected；
- 网格 loading/error 和无结果通知使用不抢焦点的 aria-live；
- compositionstart 将输入标记为组合态，compositionend 提交已组合文本并重新调度本地匹配；
- keydown 处理必须同时检查本地组合态标记和 event.isComposing；组合态期间忽略 Enter、ArrowUp、ArrowDown，不确认结果、不移动活动项，也不伪造选择；
- Escape 不触发结果选择；组合态结束后恢复正常键盘行为；
- ArrowDown 在末项后循环到首项，ArrowUp 在首项前循环到末项；
- Enter 选择当前活动项；没有活动项时不伪造选择；
- Escape 关闭下拉并把焦点返回输入框或移动入口；
- Tab 遵循浏览器自然焦点顺序；离开组件时关闭结果层，但不阻断用户继续访问通知和用户入口；
- 鼠标点击结果与键盘选择走同一选择函数；
- 点击 GlobalSearch 根节点之外关闭，不因点击结果层自身而误关闭。

结果层不得遮挡通知或用户入口；移动端不得裁切在标题栏、页面主容器或地图 Canvas 后面。

## 10. 异常、降级与安全边界

- 输入为空不加载网格、风险数据或 POI；
- 网格验证失败时功能、指标、区县结果继续可用；
- 验证 loading/error 只占用紧凑状态行；
- 快速输入使用 epoch，旧验证不能覆盖新查询；
- 路由失败后关闭下拉并显示一次紧凑失败提示，不进入永久 loading；
- 无效区县和无效网格不污染 Store 或 URL；
- 不调用 DeepSeek、Decision Assistant 或任何新后端端点；
- 不读取首页 POI Catalog；
- 不重建应用壳层、地图、MapView 或任何 MapGIS Runtime；
- 搜索词只存在组件本地内存，不写入 URL、Pinia、SessionStorage 或 LocalStorage；
- 不把用户输入拼接为 HTML，不使用 innerHTML；
- 不把完整网格数据或业务资产复制到新的静态目录。

## 11. 性能边界

- 初始 Header 只构建轻量静态目录，不加载完整网格或 POI；
- 本地匹配只遍历已建立的静态索引；
- 最多渲染 8 条结果；
- 精确网格数据只在完整格式出现后延迟加载；
- 同一 quarter 的不同 gridId 都在同一个 ProcessedGridContext 中独立查找，不发生结果串用；
- 不加载 loadForecastDataset 的四个风险记录分片；
- 不引入 Fuse.js、搜索 SDK 或其他依赖；
- 不使用真实墙钟时间作为 Vitest PASS/FAIL 条件；
- 浏览器验收确认常规输入没有明显卡顿、结果层滚动顺畅且 Header 不发生布局跳动。

## 12. 测试矩阵

### 12.1 纯函数

- 中文关键词、英文别名和大小写；
- 首尾空格及连续空白；
- Gi*、Rmax 和网格 ID 归一化；
- 完全、前缀、包含匹配；
- 功能/指标优先于区县；
- 稳定顺序和确定性兜底；
- 最多 8 条且按三组分组；
- 11 个区县来自 regionOptionsVM；
- 非法或不完整网格格式不触发异步验证；
- R087_C036 之类的完整格式正确识别。

### 12.2 精确网格验证

- 有效网格返回规范化 ID、所属区县和当前 period；
- 不存在网格返回 null；
- 正式数据加载失败；
- 快速更换完整网格查询的 epoch；
- 同一 quarter 复用 ProcessedGridContext Promise；
- 同一 quarter 的不同 gridId 都重新在 context.features 中查找，不复用错误的单网格结果；
- 不调用 loadForecastDataset，不加载四个风险记录分片；
- 失败缓存可重试；
- 组件卸载后 Promise 不写状态；
- 验证不创建第二份网格资产、不读取首页 POI。

### 12.3 导航

- 功能路由映射到九个用户可见正式页面；
- 指标进入各自承载页；
- /scene-webclient 不出现在结果中；
- 区县在空间页保留当前路径；
- 区县在 /data、/about 等非空间页返回 /；
- 区县变更清理 selectedGridId；
- 网格验证成功自动切换所属区县并进入 /risk；
- /risk 深链恢复 year、quarter、region、grid；
- 当前 year/quarter 连续；
- 无效结果不污染 Store/URL；
- 路由失败关闭下拉且不永久 loading。

### 12.4 GlobalSearch 组件

- 桌面真实输入框和移动搜索图标；
- 空查询不展开结果；
- 结果层定位于搜索框；
- 鼠标选择；
- ArrowUp、ArrowDown、Enter、Escape、Tab；
- compositionstart、compositionend 及 event.isComposing 期间忽略 Enter/方向键；
- 点击外部关闭；
- 无结果紧凑状态；
- 网格 loading/error 状态；
- clear query、关闭和焦点回归；
- combobox/listbox/option 全部 ARIA；
- 活动项 ID 唯一；
- 结果层不遮挡通知和用户入口；
- 窄屏不被 Header 或主内容裁切。

### 12.5 AppHeader 与回归

- AppHeader 真实 Header 调用关系；
- AppLayout 与 RouterView；
- router/index.ts 正式路由；
- spatialContext；
- spatialRouteContext；
- Risk 页面网格恢复与高亮；
- 首页 DashboardPoiSearch 仍独立可用；
- /scene、/report、/data、/about 等一级路由；
- DEV probe 路由不进入生产目录。

## 13. 预计文件范围

### 13.1 预计新增

- src/components/layout/GlobalSearch.vue；
- src/components/layout/GlobalSearch.test.ts；
- src/config/globalSearchCatalog.ts；
- src/config/globalSearchCatalog.test.ts；
- src/utils/globalSearch.ts；
- src/utils/globalSearch.test.ts；
- src/composables/useGlobalSearchNavigation.ts；
- src/composables/useGlobalSearchNavigation.test.ts；
- 必要的 src/types/globalSearch.ts；
- 网格验证的单元测试放在导航组合式测试中，并注入 GlobalGridValidator；生产实现只包装 createProcessedRiskRepository，不复制资产、不修改风险业务逻辑。

### 13.2 预计修改

- src/components/layout/AppHeader.vue；
- src/components/layout/AppHeader.test.ts；
- 只有在现有模块没有公开空间路径判定出口时，才最小修改 src/router/spatialRouteContext.ts 及其测试，公开复用现有 spatialPaths；不改变 URL 字段、hydration 或 Store 同步行为。

### 13.3 默认不修改

- src/layouts/AppLayout.vue，除非只读验收证明共享裁剪阻断搜索层；
- src/router/index.ts；
- src/stores/spatialContext.ts；
- src/repositories/processedRiskRepository.ts 的业务加载语义；
- DashboardPoiSearch.vue、dashboardPoiSearch.ts、POI Repository/Mapper/Catalog；
- MapGIS Runtime、Risk Layer Adapter、地图和 WMTS；
- DeepSeek、Decision Assistant、后端端点；
- Root 数据、脚本、文档、许可证；
- Vite 配置、依赖和 lockfile。

任何实现中发现的范围外 dirty/untracked 文件都只分类为既有用户修改并排除在本功能边界之外；不得删除、回退、restore、clean、覆盖或修改这些内容。

## 14. 验收门禁

实现完成后必须证明：

1. Header 初次渲染不加载网格或 POI；
2. 输入目录只包含功能、指标和正式区县；
3. 只有完整网格格式触发正式异步验证；
4. 成功网格选择最终 URL 只含 year、quarter、region、grid，且 Risk 页面恢复并高亮该网格；
5. 功能、指标、区县和网格均不调用 DeepSeek 或后端搜索接口；
6. 首页正式 POI 搜索状态与全局搜索状态完全独立；
7. /scene-webclient 和 DEV probe 不出现在用户结果；
8. 桌面、移动和键盘路径的 ARIA 状态一致；
9. no-result、loading、error 均为紧凑层，不产生永久遮挡或焦点陷阱；
10. 不复制正式网格或 POI 数据资产。

## 15. 文档自审基线

本文档写入后应再次确认：

- 不含未完成占位词；
- 没有把 POI 写入全局搜索范围；
- 没有独立搜索页或命令面板方案残留；
- 没有后端/DeepSeek 搜索路径；
- 区县和网格跳转语义唯一；
- 组件职责不重叠；
- 所有路径与本次只读审计的仓库一致；
- 章节编号连续；
- 新增内容没有尾随空白；
- git diff --check 通过。
