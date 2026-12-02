import { describe, expect, it } from 'vitest'
import { resolveMapGisWebClientConfig } from './mapGisWebClient'

describe('MapGIS WebClient bootstrap config', () => {
  it('从环境变量读取标准与影像两组WMTS底图配置', () => {
    const config = resolveMapGisWebClientConfig({
      VITE_MAPGIS_BASE_URL: ' /mapgis-assets ',
      VITE_MAPGIS_BASEMAP_VEC_WMTS_URL: ' https://example.test/vec_c/wmts ',
      VITE_MAPGIS_BASEMAP_CVA_WMTS_URL: ' https://example.test/cva_c/wmts ',
      VITE_MAPGIS_BASEMAP_IMG_WMTS_URL: ' https://example.test/img_c/wmts ',
      VITE_MAPGIS_BASEMAP_CIA_WMTS_URL: ' https://example.test/cia_c/wmts ',
      VITE_MAPGIS_BASEMAP_TOKEN: ' fixture-value ',
    })

    expect(config).toEqual({
      baseUrl: '/mapgis-assets/',
      defaultBasemapId: 'standard',
      tokenKey: 'tk',
      tokenValue: 'fixture-value',
      spatialReferenceWkid: 4326,
      configured: true,
      basemaps: {
        standard: {
          id: 'standard',
          label: '标准地图',
          layers: [
            { id: 'tianditu-vec-c', url: 'https://example.test/vec_c/wmts' },
            { id: 'tianditu-cva-c', url: 'https://example.test/cva_c/wmts' },
          ],
        },
        imagery: {
          id: 'imagery',
          label: '影像地图',
          layers: [
            { id: 'tianditu-img-c', url: 'https://example.test/img_c/wmts' },
            { id: 'tianditu-cia-c', url: 'https://example.test/cia_c/wmts' },
          ],
        },
      },
    })
  })

  it('使用天地图经纬度WMTS默认地址并兼容旧影像地址变量', () => {
    const config = resolveMapGisWebClientConfig({
      VITE_MAPGIS_BASEMAP_WMTS_URL: 'https://legacy.test/img_c/wmts',
    })

    expect(config.basemaps.standard.layers.map((layer) => layer.url)).toEqual([
      'https://t6.tianditu.gov.cn/vec_c/wmts',
      'https://t6.tianditu.gov.cn/cva_c/wmts',
    ])
    expect(config.basemaps.imagery.layers.map((layer) => layer.url)).toEqual([
      'https://legacy.test/img_c/wmts',
      'https://t6.tianditu.gov.cn/cia_c/wmts',
    ])
    expect(config.tokenValue).toBeNull()
    expect(config.configured).toBe(false)
  })
})
