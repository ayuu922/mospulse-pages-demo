/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MAPGIS_BASE_URL?: string
  /** @deprecated 使用 VITE_MAPGIS_BASEMAP_IMG_WMTS_URL；保留用于兼容 M8.3B-1 本地配置。 */
  readonly VITE_MAPGIS_BASEMAP_WMTS_URL?: string
  readonly VITE_MAPGIS_BASEMAP_VEC_WMTS_URL?: string
  readonly VITE_MAPGIS_BASEMAP_CVA_WMTS_URL?: string
  readonly VITE_MAPGIS_BASEMAP_IMG_WMTS_URL?: string
  readonly VITE_MAPGIS_BASEMAP_CIA_WMTS_URL?: string
  readonly VITE_MAPGIS_BASEMAP_TOKEN?: string
  readonly VITE_MAPGIS_GEOCODING_CRS?: string
}

declare const MAPGIS_BASE_URL: string

interface ImportMeta {
  readonly env: ImportMetaEnv
}
