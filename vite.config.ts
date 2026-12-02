import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import vueDevTools from 'vite-plugin-vue-devtools'
import { resolveMapGisWebClientConfig } from './src/config/mapGisWebClient'

const mapGisResourceSource = 'node_modules/@mapgis/webclient-common/dist/webclient-common-resource/**/*'
const mapGisCesiumResourceSource = 'node_modules/@mapgis/cesium/Build/Cesium/**/*'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const pagesDemo = mode === 'pages-demo'
  const mapGisConfig = resolveMapGisWebClientConfig(env)
  const requestedBase = env.VITE_BASE_PATH?.trim() || '/'
  const base = pagesDemo && !requestedBase.endsWith('/') ? requestedBase + '/' : requestedBase

  return {
    base: pagesDemo ? base : '/',
    publicDir: pagesDemo ? 'pages-demo-public' : 'public',
    define: {
      MAPGIS_BASE_URL: JSON.stringify(mapGisConfig.baseUrl),
    },
    plugins: [
      vue(),
      vueDevTools(),
      ...(!pagesDemo ? [viteStaticCopy({
        targets: [{
          src: mapGisResourceSource,
          dest: 'webclient-common-resource',
          rename: { stripBase: 5 },
        }, {
          src: mapGisCesiumResourceSource,
          dest: 'cesium',
          rename: { stripBase: 5 },
        }],
      })] : []),
    ],
    resolve: {
      alias: pagesDemo
        ? [
            {
              find: /^@\/router$/,
              replacement: fileURLToPath(new URL('./src/router/pagesDemoRouter.ts', import.meta.url)),
            },
            {
              find: /^@\/router\/authGuard$/,
              replacement: fileURLToPath(new URL('./src/router/pagesDemoAuthGuard.ts', import.meta.url)),
            },
            {
              find: /^@\/components\/dashboard\/DashboardMapPanel\.vue$/,
              replacement: fileURLToPath(new URL('./src/components/dashboard/PagesDashboardMapPanel.vue', import.meta.url)),
            },
            {
              find: '@',
              replacement: fileURLToPath(new URL('./src', import.meta.url)),
            },
          ]
        : {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
          },
    },
    server: {
      proxy: {
        '/api': {
          target: env.VITE_DECISION_ASSISTANT_PROXY_TARGET ?? 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
