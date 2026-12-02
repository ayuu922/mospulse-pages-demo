<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  Basemap,
  Color,
  Collection,
  Extent,
  GeoJSONLayer,
  GraphicsLayer,
  Map,
  Point,
  SimpleFillSymbol,
  SimpleLineSymbol,
  SimpleRenderer,
  SpatialReference,
  UniqueValueRenderer,
  ViewEventType,
  WebTileLayer,
} from '@mapgis/webclient-common'
import { MapView } from '@mapgis/webclient-mapboxgl-plugin'
import '@mapgis/mapbox-gl/dist/mapbox-gl.css'

type ApiCheckKey =
  | 'map'
  | 'mapView'
  | 'basemap'
  | 'webTileLayer'
  | 'geojsonLayer'
  | 'graphicsLayer'
  | 'renderer'
  | 'uniqueRenderer'
  | 'hitTest'
  | 'extentNavigation'

interface ApiCheck {
  key: ApiCheckKey
  label: string
  importPath: string
  ready: boolean
  detail: string
}

const viewId = 'mapgis-webclient-api-probe-view'
const testPolygonCenter: [number, number] = [113.275, 23.125]
const flyToCenter: [number, number] = [113.315, 23.135]
const testExtentBounds = { xmin: 113.268, ymin: 23.118, xmax: 113.282, ymax: 23.132 }
const testPolygon = {
  type: 'FeatureCollection',
  features: [
    { id: 'probe-risk-1', riskLevel: 1, bounds: [113.268, 23.118, 113.275, 23.125] },
    { id: 'probe-risk-2', riskLevel: 2, bounds: [113.275, 23.118, 113.282, 23.125] },
    { id: 'probe-risk-3', riskLevel: 3, bounds: [113.268, 23.125, 113.275, 23.132] },
    { id: 'probe-risk-4', riskLevel: 4, bounds: [113.275, 23.125, 113.282, 23.132] },
  ].map(({ id, riskLevel, bounds: [xmin, ymin, xmax, ymax] }) => ({
    type: 'Feature',
    id,
    properties: { gridId: id, riskLevel },
    geometry: {
      type: 'Polygon',
      coordinates: [[[xmin, ymin], [xmax, ymin], [xmax, ymax], [xmin, ymax], [xmin, ymin]]],
    },
  })),
}

const checks = reactive<ApiCheck[]>([
  { key: 'map', label: 'Map 对象', importPath: '@mapgis/webclient-common', ready: false, detail: '等待创建' },
  { key: 'mapView', label: 'MapView', importPath: '@mapgis/webclient-mapboxgl-plugin', ready: false, detail: '等待创建' },
  { key: 'basemap', label: 'Basemap', importPath: '@mapgis/webclient-common', ready: false, detail: '等待创建' },
  { key: 'webTileLayer', label: 'WebTileLayer', importPath: '@mapgis/webclient-common', ready: false, detail: '等待创建' },
  { key: 'geojsonLayer', label: 'GeoJSON risk grids', importPath: '@mapgis/webclient-common', ready: false, detail: '等待加载' },
  { key: 'graphicsLayer', label: 'GraphicsLayer', importPath: '@mapgis/webclient-common', ready: false, detail: '等待创建' },
  { key: 'renderer', label: 'SimpleRenderer', importPath: '@mapgis/webclient-common', ready: false, detail: '等待创建' },
  { key: 'uniqueRenderer', label: 'UniqueValueRenderer', importPath: '@mapgis/webclient-common', ready: false, detail: '等待创建' },
  { key: 'hitTest', label: 'MapView.hitTest', importPath: '@mapgis/webclient-mapboxgl-plugin', ready: false, detail: '点击测试网格验证' },
  { key: 'extentNavigation', label: 'Extent + goTo/flyTo', importPath: '@mapgis/webclient-common + @mapgis/webclient-mapboxgl-plugin', ready: false, detail: '等待执行' },
])
const error = ref<string | null>(null)
const viewStatus = ref('等待 MapGIS WebClient 初始化')
const polygonVisible = ref(true)

let mapView: MapView | null = null
let polygonLayer: GeoJSONLayer | null = null
let probeExtent: Extent | null = null
let layerStatusTimer: number | null = null

const completedCount = computed(() => checks.filter((check) => check.ready).length)

function markReady(key: ApiCheckKey, detail: string) {
  const check = checks.find((item) => item.key === key)
  if (!check) return
  check.ready = true
  check.detail = detail
}

function togglePolygon() {
  if (!polygonLayer) return
  polygonLayer.visible = !polygonLayer.visible
  polygonVisible.value = polygonLayer.visible
}

function flyToProbeTarget() {
  if (!mapView) return
  mapView.flyTo({ center: flyToCenter, zoom: 12 })
  viewStatus.value = 'MapView.flyTo 已执行'
}

async function runExtentNavigation() {
  if (!mapView || !probeExtent) return
  await mapView.goTo({ target: probeExtent }, { animate: false })
  mapView.flyTo({ extent: probeExtent })
  const detail = 'goTo(target: Extent)=true；flyTo(extent) 已执行'
  markReady('extentNavigation', detail)
  viewStatus.value = detail
}

function handleViewClick(event?: { x?: number; y?: number }) {
  if (!mapView || typeof event?.x !== 'number' || typeof event.y !== 'number') return
  const hits = mapView.hitTest({ x: event.x, y: event.y })
  const hit = hits[0]
  const graphic = hit?.graphic
  const attributes = graphic?.attributes ?? graphic?.properties ?? {}
  const gridId = attributes.gridId ?? graphic?.id ?? 'unknown'
  const riskLevel = attributes.riskLevel ?? 'unknown'
  const detail = `type=${hit?.type ?? 'none'}；gridId=${String(gridId)}；riskLevel=${String(riskLevel)}`
  markReady('hitTest', detail)
  viewStatus.value = `MapView.hitTest：${detail}`
}

function verifyGeoJsonLayer(attempt = 0) {
  const layerLoaded = polygonLayer?.loaded ?? false
  const loadStatus = polygonLayer?.loadStatus ?? 'unknown'
  const geometryType = polygonLayer?.geometryType ?? 'unknown'
  const layerExtent = polygonLayer?.extent as {
    xmin?: number
    ymin?: number
    xmax?: number
    ymax?: number
  } | null | undefined
  const extentDetail = layerExtent
    ? [layerExtent.xmin, layerExtent.ymin, layerExtent.xmax, layerExtent.ymax].join(', ')
    : 'null'
  const loadDetail = `GeoJSONLayer loaded=${layerLoaded} / ${loadStatus}；geometry=${geometryType}；extent=${extentDetail}`

  viewStatus.value = `MapGIS WebClient 视图已加载；${loadDetail}`
  if (layerLoaded) {
    markReady('geojsonLayer', `GeoJSON risk grids 已加载；${loadDetail}`)
    void runExtentNavigation()
    return
  }

  const geojsonCheck = checks.find((check) => check.key === 'geojsonLayer')
  if (geojsonCheck) geojsonCheck.detail = loadDetail
  if (polygonLayer?.loadError) {
    error.value = `GeoJSONLayer 加载失败：${String(polygonLayer.loadError)}`
    return
  }

  if (attempt < 20) {
    layerStatusTimer = window.setTimeout(() => verifyGeoJsonLayer(attempt + 1), 100)
  }
}

onMounted(() => {
  try {
    const baseLayer = new WebTileLayer({
      id: 'mapgis-webclient-api-probe-basemap',
      url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      spatialReference: new SpatialReference({ wkid: 3857 }),
      visible: true,
      opacity: 0.72,
    })
    const basemap = new Basemap({ baseLayers: new Collection([baseLayer]) })
    const map = new Map({ basemap })
    markReady('webTileLayer', 'Basemap + WebTileLayer 已创建；XYZ URL 与 WKID 3857 已传入')
    markReady('basemap', 'Basemap + WebTileLayer 已创建；baseLayers 使用 Collection')
    markReady('map', 'new Map({ basemap }) 成功')

    const renderer = new SimpleRenderer({
      symbol: new SimpleFillSymbol({
        color: new Color(26, 132, 116, 0.48),
        outline: new SimpleLineSymbol({ color: new Color(8, 82, 74, 1), width: 2 }),
      }),
    })
    markReady('renderer', 'SimpleRenderer + SimpleFillSymbol 成功')

    const riskColors: Record<number, Color> = {
      1: new Color(76, 175, 80, 0.58),
      2: new Color(255, 193, 7, 0.58),
      3: new Color(255, 128, 0, 0.62),
      4: new Color(211, 47, 47, 0.66),
    }
    const uniqueRenderer = new UniqueValueRenderer({
      field: 'riskLevel',
      defaultSymbol: renderer.symbol,
      uniqueValueInfos: [1, 2, 3, 4].map((value) => ({
        value,
        label: `风险 ${value} 级`,
        symbol: new SimpleFillSymbol({
          color: riskColors[value],
          outline: new SimpleLineSymbol({ color: new Color(255, 255, 255, 0.9), width: 1.5 }),
        }),
      })),
    })
    markReady('uniqueRenderer', 'field=riskLevel；riskLevel 1 / 2 / 3 / 4')

    polygonLayer = new GeoJSONLayer({
      id: 'mapgis-webclient-api-probe-polygon',
      url: testPolygon,
      renderer: uniqueRenderer,
      visible: true,
    })
    const graphicsLayer = new GraphicsLayer({
      id: 'mapgis-webclient-api-probe-graphics',
      graphics: [],
      visible: false,
    })
    map.add(polygonLayer)
    map.add(graphicsLayer)
    markReady('graphicsLayer', 'GraphicsLayer 已创建')

    probeExtent = new Extent({
      ...testExtentBounds,
      spatialReference: new SpatialReference({ wkid: 4326 }),
    })

    mapView = new MapView({
      viewId,
      map,
      center: new Point({ coordinates: testPolygonCenter }),
      zoom: 10,
    })
    markReady('mapView', 'new MapView({ viewId, map }) 成功')
    viewStatus.value = 'MapView 已创建，等待 loaded 事件'
    mapView.on(ViewEventType.loaded, () => {
      verifyGeoJsonLayer()
    })
    mapView.on(ViewEventType.immediateClick, handleViewClick)
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'MapGIS WebClient API 初始化失败'
    viewStatus.value = 'Probe 初始化失败'
  }
})

onBeforeUnmount(() => {
  if (layerStatusTimer !== null) window.clearTimeout(layerStatusTimer)
  layerStatusTimer = null
  mapView?.destroy()
  mapView = null
  polygonLayer = null
  probeExtent = null
})
</script>

<template>
  <section class="webclient-probe">
    <header class="webclient-probe__header">
      <div>
        <span>DEV ONLY · M8.3B-0</span>
        <h1>MapGIS WebClient API Probe</h1>
        <p>独立验证 v17.8.1 底图、点击、分类渲染与范围定位，不读取 processed 数据，也不复用现有业务 Runtime。</p>
      </div>
      <div class="webclient-probe__summary">
        <strong>{{ completedCount }}/{{ checks.length }} API checks</strong>
        <small>{{ viewStatus }}</small>
      </div>
    </header>

    <div class="webclient-probe__controls">
      <button type="button" data-probe-action="toggle-layer" :disabled="!polygonLayer" @click="togglePolygon">
        {{ polygonVisible ? '隐藏测试面' : '显示测试面' }}
      </button>
      <button type="button" data-probe-action="fly-to" :disabled="!mapView" @click="flyToProbeTarget">
        执行 MapView.flyTo
      </button>
      <button type="button" data-probe-action="extent-navigation" :disabled="!mapView" @click="runExtentNavigation">
        定位测试网格范围
      </button>
      <span>点击彩色网格验证 hitTest；测试面当前{{ polygonVisible ? '显示' : '隐藏' }}</span>
    </div>

    <div v-if="error" class="webclient-probe__error" role="alert">{{ error }}</div>

    <div class="webclient-probe__body">
      <div :id="viewId" class="webclient-probe__map" aria-label="MapGIS WebClient API 测试地图" />

      <aside class="webclient-probe__checks">
        <h2>实际 API</h2>
        <article v-for="check in checks" :key="check.key" :class="{ ready: check.ready }">
          <div>
            <strong>{{ check.label }}</strong>
            <span>{{ check.ready ? '可用' : '等待' }}</span>
          </div>
          <code>{{ check.importPath }}</code>
          <small>{{ check.detail }}</small>
        </article>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.webclient-probe { display: grid; min-width: 0; gap: 14px; }
.webclient-probe__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
.webclient-probe__header span { color: var(--color-primary); font-size: 10px; font-weight: 800; letter-spacing: .14em; }
.webclient-probe__header h1 { margin: 3px 0; color: var(--color-text-primary); font-size: 23px; }
.webclient-probe__header p { margin: 0; color: var(--color-text-secondary); font-size: 12px; }
.webclient-probe__summary { display: grid; flex: 0 0 auto; gap: 4px; min-width: 220px; padding: 11px 13px; border: 1px solid var(--color-border); border-radius: 9px; background: white; }
.webclient-probe__summary strong { color: var(--color-primary-dark); font-size: 12px; }
.webclient-probe__summary small { color: var(--color-text-secondary); font-size: 9px; }
.webclient-probe__controls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 10px; border: 1px solid var(--color-border); border-radius: 10px; background: white; }
.webclient-probe__controls button { min-height: 32px; padding: 6px 11px; border: 1px solid var(--color-primary); border-radius: 6px; color: var(--color-primary-dark); background: #fff; cursor: pointer; font-size: 10px; }
.webclient-probe__controls button:hover:not(:disabled) { color: white; background: var(--color-primary); }
.webclient-probe__controls button:disabled { cursor: not-allowed; opacity: .45; }
.webclient-probe__controls span { margin-left: auto; color: var(--color-text-secondary); font-size: 10px; }
.webclient-probe__error { padding: 10px 12px; border: 1px solid #e3aaa5; border-radius: 8px; color: #9d3933; background: #fff6f5; font-size: 11px; }
.webclient-probe__body { display: grid; min-width: 0; min-height: 590px; grid-template-columns: minmax(0, 1fr) 270px; gap: 12px; }
.webclient-probe__map { position: relative; min-width: 0; min-height: 590px; overflow: hidden; border: 1px solid var(--color-border); border-radius: 10px; background: #eaf2ef; }
.webclient-probe__checks { align-self: start; display: grid; gap: 8px; padding: 14px; border: 1px solid var(--color-border); border-radius: 10px; background: white; }
.webclient-probe__checks h2 { margin: 0 0 3px; color: var(--color-text-primary); font-size: 14px; }
.webclient-probe__checks article { display: grid; gap: 5px; padding: 9px; border: 1px solid var(--color-border-light); border-radius: 7px; background: #fafcfb; }
.webclient-probe__checks article.ready { border-color: rgba(26, 132, 116, .32); background: rgba(232, 246, 241, .7); }
.webclient-probe__checks article > div { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.webclient-probe__checks article strong { color: var(--color-text-primary); font-size: 11px; }
.webclient-probe__checks article span { color: var(--color-text-secondary); font-size: 9px; }
.webclient-probe__checks article.ready span { color: var(--color-primary); font-weight: 700; }
.webclient-probe__checks code { overflow-wrap: anywhere; color: var(--color-primary-dark); font-size: 8px; }
.webclient-probe__checks small { color: var(--color-text-secondary); font-size: 9px; }
@media (max-width: 1100px) {
  .webclient-probe__body { grid-template-columns: 1fr; }
  .webclient-probe__checks { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .webclient-probe__checks h2 { grid-column: 1 / -1; }
}
</style>
