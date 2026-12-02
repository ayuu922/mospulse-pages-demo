export type MapGisWebClientBasemapId = 'standard' | 'imagery'

export interface MapGisWebClientEnv {
  VITE_MAPGIS_BASE_URL?: string
  VITE_MAPGIS_BASEMAP_WMTS_URL?: string
  VITE_MAPGIS_BASEMAP_VEC_WMTS_URL?: string
  VITE_MAPGIS_BASEMAP_CVA_WMTS_URL?: string
  VITE_MAPGIS_BASEMAP_IMG_WMTS_URL?: string
  VITE_MAPGIS_BASEMAP_CIA_WMTS_URL?: string
  VITE_MAPGIS_BASEMAP_TOKEN?: string
}

export interface MapGisWebClientBasemapLayerConfig {
  id: string
  url: string
}

export interface MapGisWebClientBasemapConfig {
  id: MapGisWebClientBasemapId
  label: string
  layers: MapGisWebClientBasemapLayerConfig[]
}

export interface MapGisWebClientConfig {
  baseUrl: string
  defaultBasemapId: MapGisWebClientBasemapId
  tokenKey: 'tk'
  tokenValue: string | null
  spatialReferenceWkid: 4326
  configured: boolean
  basemaps: Record<MapGisWebClientBasemapId, MapGisWebClientBasemapConfig>
}

// 本项目使用 history router；站点根路径可避免在 /dev、/risk 等路由下误解析为子目录。
const DEFAULT_MAPGIS_BASE_URL = '/'
const DEFAULT_WMTS_URLS = {
  vec: 'https://t6.tianditu.gov.cn/vec_c/wmts',
  cva: 'https://t6.tianditu.gov.cn/cva_c/wmts',
  img: 'https://t6.tianditu.gov.cn/img_c/wmts',
  cia: 'https://t6.tianditu.gov.cn/cia_c/wmts',
} as const

function normalizeBaseUrl(value: string | undefined): string {
  const normalized = value?.trim() || DEFAULT_MAPGIS_BASE_URL
  return normalized.endsWith('/') ? normalized : `${normalized}/`
}

function resolveUrl(value: string | undefined, fallback: string): string {
  return value?.trim() || fallback
}

export function resolveMapGisWebClientConfig(env: MapGisWebClientEnv): MapGisWebClientConfig {
  const tokenValue = env.VITE_MAPGIS_BASEMAP_TOKEN?.trim() || null

  return {
    baseUrl: normalizeBaseUrl(env.VITE_MAPGIS_BASE_URL),
    defaultBasemapId: 'standard',
    tokenKey: 'tk',
    tokenValue,
    spatialReferenceWkid: 4326,
    configured: tokenValue !== null,
    basemaps: {
      standard: {
        id: 'standard',
        label: '标准地图',
        layers: [
          { id: 'tianditu-vec-c', url: resolveUrl(env.VITE_MAPGIS_BASEMAP_VEC_WMTS_URL, DEFAULT_WMTS_URLS.vec) },
          { id: 'tianditu-cva-c', url: resolveUrl(env.VITE_MAPGIS_BASEMAP_CVA_WMTS_URL, DEFAULT_WMTS_URLS.cva) },
        ],
      },
      imagery: {
        id: 'imagery',
        label: '影像地图',
        layers: [
          {
            id: 'tianditu-img-c',
            // 兼容 B-1 已公开的单影像地址变量，避免现有本地配置突然失效。
            url: resolveUrl(env.VITE_MAPGIS_BASEMAP_IMG_WMTS_URL ?? env.VITE_MAPGIS_BASEMAP_WMTS_URL, DEFAULT_WMTS_URLS.img),
          },
          { id: 'tianditu-cia-c', url: resolveUrl(env.VITE_MAPGIS_BASEMAP_CIA_WMTS_URL, DEFAULT_WMTS_URLS.cia) },
        ],
      },
    },
  }
}
