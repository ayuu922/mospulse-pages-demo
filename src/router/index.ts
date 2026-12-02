import { createRouter, createWebHashHistory, createWebHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

const isPagesDemo = import.meta.env.MODE === 'pages-demo'
const loadRiskWebClientSceneView = () => import('@/views/RiskWebClientSceneView.vue')

const fullAppRoutes: RouteRecordRaw[] = [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/data',
      name: 'data',
      component: () => import('@/views/DataManagementView.vue'),
    },
    {
      path: '/risk',
      name: 'risk',
      component: () => import('@/views/RiskForecastView.vue'),
    },
    {
      path: '/hotspot',
      name: 'hotspot',
      component: () => import('@/views/HotspotAnalysisView.vue'),
    },
    {
      path: '/microhabitat',
      name: 'microhabitat',
      component: () => import('@/views/MicrohabitatView.vue'),
    },
    {
      path: '/ai',
      name: 'ai',
      component: () => import('@/views/AiDecisionView.vue'),
    },
    {
      path: '/scene',
      name: 'scene',
      component: loadRiskWebClientSceneView,
    },
    {
      path: '/scene-webclient',
      name: 'scene-webclient',
      component: loadRiskWebClientSceneView,
    },
    {
      path: '/report',
      name: 'report',
      component: () => import('@/views/DecisionBriefView.vue'),
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('@/views/AboutView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
]

export const baseAppRoutes: RouteRecordRaw[] = isPagesDemo
  ? [
      { path: '/', name: 'home', component: HomeView },
      { path: '/:pathMatch(.*)*', redirect: '/' },
    ]
  : fullAppRoutes

const routes: RouteRecordRaw[] = isPagesDemo
  ? baseAppRoutes
  : [
      {
        path: '/login',
        name: 'login',
        component: () => import('@/views/LoginView.vue'),
        meta: {
          layout: 'auth',
          public: true,
        },
      },
      ...baseAppRoutes,
    ]

// DEV Probe 的动态导入必须直接位于编译期常量分支中，确保 production 构建彻底移除路由及 MapGIS Runtime chunk。
if (import.meta.env.DEV) {
  routes.splice(
    routes.length - 1,
    0,
    {
      path: '/dev/mapgis-runtime',
      name: 'dev-mapgis-runtime',
      component: () => import('@/views/dev/MapGisRuntimeProbeView.vue'),
    },
    {
      path: '/dev/mapgis-webclient-api',
      name: 'dev-mapgis-webclient-api',
      component: () => import('@/views/dev/MapGisWebClientApiProbeView.vue'),
    },
    {
      path: '/dev/mapgis-official-basemap',
      name: 'dev-mapgis-official-basemap',
      component: () => import('@/views/dev/MapGisOfficialBasemapProbeView.vue'),
    },
  )
}

const router = createRouter({
  history: isPagesDemo
    ? createWebHashHistory(import.meta.env.BASE_URL)
    : createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0 }),
  routes,
})

export default router
