# DEMO_ONLY 本地演示登录 Implementation Plan

> 执行状态（2026-08-31）：源码与自动化验证已完成；按本次提交前约束未启动浏览器或自动截图，人工视觉 QA 仍由用户另行确认。

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不改变现有业务页面、空间状态和后端链路的前提下，为 `mosquito-ai-frontend` 增加一个明确标注为 `DEMO_ONLY` 的本地演示登录入口、访问守卫、登录壳层切换和显式退出菜单。

**Architecture:** `sessionStorage` 只保存版本化已登录标记；独立 `DemoAuth` 负责同步凭据比较和会话生命周期；独立 Router guard 只公开 `/login`，并在现有空间路由同步之前安装。`App.vue` 依据 `route.meta.layout === 'auth'` 在根级 `RouterView` 与现有 `AppLayout` 之间切换，现有路由不改造成嵌套路由。登录页按参考截图重建为顶部品牌栏、左侧欢迎区和右侧登录卡片，退出动作由 AppHeader 的用户菜单显式触发。

**Tech Stack:** Vue 3 `<script setup>`、TypeScript、Vue Router 4、Vitest、jsdom、`@vue/test-utils`、现有 Element Plus 和 `base.css` 设计变量；不新增依赖。

**Spec:** `docs/superpowers/specs/2026-08-27-demo-login-design.md`

## Global Constraints

- 仅修改 `mosquito-ai-frontend/` 内本计划列出的源码和测试文件；不修改 Root 仓库、Python 后端、DeepSeek、MapGIS、Risk、Scene、Dashboard POI、业务 Store、空间业务语义、全局搜索目录、Vite 配置、依赖或 lockfile。
- 认证固定为 `DEMO_ONLY` 本地演示：唯一账号 `admin`、密码 `123321`；只写入 `mosquitoai:demo-auth:v1 = authenticated`，不写入用户名、密码、表单字段、Token 或用户资料。
- 使用 `sessionStorage`，同一标签页刷新保持会话；关闭标签页、清除会话或退出后必须重新拦截。禁止 `localStorage`、Cookie、JWT、后端认证、DeepSeek 和认证 Pinia Store；现有业务 Pinia 保持不变。
- 只有 `/login` 设置 `meta: { layout: 'auth', public: true }`；其他路由不批量添加 `layout: 'app'`，缺省 layout 一律由 `App.vue` 解释为现有 `AppLayout`。不重构为嵌套路由。
- `installDemoAuthGuard(router)` 必须在 `installSpatialRouteSync(router, pinia)` 之前注册；未登录原始业务导航不得先触发空间状态 hydration。
- 同步登录不设计可见 loading 文案、spinner 或人工延迟；只允许在当前同步提交期间临时禁用提交按钮，防止重入，失败后立即恢复。
- 登录插画只使用可维护的 CSS/SVG 或现有正式项目资产；不把用户参考截图作为运行时背景或临时提交资产。桌面为双列，移动为单列并弱化或隐藏大型插画；不实现“记住我”和“忘记密码”。
- 后续执行不以干净 worktree 为前置条件，不要求每个任务单独提交；保留无关既有改动，不执行 reset、clean、stash 或 Root 操作。本轮只生成本计划，不实施、不暂存、不提交。

## File Map

新增：

- `src/auth/demoAuth.ts`：`DEMO_ONLY` 凭据比较、版本化 `sessionStorage` 标记和可注入 Storage 边界。
- `src/auth/demoAuth.test.ts`：认证模块的凭据、标记、异常、撤销恢复和内存 Storage 测试。
- `src/router/demoAuthGuard.ts`：公开路由判定、站内 redirect 规范化和 guard 安装入口。
- `src/router/demoAuthGuard.test.ts`：业务路由、DEV probe、深链、redirect 安全和 guard 顺序测试。
- `src/views/LoginView.vue`：登录页视觉、表单交互、错误状态和成功后的 replace。
- `src/views/LoginView.test.ts`：表单语义、键盘提交、密码显隐、防重复提交和导航测试。

修改：

- `src/router/index.ts`：增加 `/login` 路由；保留现有业务、DEV probe 和 catch-all 结构。
- `src/main.ts`：先注册 demo auth guard，再注册空间路由同步。
- `src/App.vue`：按 route meta 选择认证壳层或现有 AppLayout。
- `src/App.test.ts`：若文件不存在则创建；验证两种壳层边界。
- `src/components/layout/AppHeader.vue`：将管理员摘要改为显式用户菜单和退出 replace。
- `src/components/layout/AppHeader.test.ts`：补充菜单、退出、移动入口和既有搜索/通知回归。

---

### Task 1: 以 TDD 实现独立 `demoAuth`

**Files:**

- Create: `src/auth/demoAuth.test.ts`
- Create: `src/auth/demoAuth.ts`

**Interfaces:**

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

- [ ] **Step 1: 先写失败测试。** 使用 Map-backed 内存 Storage 工厂传给 `createDemoAuth`，覆盖正确组合、错误用户名、错误密码、空输入、旧版本/错误标记，以及成功后 Storage 只有 `mosquitoai:demo-auth:v1` 和 `authenticated`。
- [ ] **Step 2: 补齐异常和生命周期契约测试。** 让 `getItem`、`setItem`、`removeItem` 分别抛错，断言读取失败为未登录、写入失败返回 `false` 且不声称成功、退出不向 UI 抛错且 fail closed；断言 Storage 中没有 `admin`、`123321`、表单字段和值。加入“login → logout → 再次 login”：第一次成功，退出后标记移除且当前实例 `isAuthenticated()` 为 `false`，再次以 `admin` / `123321` 登录成功后重新写标记、清除内存 `revoked`，`isAuthenticated()` 恢复为 `true`。
- [ ] **Step 3: 运行定向测试并确认 RED。**

  ```powershell
  npm run test:unit -- --run src/auth/demoAuth.test.ts
  ```

- [ ] **Step 4: 实现最小模块。** 默认 Storage 懒加载当前浏览器 `sessionStorage`，获取失败使用不可用边界；精确比较 `admin` / `123321`，不 trim 密码。`login` 只有在 `setItem` 成功返回后才执行 `revoked = false`；`setItem` 失败返回 `false`。`logout` 先将当前实例标为 revoked，再尝试 `removeItem` 并吞掉 Storage 异常；`isAuthenticated` 先检查 revoked，再精确读取标记，所有读取异常返回 `false`。模块不得打印凭据或写入其他存储。
- [ ] **Step 5: 重跑定向测试并确认 GREEN。** 测试只能使用注入的内存 Storage，不得依赖真实浏览器会话。

### Task 2: 以 TDD 实现 guard、`/login` 路由和注册顺序

**Files:**

- Create: `src/router/demoAuthGuard.test.ts`
- Create: `src/router/demoAuthGuard.ts`
- Modify: `src/router/index.ts`
- Modify: `src/main.ts`

**Interfaces:**

```ts
export function getSafeDemoRedirect(raw: unknown): string

export function installDemoAuthGuard(
  router: Router,
  auth: DemoAuth = demoAuth,
): void
```

- [ ] **Step 1: 先写失败的 redirect 纯函数测试。** 合法站内 `/risk?year=2025#map` 原样保留；数组、空值、不以单个 `/` 开头、`//example.com`、`https://example.com`、`javascript:...`、任意协议前缀、反斜杠以及 `/login`、`/login?redirect=...`、`/login#...` 均返回 `/`。
- [ ] **Step 2: 先写失败的 guard/路由测试。** 使用 memory history 和注入的内存 `DemoAuth`，覆盖未登录访问 `/`、`/risk`、带空间 query 的深链和全部 DEV probe 时以 `replace` 进入 `/login?redirect=<to.fullPath>`；登录后恢复安全 path/query/hash，否则进入 `/`；已登录访问 `/login` 时 `replace` 到 `/`；重复导航是成功 no-op；清除标记、退出后直接访问业务历史 URL或 `router.back()` 仍被拦截。断言新增 `/login` 唯一带 `layout: 'auth'`/`public` meta，既有路由不批量出现 `layout: 'app'`。
- [ ] **Step 3: 增加 guard 注册顺序测试。** 通过安装顺序记录或等价的 mock 边界断言 `main.ts` 调用顺序严格为 `app.use(pinia)`、`installDemoAuthGuard(router)`、`installSpatialRouteSync(router, pinia)`、`app.use(router)`；未登录业务导航不能触发空间 hydration。
- [ ] **Step 4: 运行定向测试并确认 RED。**

  ```powershell
  npm run test:unit -- --run src/router/demoAuthGuard.test.ts
  ```

- [ ] **Step 5: 实现 guard 和路由接线。** `getSafeDemoRedirect` 使用单字符串、首字符 `/`、排除 `//`、反斜杠、`^[A-Za-z][A-Za-z0-9+.-]*:` 和 `/login(?:$|[?#])` 的条件；guard 只把路径为 `/login` 且路由名为 `login` 的记录视为公开。已认证登录页返回 `{ path: '/', replace: true }`，未认证业务路由返回带原始 `to.fullPath` 的 `/login` replace。将正式 `/login` 放在现有 route 集合中，保留业务/DEV/catch-all 路由不变；在 `main.ts` 按约定顺序注册。
- [ ] **Step 6: 重跑定向 guard 测试并确认 GREEN。** 同时确认 guard 不导入空间 Store、业务 View、MapGIS 或搜索逻辑。

### Task 3: 以 TDD 实现响应式 `LoginView`

**Files:**

- Create: `src/views/LoginView.test.ts`
- Create: `src/views/LoginView.vue`

**Interfaces:**

- 组件读取 `useRoute().query.redirect`，调用共享的 `getSafeDemoRedirect`；调用 `demoAuth.login(username, password)`，成功后只使用 `router.replace(safeRedirect)` 或 `router.replace('/')`。
- 表单状态只存在组件内存：`username`、`password`、`passwordVisible`、泛化错误信息和同步提交期间的 `isSubmitting`。

- [ ] **Step 1: 先写失败组件测试。** 断言存在明确用户名/密码 label、`type="text"` + `autocomplete="username"`、初始 `type="password"` + `autocomplete="current-password"`、唯一 submit 按钮、错误区域 `aria-live`/关联描述、密码显隐按钮和 `DEMO_ONLY` 说明；断言页面不渲染“记住我”或“忘记密码”。
- [ ] **Step 2: 写交互失败测试。** 覆盖 Enter 提交、空输入/错误用户名/错误密码的非敏感错误、密码显隐只改变 input type 且不提交、成功恢复合法 redirect 或 `/` 的 `router.replace`。用可重入 mock 验证同步处理期间第二次提交被忽略、按钮临时 disabled，且不要求任何可见 loading 文案、spinner 或延迟。
- [ ] **Step 3: 运行定向测试并确认 RED。**

  ```powershell
  npm run test:unit -- --run src/views/LoginView.test.ts
  ```

- [ ] **Step 4: 实现表单与视觉结构。** 使用“顶部品牌栏 + 左欢迎区 + 右白色圆角卡片”的桌面布局，沿用现有绿色变量、浅色背景、轻阴影和留白；左侧放“欢迎登录 MosquitoAI”、平台说明和低对比度城市风险网格/蚊媒安全 CSS/SVG 插画，右侧放账号、密码、显隐、提交和错误提示。移动端改为单列并弱化/隐藏大型插画，保证无横向溢出。`onSubmit` 以 `isSubmitting` 防重入，调用同步 `login`，失败清错并恢复交互，成功按安全 redirect replace；不保存字段值。
- [ ] **Step 5: 重跑 LoginView 测试并确认 GREEN。** 不引入记住我、忘记密码、生产安全措辞或截图资产。

### Task 4: 以 TDD 接入 App 壳层切换

**Files:**

- Create or Modify: `src/App.test.ts`
- Modify: `src/App.vue`

**Interfaces:**

- `App.vue` 使用 `useRoute()`；仅当 `route.meta.layout === 'auth'` 时渲染根级 `RouterView`，否则渲染现有 `AppLayout`。
- 不修改 `src/layouts/AppLayout.vue`，不在 App 中复制 Header、Sidebar 或业务布局。

- [ ] **Step 1: 先写失败壳层测试。** 以 auth/app 两种 route meta 挂载 App，断言 `/login` 只出现 LoginView 的 RouterView，不出现 AppLayout、AppHeader 或 AppSidebar；缺省 meta 的业务路由出现现有 AppLayout，并能继续渲染业务 RouterView。
- [ ] **Step 2: 运行壳层测试并确认 RED。**

  ```powershell
  npm run test:unit -- --run src/App.test.ts
  ```

- [ ] **Step 3: 实现最小条件渲染。** 保留现有 AppLayout 原样，仅按 route meta 在根级 RouterView 与 AppLayout 间切换；不得为业务路由批量添加 `layout: 'app'`。
- [ ] **Step 4: 重跑壳层测试并确认 GREEN。** 确认从登录成功导航到业务目标后 AppLayout、Header、Sidebar 正常恢复。

### Task 5: 以 TDD 增加 AppHeader 用户菜单与退出

**Files:**

- Modify: `src/components/layout/AppHeader.vue`
- Modify: `src/components/layout/AppHeader.test.ts`

**Interfaces:**

```ts
function handleLogout(): void {
  demoAuth.logout()
  void router.replace({ path: '/login' })
}
```

- [ ] **Step 1: 先写失败 Header 测试。** 扩展现有 Router mock 以提供 `replace`，断言点击头像/“管理员”摘要只打开可键盘触达的用户菜单，不调用 logout；选择明确的“退出登录”项才调用 `demoAuth.logout()` 一次并调用 `router.replace({ path: '/login' })` 一次。保留现有 GlobalSearch、通知和 action 顺序测试。
- [ ] **Step 2: 补充移动和会话回归测试。** 断言移动宽度下头像触发器仍可见且可操作，退出后登录页由壳层干净重挂载，不保留上一个用户名、密码、错误或成功状态；断言 `router.replace` 而非 `push`，后退到历史业务 URL仍由 guard 拦截。
- [ ] **Step 3: 运行 Header 定向测试并确认 RED。**

  ```powershell
  npm run test:unit -- --run src/components/layout/AppHeader.test.ts
  ```

- [ ] **Step 4: 实现显式菜单。** 将静态用户区域替换为点击触发的菜单，提供明确的“退出登录”项、菜单语义、aria-label、焦点反馈和移动端可触达入口；退出时先调用 `demoAuth.logout()`，再以 Router replace 进入 `/login`。只改用户区域，不复制或重写搜索、通知、空间 query 或移动导航。
- [ ] **Step 5: 重跑 Header 测试并确认 GREEN。** 同时确认无未处理 Router Promise，既有搜索和通知行为不变。

### Task 6: 完成自动化验证与一次 Chrome 人工验收

**Files:**

- No additional production or test files.

**Interfaces:**

- 消费前五个任务的实现和既有 Frontend 测试；只产出验证结果，不改变业务边界。

- [ ] **Step 1: 运行定向认证矩阵。**

  ```powershell
  npm run test:unit -- --run src/auth/demoAuth.test.ts src/router/demoAuthGuard.test.ts src/views/LoginView.test.ts src/App.test.ts src/components/layout/AppHeader.test.ts
  ```

- [ ] **Step 2: 运行完整自动化门槛。**

  ```powershell
  npm run test:unit -- --run
  npm run type-check
  npm run build-only
  git diff --check
  ```

  `build-only` 不替换为会触发数据生成的其他脚本；失败时只诊断本次登录改动或环境，不通过修改依赖、配置、超时或无关 dirty 文件规避失败。
- [ ] **Step 3: 只安排一次 Chrome 人工 QA。** 在一次人工会话中检查桌面双列（顶部品牌栏、欢迎区、淡化风险网格/蚊媒安全插画、右侧白色卡片、绿色主题、轻阴影、留白）和移动单列（插画弱化/隐藏、无横向滚动）；操作错误输入、密码显隐、Enter 提交、同步提交防重复禁用、登录后的深链恢复、退出后的干净登录页和后退保护，并确认同标签刷新保持、清除/关闭会话后重新拦截、GlobalSearch/通知/业务移动布局仍在。
- [ ] **Step 4: 将 Chrome 结果作为人工记录，不设置 browse daemon 硬门禁。** 不在本计划中安排第二次浏览器验收，也不因未使用 browse daemon 判定失败。
- [ ] **Step 5: 做只读交付核对。** 确认新增/修改路径只来自 File Map，Root 和未相关 dirty 改动保持不变；未暂存、未提交、未 push。

## Completion Checklist

- [ ] `DEMO_ONLY`、`admin` / `123321`、版本化 `sessionStorage` 标记和 fail-closed Storage 语义在实现与测试中唯一且一致。
- [ ] 成功 `login` 仅在 `setItem` 成功后清除当前实例的 `revoked`；login → logout → 再次 login 契约通过。
- [ ] 只有 `/login` 有 `layout: 'auth'`；未登录守卫先于空间同步；安全 redirect、replace 和后退保护通过。
- [ ] 登录页不挂载 AppHeader/AppSidebar/AppLayout；业务路由仍复用 AppLayout；Header 退出必须经用户菜单。
- [ ] 定向测试、全量 Vitest、type-check、build-only 和 `git diff --check` 通过；只进行一次 Chrome 桌面/移动人工 QA，未设置 browse daemon 硬门禁。

## 本次提交前执行记录（2026-08-31）

- [x] `demoAuth`、路由守卫、`/login` 路由、App 壳层切换和 Header 退出入口已按本计划实现，并保留 `DEMO_ONLY` 本地演示边界。
- [x] 登录、认证、守卫、壳层和 Header 的新增测试已纳入全量 Vitest 验证。
- [x] 全量 Vitest 93 个文件 / 455 项、type-check、build-only、`git diff --check` 通过。
- [ ] 浏览器人工 QA 未执行；不虚构截图证据。
