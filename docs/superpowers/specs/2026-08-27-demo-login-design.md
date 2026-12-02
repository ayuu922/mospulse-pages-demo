# MosquitoAI 本地演示登录设计

> 日期：2026-08-27
>
> 状态：已实施；自动化验证已通过，浏览器人工 QA 未在本次提交前执行
>
> 适用前端：`mosquito-ai-frontend/`

## 1. 文档目的、背景与范围

本设计为 MosquitoAI 前端增加一个明确标注为 `DEMO_ONLY` 的本地演示登录入口。它的目标是让演示流程在进入业务页面前有一个可重复、可测试、可退出的访问门槛，不把本地演示机制描述成生产安全认证，也不提前引入后端账号体系。

只读审计确认当前前端的主要壳层关系为：

```text
src/main.ts
  → src/router/index.ts
  → src/App.vue
  → src/layouts/AppLayout.vue
      → AppHeader.vue
      → AppSidebar.vue
      → RouterView
```

当前路由包含首页、数据管理、风险预测、热点分析、微生境解释、AI 决策、二维/三维场景、报告和关于页面；开发环境还会动态加入 MapGIS probe 路由。`src/router/spatialRouteContext.ts` 通过全局 `beforeEach` 在路由进入时完成 URL 到 `spatialContext` 的 hydration，并在状态变化后用 `replace` 同步回 URL。

本设计只覆盖前端本地演示认证、登录页、路由访问控制、应用壳层切换和退出入口。它不改变空间状态业务语义，不重构全部路由为嵌套路由，不改变业务页面、地图、搜索或数据链路。

本轮交付边界：只创建本文件；不修改源码、测试、配置、依赖、lockfile、后端、Root 仓库中的其他文件，不运行服务、测试或构建，不暂存、不提交、不 push。

## 2. 已批准决策与不可变约束

| 项目 | 设计决定 |
| --- | --- |
| 认证模式 | 前端本地 `sessionStorage` 演示认证 |
| 演示账号 | 用户名 `admin` |
| 演示密码 | 密码 `123321` |
| 标识 | 在模块、登录页和相关文档中明确写出 `DEMO_ONLY` |
| 会话范围 | 同一标签页刷新后保持；关闭标签页或清除该标签页会话后失效 |
| 持久化内容 | 只保存一个版本化的已登录标记 |
| 禁止持久化 | 不保存用户名、密码、表单值、Token 或用户资料 |
| 禁止依赖 | 认证方案不使用 `localStorage`、Pinia、Cookie、后端接口、DeepSeek 或 JWT；现有业务空间状态仍保留其既有 Pinia |
| 公开页面 | 只有 `/login` |
| 业务页面 | 现有业务路由和 DEV probe 全部需要演示登录 |

账号和密码只用于浏览器内存中的一次精确比较。它们不是生产凭据，也不能被称为“密钥”或“安全账号”。本地源代码中可以存在这组演示常量，但任何成功登录后的浏览器存储只允许出现版本化标记，例如：

```text
key:   mosquitoai:demo-auth:v1
value: authenticated
```

上面的 key 和 value 是本设计约定的内部格式；它们不是对外 API，也不应被业务页面直接读取。版本号用于后续演示格式变化时自然失效旧标记。

## 3. 登录路由、应用壳层与页面视觉

### 3.1 `/login` 路由与壳层切换

在 `src/router/index.ts` 增加正式 `/login` 路由，使用 `LoginView`，并给该路由设置明确的 route meta：

```ts
meta: {
  layout: 'auth',
  public: true,
}
```

只有 `/login` 设置 `layout: 'auth'`。现有业务路由和 DEV probe 不批量添加 `layout: 'app'`；`meta.layout` 缺省时，`App.vue` 统一使用现有 `AppLayout`。即使未来新增路由忘记填写 meta，守卫也必须按受保护路由处理，不能因为 meta 缺省而公开访问。只有名为 `login` 且路径为 `/login` 的路由可被守卫视为公开页面。

优先在 `src/App.vue` 采用最小壳层选择：使用 `useRoute()` 读取 `route.meta.layout`，当 layout 为 `auth` 时只渲染根级 `RouterView`，否则渲染现有 `AppLayout`。概念结构如下：

```text
route.meta.layout === 'auth'
  → RouterView → LoginView

其他路由
  → AppLayout
      → AppHeader
      → AppSidebar
      → RouterView → 业务 View
```

这样不需要把所有现有路由改造成嵌套路由，也不需要复制一套业务导航。登录页不会挂载 `AppHeader`、`AppSidebar` 或业务 `AppLayout`；登录成功后，应用壳层按路由变化恢复，现有业务页面正常进入。

### 3.2 视觉参考与桌面布局

本设计以用户在本需求中提供的 MosquitoAI 登录页截图作为视觉参考，只提取其布局、层次、色彩和留白关系；截图本身不是运行时资产，不直接作为页面背景，也不复制为临时截图提交到仓库。实施阶段使用可维护的 CSS/SVG 或项目中已有的正式资产重建插画区域。

桌面端采用“顶部品牌栏 + 左侧欢迎区 + 右侧登录卡片”的结构：

```text
┌─────────────────────────────────────────────────────────────────────┐
│ MosquitoAI 品牌标识                                  DEMO_ONLY       │
├───────────────────────────────────────┬─────────────────────────────┤
│ 欢迎登录 MosquitoAI                   │ 白色圆角登录卡片             │
│ 城市蚊媒风险监测、预测、分析与决策支持 │ 账号                         │
│                                       │ 密码       显示/隐藏         │
│ 淡化城市风险网格 / 蚊媒安全插画        │ 登录按钮                     │
│                                       │ 错误提示                     │
└───────────────────────────────────────┴─────────────────────────────┘
```

具体视觉约束：

- 顶部品牌栏保持 MosquitoAI 的绿色品牌标识和平台副标题，使用浅色背景与细边界。
- 左侧欢迎区包含“欢迎登录 MosquitoAI”、平台说明，以及低对比度的城市风险网格/蚊媒安全插画；插画用于建立空间分析和公共卫生语境，不承载可交互业务数据。
- 右侧是白色、圆角、轻阴影卡片，保留充足内边距和清晰的标题—字段—按钮层级。
- 主色沿用现有 `--color-primary`、`--color-primary-dark`、`--color-primary-soft` 等变量；背景沿用浅色 `--color-background` 方向，避免引入第二套绿色体系。
- 卡片和输入框的圆角、边界、阴影遵循现有 `base.css` 的 `--radius-*` 和 `--shadow-card` 语言；不使用厚重渐变、强烈玻璃拟态或无业务意义的装饰。
- 参考截图中出现的“记住我”和“忘记密码”不纳入本设计，登录页不得渲染这两个入口。

### 3.3 移动端布局

在移动端切换为单列：品牌栏保留品牌名和可读的 `DEMO_ONLY` 说明，登录卡片占据主要宽度，左侧大插画弱化为低高度背景装饰或直接隐藏。页面需要在现有最小宽度约束下避免横向溢出，输入框和提交按钮保持可触达的高度和间距。

移动端不依赖桌面侧栏或桌面宽度；登录页本身不显示移动导航抽屉。业务页登录后仍沿用当前 `AppLayout` 的移动端布局和菜单入口。

### 3.4 表单字段、状态与可访问性

登录卡片包含以下控件：

- 用户名：明确的 `<label>`，`type="text"`，`autocomplete="username"`。
- 密码：明确的 `<label>`，`type="password"`，`autocomplete="current-password"`。
- 密码显隐按钮：只切换密码 input 的显示类型，不提交表单；具有明确的 `aria-label` 和可键盘触达状态。
- 登录按钮：表单的唯一提交入口，使用 `type="submit"`。
- 错误提示：放在字段或按钮附近，用 `aria-live` 或 `aria-describedby` 让屏幕阅读器能感知；不回显密码，不区分“用户名错误”和“密码错误”。

表单支持 Enter 提交。空用户名、空密码、错误用户名、错误密码都不导航到业务页面，并显示非敏感的错误提示。由于演示 `login` 是同步操作，只保留提交处理期间的必要防重复提交：按钮在当前同步调用期间临时禁用，不改变按钮文案，不增加 spinner 或其他可见加载状态，也不加入网络模拟延迟。登录失败后恢复可编辑状态，成功后使用 Router `replace` 离开登录页。

卡片或品牌栏附近应有明显但不喧宾夺主的说明：`DEMO_ONLY：本地演示认证，不提供生产安全保证`。不显示记住我、忘记密码、注册、验证码或其他未批准入口。

## 4. 独立的演示认证模块

### 4.1 模块职责与 API

新增 `src/auth/demoAuth.ts`，模块只负责演示凭据比较和会话标记，不负责页面渲染、路由跳转、Pinia 状态或业务数据。建议提供可注入 Storage 的工厂和默认单例：

```ts
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface DemoAuth {
  login(username: string, password: string): boolean
  isAuthenticated(): boolean
  logout(): void
}

export function createDemoAuth(storage?: StorageLike | null): DemoAuth
export const demoAuth: DemoAuth
```

`createDemoAuth` 是测试边界：生产浏览器默认懒加载当前浏览器的 `sessionStorage`，单元测试传入内存 Storage；不在测试中直接写真实浏览器会话。默认 Storage 获取失败时使用不可用边界，所有读取和写入都按未认证处理。

### 4.2 行为契约

`login(username, password)`：

1. 对用户名和密码进行精确比较，唯一成功组合为 `admin` 与 `123321`。
2. 空输入直接失败；密码不做 trim 或其他变换，避免把输入展示语义和认证语义混在一起。
3. 凭据匹配后写入 `mosquitoai:demo-auth:v1 = authenticated`；只有 `sessionStorage.setItem` 成功后，才清除当前认证实例的内存 `revoked` 状态。
4. `setItem` 抛出异常时返回 `false`，不把登录视为成功，不导航到业务页。
5. 不打印用户名或密码，不把输入写入任何 Web Storage、Pinia、URL 或日志。

`isAuthenticated()`：

- 若当前认证实例已被 `logout()` 撤销，先返回 `false`；否则只接受 key 存在且 value 精确等于 `authenticated` 的情况。撤销状态只存在于当前运行时内存，不会写入 Storage。
- 读取异常、Storage 不可用、值为空、值不匹配或版本不匹配全部返回 `false`。
- 不从其他 key、Cookie、URL、Pinia 或后端推断登录状态。

`logout()`：

- 正常路径调用 `removeItem('mosquitoai:demo-auth:v1')`，清除本标签页会话。
- 不向 Storage 写入用户名、密码或另一个长期状态；退出后的唯一持久化结果应是 key 不存在。
- `removeItem` 异常不向 UI 冒泡；当前认证实例立即按未登录处理，调用方仍然执行进入 `/login` 的 replace。Storage 拒绝写入时不能声称已完成持久化清除，但必须保持 fail closed。

### 4.3 生命周期与安全边界

```text
首次进入 /login
  → 没有版本化标记
  → 表单值只存在于 LoginView 内存

正确登录
  → 精确比较 admin / 123321
  → sessionStorage 写入成功后清除内存 revoked 状态
  → replace 到安全目标或 /

刷新同一标签页
  → sessionStorage 标记仍在
  → 允许业务路由

关闭标签页 / 清除会话 / 退出
  → 标记失效或被移除
  → 再次访问业务路由回到 /login
```

该模块不能被描述为密码哈希、Token Session 或生产账号系统。它只提供一个本地演示访问门槛；任何拿到前端源码的人都可以知道演示凭据，浏览器端标记也不能抵抗篡改。

## 5. 路由守卫

### 5.1 独立安装入口

新增 `src/router/demoAuthGuard.ts`，提供：

```ts
function installDemoAuthGuard(
  router: Router,
  auth: DemoAuth = demoAuth,
): void
```

守卫只依赖 Router 和 `DemoAuth` 接口，不读取 `spatialContext`，不导入业务 View，不加载 MapGIS，不拥有全局搜索逻辑。这样可以在内存 Router 和内存 Storage 中独立测试。

### 5.2 访问规则

| 导航情况 | 守卫结果 |
| --- | --- |
| 未登录访问 `/login` | 放行；若已经在 `/login`，重复导航是成功 no-op |
| 已登录访问 `/login` | `replace` 到 `/`，忽略可能携带的 login redirect，避免自循环 |
| 未登录访问 `/`、`/risk`、其他业务路由 | `replace` 到 `/login?redirect=<原始 fullPath>` |
| 未登录访问 DEV probe | 同样拦截到 `/login`；probe 不因 DEV 身份而公开 |
| 已登录访问业务路由或 DEV probe | 放行，随后才允许业务 View 和空间 hydration 继续 |
| Storage 读取异常 | 视为未登录，不能放行业务路由 |
| 目标已经是当前目标 | 返回成功 no-op，不重复创建导航循环 |

`redirect` 保存原始 `to.fullPath`，包括合法的 query 和 hash，以便用户登录后回到深链的完整位置。它不是开放跳转参数，只用于站内恢复。

### 5.3 redirect 安全校验

登录页读取 `route.query.redirect` 时，使用独立的纯函数规范化。只有同时满足以下条件才接受原目标：

1. query 值是单个字符串，不接受数组、空值或其他类型。
2. 以 `/` 开头。
3. 不以 `//` 开头，拒绝 `//example.com` 这类协议相对 URL。
4. 不包含反斜杠，不允许通过浏览器 URL 解析差异绕过站内判断。
5. 不匹配协议前缀 `^[A-Za-z][A-Za-z0-9+.-]*:`，拒绝 `http:`, `https:`, `javascript:` 等协议 URL。
6. 不是 `/login`，也不是以 `/login?` 或 `/login#` 开始的 login 自循环。

任何不合法值统一回退 `/`。校验应保留合法站内 `fullPath` 的 query/hash，不进行第二套路由拼接，也不把原值直接赋给 `window.location`。登录成功后使用 `router.replace(safeRedirect)`；没有合法 redirect 时使用 `/`。

概念伪代码：

```text
if to is the only public route /login:
  if auth.isAuthenticated(): return replace('/')
  return true

if auth.isAuthenticated():
  return true

return replace({
  path: '/login',
  query: { redirect: to.fullPath },
})
```

守卫不得把 `/login` 自己再次塞进 `redirect`，也不得在已登录访问 `/login` 时把 query 原样带回 `/login`。

### 5.4 main.ts 中的注册顺序

`src/main.ts` 必须先安装演示认证守卫，再安装现有 `installSpatialRouteSync`，两者都完成后才 `app.use(router)`：

```text
app.use(pinia)
installDemoAuthGuard(router)
installSpatialRouteSync(router, pinia)
app.use(router)
```

顺序是行为契约：

- 未登录访问业务 URL 时，认证守卫先返回 `/login`，空间守卫不为原业务 URL 执行 `spatialContext` hydration。
- 登录页不是空间路由，空间守卫不会加载或恢复业务空间状态。
- 登录成功后对安全目标执行 replace，认证守卫放行，空间守卫才为 `/risk`、`/scene` 等空间路由恢复 year、quarter、region、grid。
- 认证守卫不改动 `installSpatialRouteSync` 的 URL 规范化、`replace` 去重和业务语义。

浏览器后退同样经过 `beforeEach`。会话被清除后，即使历史记录仍然包含业务 URL，守卫也会再次拦截并替换到 `/login`，不能通过后退绕过登录。

## 6. 退出登录与现有 Header

### 6.1 用户菜单

修改 `src/components/layout/AppHeader.vue`，将当前静态的“管理员 + 头像”区域改为可点击用户菜单：

- 头像或用户摘要是菜单触发器，点击只打开菜单，不立即退出。
- 菜单至少包含一个明确的“退出登录”项；不把头像本身绑定为退出动作，避免误触。
- 触发器和菜单项都应可键盘触达，具有可读的 `aria-label`、菜单语义和焦点反馈。
- 移动端继续显示可触达的头像入口；即使隐藏“管理员”文字，也不能隐藏触发器或退出项。

### 6.2 退出动作

选择“退出登录”时：

1. 调用注入的 `demoAuth.logout()`，清除版本化 sessionStorage 标记。
2. 调用 `router.replace({ path: '/login' })`，不把退出登录添加为一条可回退的业务历史。
3. LoginView 重新挂载后字段为空、密码默认隐藏、错误提示被清理，不预填用户名或密码。
4. 用户按后退访问历史业务 URL 时，守卫继续拦截到 `/login`。

AppHeader 仍保留现有全局搜索、通知和移动端布局；只替换用户区域的交互边界。全局搜索的目录、导航回调、空间 query 构造和通知入口不因登录功能而复制或重写。

## 7. 组件与文件边界

以下路径均相对于 `mosquito-ai-frontend/`。

### 7.1 预计新增

| 文件 | 单一职责 |
| --- | --- |
| `src/auth/demoAuth.ts` | `DEMO_ONLY` 凭据比较、版本化 sessionStorage 标记、Storage 注入边界 |
| `src/auth/demoAuth.test.ts` | 认证模块的凭据、标记、异常和内存 Storage 单元测试 |
| `src/router/demoAuthGuard.ts` | 唯一公开路由规则、站内 redirect 校验和守卫安装入口 |
| `src/router/demoAuthGuard.test.ts` | 业务路由、DEV probe、深链、恶意 redirect、登录页和后退场景测试 |
| `src/views/LoginView.vue` | 登录页面视觉、表单交互、错误状态、防重复提交和登录成功后的 replace |
| `src/views/LoginView.test.ts` | 表单可访问性、提交、错误、密码显隐、加载和登录页内容测试 |

### 7.2 预计修改

| 文件 | 修改边界 |
| --- | --- |
| `src/router/index.ts` | 增加正式 `/login` 路由和 layout/public meta；保留现有业务、catch-all 和 DEV 路由结构 |
| `src/main.ts` | 引入并先安装 `installDemoAuthGuard`，再安装 `installSpatialRouteSync` |
| `src/App.vue` | 按 route meta 在 `LoginView` 根级 RouterView 与现有 `AppLayout` 间切换 |
| `src/App.test.ts` 或对应壳层测试 | 验证登录壳层不挂载 Header/Sidebar，业务路由恢复 AppLayout |
| `src/components/layout/AppHeader.vue` | 将用户区域改为显式菜单并接入退出 replace；保留搜索、通知和移动布局 |
| `src/components/layout/AppHeader.test.ts` | 验证菜单触发、显式退出、replace、移动头像入口和现有 Header 回归 |

### 7.3 明确不修改

- Python 后端、数据库和任何后端密码校验。
- Root `.env`、前端 `.env`、Vite 配置、TypeScript 配置、依赖和 lockfile。
- DeepSeek、AI 决策调用、MapGIS 服务、Risk、Scene、Dashboard POI 和数据适配器。
- `spatialContext` 的业务语义、URL 字段含义、空间 hydration 与规范化规则。
- 全局搜索目录、导航目录、POI 搜索和通知逻辑。
- 现有 `AppLayout.vue` 的业务布局实现；壳层选择集中在 `App.vue`。
- 任何生产用户、角色、权限或账号数据库。

## 8. 测试设计与验收矩阵

### 8.1 demoAuth 单元测试

| 场景 | 断言 |
| --- | --- |
| 正确账号密码 | `login('admin', '123321')` 返回 `true`，随后 `isAuthenticated()` 为 `true` |
| 错误用户名 | 返回 `false`，不写入登录标记 |
| 错误密码 | 返回 `false`，不写入登录标记 |
| 空用户名、空密码或两者为空 | 返回 `false`，不写入登录标记 |
| 成功登录后的 Storage | 只有 `mosquitoai:demo-auth:v1` 的 `authenticated` 标记；不包含 `admin`、`123321` 或表单字段名和值 |
| 旧版本/错误标记 | `isAuthenticated()` 返回 `false` |
| `getItem` 抛异常 | `isAuthenticated()` 返回 `false`，异常不穿透 |
| `setItem` 抛异常 | `login()` 返回 `false`，不得导航或声称成功 |
| `removeItem` 抛异常 | `logout()` 不向 UI 抛错，并按未登录处理 |
| 内存 Storage | 测试只污染传入的内存对象，不读取或写入真实浏览器 session |
| 退出 | 标记被移除；后续 `isAuthenticated()` 为 `false` |
| 登录→退出→再次登录 | 第一次正确登录写入标记；退出清除标记并撤销内存状态；再次使用 `admin` / `123321` 登录成功，重新写入标记并清除 `revoked`，`isAuthenticated()` 恢复为 `true` |

### 8.2 demoAuthGuard 单元/路由测试

使用内存 Storage 和 memory history，覆盖：

- 未登录访问 `/`、`/risk`、带空间 query 的深链、`/dev/mapgis-runtime` 以及其他 DEV probe 时都进入 `/login`。
- 原始目标使用 `to.fullPath` 保存，登录后恢复安全的 path、query 和 hash；没有安全目标时进入 `/`。
- `//example.com`、`https://example.com`、`javascript:...`、带协议前缀的值、`/login`、`/login?redirect=...` 和 `/login#...` 都回退 `/`。
- 已登录访问 `/login` 统一 `replace` 到 `/`；不会把登录页自身再次作为 redirect。
- 未登录停留在 `/login` 的重复导航返回成功 no-op，不产生守卫循环。
- 已登录业务路由的重复导航不被认证守卫改写。
- 页面刷新沿用同一内存 Storage 时保持登录；清除标记或创建无标记 Storage 后重新拦截。
- 关闭当前浏览器标签页后重新打开时，sessionStorage 会话不再可用；不把跨标签页共享视为认证能力。
- 退出后使用 `router.back()` 或直接访问历史业务 URL，仍然经过守卫并回到 `/login`。
- 注册顺序测试保证认证守卫先于 `installSpatialRouteSync`；未登录原始业务导航不触发空间 store hydration。

### 8.3 LoginView、App 壳层与 Header 测试

- `/login` 渲染 LoginView，但不渲染 AppHeader、AppSidebar 或 AppLayout。
- 登录页存在明确用户名/密码 label，用户名为 text input，密码初始为 password input，并设置正确 autocomplete。
- Enter 会提交表单；错误账号或密码显示错误提示，且不泄露具体凭据判断。
- 密码显隐按钮只改变 input 类型，不触发提交；按钮有可访问名称。
- 提交期间按钮临时禁用以防重复提交，不要求可见 loading；失败后恢复可交互。
- 页面不出现“记住我”和“忘记密码”。
- 登录成功后按安全 redirect 或 `/` 使用 replace，业务 AppLayout、Header、Sidebar 正常恢复。
- Header 用户头像/摘要第一次点击只打开菜单；点击“退出登录”才调用 logout 和 Router replace。
- 退出后登录页不保留上一个用户的用户名、密码、错误或成功状态。
- 移动宽度下头像菜单仍可触达；全局搜索和通知入口没有因菜单改造而消失。

### 8.4 回归与人工视觉验收

自动化回归需要继续覆盖现有全局搜索和空间路由行为：

- GlobalSearch 目录、搜索结果选择、POI 搜索边界和 Header action 顺序不变。
- `/`、`/risk`、`/hotspot`、`/microhabitat`、`/ai`、`/scene`、`/scene-webclient`、`/report` 的空间 query hydration、replace 去重和浏览器返回语义不变。
- 登录拦截发生在空间状态 hydration 之前；登录后空间上下文仍能从深链恢复。

Chrome 人工验收至少包含以下画面与操作：

1. 桌面双列登录页：顶部品牌栏、左侧欢迎文案/淡化城市风险网格或蚊媒安全插画、右侧白色圆角卡片、绿色主题、轻阴影和充足留白。
2. 移动单列登录页：卡片可读可操作，大型左侧插画弱化或隐藏，页面无横向滚动；业务页移动菜单仍可用。
3. 输入错误：空输入、错误用户名、错误密码的提示位置、颜色、可读性和焦点反馈。
4. 密码显隐：显示/隐藏图标在鼠标和键盘下均可用，不清空输入，不改变提交语义。
5. 键盘提交：焦点在用户名或密码时按 Enter 能提交，焦点顺序和 label 关系清晰。
6. 登录成功和深链恢复：从 `/risk` 或 DEV probe 直达时先进入登录页，登录后回到安全原目标，空间 query 正常恢复。
7. 退出后的登录页：从用户菜单选择“退出登录”后使用 replace 进入 `/login`，字段干净；浏览器后退不能重新进入业务页。
8. 会话生命周期：同一标签页刷新保持登录，关闭标签页后重新打开再访问业务 URL 会重新进入 `/login`。

## 9. 验收边界与明确不提供的能力

本方案只适合本地演示、离线原型和受控展示环境。`DEMO_ONLY` 的含义必须在代码命名、登录页文案、设计文档和交接说明中保持一致。本方案不提供：

- 生产安全保证或抗篡改能力。
- 多用户、用户注册、账号管理、找回密码、验证码或 MFA。
- Token、JWT、Cookie Session、刷新 Token 或服务端会话。
- 角色权限、细粒度授权、审计日志或组织隔离。
- 后端密码校验、密码哈希、账号数据库或密码策略。
- `localStorage` 持久登录、“记住我”或跨标签页登录同步。
- DeepSeek、MapGIS、Risk、Scene、Dashboard POI 或其他业务功能的认证改造。

验收成功的最小闭环是：未登录只能看到 `/login`；正确的 `admin` / `123321` 组合在当前标签页建立一个版本化 sessionStorage 标记；刷新后业务壳层可用；关闭/清除会话或显式退出后业务 URL 再次被拦截；登录页不展示业务 Header/Sidebar；登录后现有搜索、通知、移动布局和空间路由回归正常。

## 10. 本轮文档交付边界

本文件是设计说明，不是实施计划。它只定义已批准方案的架构、行为契约、文件边界、测试矩阵和视觉验收标准；源码实现、测试执行和任何 Git 集成动作都留待用户审阅后另行授权。
