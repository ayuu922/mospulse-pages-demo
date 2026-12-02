import 'element-plus/dist/index.css'
import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

import App from './App.vue'
import router from '@/router'
import { installAuthGuard, startSessionRevalidation } from '@/router/authGuard'
import { installSpatialRouteSync } from './router/spatialRouteContext'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
installAuthGuard(router)
// 路由守卫必须在 router 安装前注册，避免深链页面先按默认 2025 时间片发起请求。
installSpatialRouteSync(router, pinia)
app.use(router)
app.use(ElementPlus, {
  locale: zhCn,
})

app.mount('#app')
startSessionRevalidation(router)
