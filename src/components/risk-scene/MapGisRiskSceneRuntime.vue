<script setup lang="ts">
/**
 * 风险二维/二三维共用的唯一MapGIS Runtime：维护单一Map实例，并通过source.setData、
 * layout、paint和filter响应时间、区域、底图与业务图层变化，避免筛选时重复初始化。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { mapGisBasemaps, type MapGisBasemapId } from '@/config/mapGisRuntime'
import { riskLevelPresentation } from '@/config/mapPresentation'
import {
  createScenePoiCollection,
  getRuntimeCollectionBounds,
  getRuntimeGridCenter,
  type MapGisRuntimeGridCollection,
} from '@/map/mapGisRiskRuntimeModel'
import {
  loadMapGisMapboxRuntime,
  type MapGisRuntimeEventHandler,
  type MapGisRuntimeMap,
} from '@/map/mapGisMapboxRuntime'
import type {
  SceneDistrictBoundaryCollectionVM,
  SceneLayerVisibilityVM,
  ScenePoiVM,
  ScenePresentationModeVM,
} from '@/types/viewModels/riskScene'

export type MapGisRuntimeViewMode = '2d' | '2.5d'

const GRID_SOURCE = 'mosquito-runtime-grid'
const DISTRICT_SOURCE = 'mosquito-scene-district'
const POI_SOURCE = 'mosquito-scene-poi'
const FILL_LAYER = 'mosquito-runtime-fill'
const EXTRUSION_LAYER = 'mosquito-runtime-extrusion'
const H95_LAYER = 'mosquito-runtime-hotspot-h95'
const H99_LAYER = 'mosquito-runtime-hotspot-h99'
const SELECTED_LAYER = 'mosquito-runtime-selected'
const DISTRICT_LAYER = 'mosquito-scene-district'
const POI_CLUSTER_LAYER = 'mosquito-scene-poi-cluster'
const POI_COUNT_LAYER = 'mosquito-scene-poi-count'
const POI_POINT_LAYER = 'mosquito-scene-poi-point'
const EMPTY_SELECTION = '__no_selected_grid__'
const props = withDefaults(defineProps<{
  gridCollection: MapGisRuntimeGridCollection
  selectedGridId?: string | null
  viewMode: MapGisRuntimeViewMode
  presentationMode?: ScenePresentationModeVM
  heightMultiplier?: number
  districtBoundaries?: SceneDistrictBoundaryCollectionVM
  pois?: ScenePoiVM[]
  layerVisibility?: SceneLayerVisibilityVM
  periodLabel?: string
  basemapId?: MapGisBasemapId
  preferFeatureFillColor?: boolean
  hotspotsIndependent?: boolean
  focusOnSelectionChange?: boolean
  showSelectionSummary?: boolean
  ariaLabel?: string
}>(), {
  selectedGridId: null,
  presentationMode: 'risk-level',
  heightMultiplier: 1,
  districtBoundaries: () => ({ type: 'FeatureCollection', features: [] }),
  pois: () => [],
  layerVisibility: () => ({
    grids: true,
    hotspots: true,
    districts: true,
    pois: true,
    poiTypes: { school: true, hospital: true, market: true },
  }),
  periodLabel: '',
  basemapId: 'standard',
  preferFeatureFillColor: false,
  hotspotsIndependent: false,
  focusOnSelectionChange: true,
  showSelectionSummary: true,
  ariaLabel: 'MapGIS正式风险场景',
})

const emit = defineEmits<{
  'select-grid': [gridId: string]
  'runtime-ready': [details: { gridCount: number; initializationMs: number }]
  'runtime-error': [message: string]
}>()

const container = ref<HTMLDivElement | null>(null)
const runtimeError = ref<string | null>(null)
const selectedFeature = computed(() => props.gridCollection.features.find((item) => item.id === props.selectedGridId) ?? null)
const activePoi = ref<{ name: string; type: string } | null>(null)
let map: MapGisRuntimeMap | null = null
let resizeObserver: ResizeObserver | null = null
let styleReady = false
let disposed = false
let initializationStartedAt = 0

const riskLevelColor = [
  'match', ['get', 'riskLevel'],
  1, riskLevelPresentation[1].color,
  2, riskLevelPresentation[2].color,
  3, riskLevelPresentation[3].color,
  4, riskLevelPresentation[4].color,
  '#dfe7e4',
]
const rmaxColor = [
  'interpolate', ['linear'], ['get', 'riskValue'],
  0, riskLevelPresentation[1].color,
  1, riskLevelPresentation[1].color,
  2, riskLevelPresentation[2].color,
  3, riskLevelPresentation[3].color,
  4, riskLevelPresentation[4].color,
]

function selectedFilter(gridId: string | null): unknown[] {
  return ['==', 'gridId', gridId ?? EMPTY_SELECTION]
}

function poiCollection() {
  return createScenePoiCollection(props.pois.filter((poi) => props.layerVisibility.poiTypes[poi.poiType]))
}

function syncSelection() {
  if (!map || !styleReady) return
  map.setFilter(SELECTED_LAYER, selectedFilter(props.selectedGridId))
}

function syncBasemap() {
  if (!map || !styleReady) return
  mapGisBasemaps.forEach((basemap) => {
    map?.setLayoutProperty(
      basemap.layerId,
      'visibility',
      basemap.id === props.basemapId ? 'visible' : 'none',
    )
  })
}

function syncViewAndLayers() {
  if (!map || !styleReady) return
  const extrusion = props.viewMode === '2.5d' && props.layerVisibility.grids
  map.setLayoutProperty(FILL_LAYER, 'visibility', props.viewMode === '2d' && props.layerVisibility.grids ? 'visible' : 'none')
  map.setLayoutProperty(EXTRUSION_LAYER, 'visibility', extrusion ? 'visible' : 'none')
  map.setLayoutProperty(SELECTED_LAYER, 'visibility', props.layerVisibility.grids ? 'visible' : 'none')
  const hotspotVisible = props.layerVisibility.hotspots
    && (props.hotspotsIndependent || props.presentationMode === 'hotspot')
  const hotspotVisibility = hotspotVisible ? 'visible' : 'none'
  map.setLayoutProperty(H95_LAYER, 'visibility', hotspotVisibility)
  map.setLayoutProperty(H99_LAYER, 'visibility', hotspotVisibility)
  map.setLayoutProperty(DISTRICT_LAYER, 'visibility', props.layerVisibility.districts ? 'visible' : 'none')
  const poiVisibility = props.layerVisibility.pois ? 'visible' : 'none'
  ;[POI_CLUSTER_LAYER, POI_COUNT_LAYER, POI_POINT_LAYER].forEach((id) => map?.setLayoutProperty(id, 'visibility', poiVisibility))
  map.easeTo({ pitch: props.viewMode === '2.5d' ? 52 : 0, bearing: props.viewMode === '2.5d' ? -18 : 0, duration: 350 })
}

function syncPresentation() {
  if (!map || !styleReady) return
  const color = props.preferFeatureFillColor
    ? ['get', 'fillColor']
    : props.presentationMode === 'rmax' ? rmaxColor : riskLevelColor
  // DEV Probe仍使用M7.1的extrusionHeight；coalesce保持其验证价值，同时正式Scene优先新字段。
  const height = props.presentationMode === 'rmax'
    ? ['get', 'rmaxVisualHeight']
    : ['coalesce', ['get', 'riskLevelHeight'], ['get', 'extrusionHeight']]
  map.setPaintProperty(FILL_LAYER, 'fill-color', color)
  map.setPaintProperty(EXTRUSION_LAYER, 'fill-extrusion-color', color)
  map.setPaintProperty(EXTRUSION_LAYER, 'fill-extrusion-height', ['*', height, props.heightMultiplier])
}

function fitAll(resetOrientation = false) {
  if (!map || !styleReady) return
  const bounds = getRuntimeCollectionBounds(props.gridCollection)
  if (bounds) {
    map.fitBounds(bounds, {
      padding: 34,
      duration: 350,
      ...(resetOrientation
        ? {
            pitch: props.viewMode === '2.5d' ? 52 : 0,
            bearing: props.viewMode === '2.5d' ? -18 : 0,
          }
        : {}),
    })
  }
}

function focusGrid(gridId: string) {
  if (!map || !styleReady) return
  const center = getRuntimeGridCenter(props.gridCollection, gridId)
  if (center) map.flyTo({ center, zoom: 12, pitch: props.viewMode === '2.5d' ? 52 : 0, duration: 500 })
}

function resetView() {
  // Use one camera transition so a second animation cannot interrupt the bounds reset.
  fitAll(true)
}

function resize() { map?.resize() }
function zoomIn() { map?.zoomIn() }
function zoomOut() { map?.zoomOut() }

const handleMapClick: MapGisRuntimeEventHandler = (event) => {
  if (!map) return
  const features = event?.features ?? (event?.point === undefined ? [] : map.queryRenderedFeatures(event.point, {
    layers: [POI_POINT_LAYER, props.viewMode === '2.5d' ? EXTRUSION_LAYER : FILL_LAYER],
  }))
  const properties = features[0]?.properties
  if (typeof properties?.poiType === 'string') {
    activePoi.value = { name: typeof properties.name === 'string' ? properties.name : '未命名重点场所', type: properties.poiType }
    return
  }
  const gridId = properties?.gridId
  if (typeof gridId === 'string') {
    activePoi.value = null
    emit('select-grid', gridId)
  }
}

const handleMapError: MapGisRuntimeEventHandler = (event) => {
  const message = event?.error instanceof Error ? event.error.message : 'MapGIS WebGL Runtime发生未知错误'
  runtimeError.value = message
  emit('runtime-error', message)
}

const handleMapLoad: MapGisRuntimeEventHandler = () => {
  if (!map || disposed) return
  mapGisBasemaps.forEach((basemap) => {
    map?.addSource(basemap.sourceId, {
      type: 'raster',
      tiles: basemap.tiles,
      tileSize: 256,
      maxzoom: 19,
      attribution: basemap.attribution,
    })
    map?.addLayer({
      id: basemap.layerId,
      type: 'raster',
      source: basemap.sourceId,
      paint: { 'raster-opacity': basemap.opacity },
    })
  })
  map.addSource(DISTRICT_SOURCE, { type: 'geojson', data: props.districtBoundaries })
  map.addSource(GRID_SOURCE, { type: 'geojson', data: props.gridCollection })
  map.addSource(POI_SOURCE, { type: 'geojson', data: poiCollection(), cluster: true, clusterMaxZoom: 13, clusterRadius: 42 })
  map.addLayer({ id: DISTRICT_LAYER, type: 'line', source: DISTRICT_SOURCE, paint: { 'line-color': '#466d65', 'line-width': 1.25, 'line-opacity': 0.7 } })
  map.addLayer({ id: FILL_LAYER, type: 'fill', source: GRID_SOURCE, paint: { 'fill-color': riskLevelColor, 'fill-opacity': 0.76, 'fill-outline-color': 'rgba(255,255,255,0.42)' } })
  map.addLayer({ id: EXTRUSION_LAYER, type: 'fill-extrusion', source: GRID_SOURCE, paint: { 'fill-extrusion-color': riskLevelColor, 'fill-extrusion-height': ['get', 'riskLevelHeight'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.83 } })
  map.addLayer({ id: H95_LAYER, type: 'line', source: GRID_SOURCE, filter: ['==', 'gistarClass', 'hotspot_95'], paint: { 'line-color': '#ff8a45', 'line-width': 2.2, 'line-opacity': 0.95 } })
  map.addLayer({ id: H99_LAYER, type: 'line', source: GRID_SOURCE, filter: ['==', 'gistarClass', 'hotspot_99'], paint: { 'line-color': '#b8212f', 'line-width': 3.1, 'line-opacity': 1 } })
  map.addLayer({ id: SELECTED_LAYER, type: 'line', source: GRID_SOURCE, filter: selectedFilter(props.selectedGridId), paint: { 'line-color': '#052f2b', 'line-width': 3.4 } })
  map.addLayer({ id: POI_CLUSTER_LAYER, type: 'circle', source: POI_SOURCE, filter: ['has', 'point_count'], paint: { 'circle-color': '#1d7f73', 'circle-radius': ['step', ['get', 'point_count'], 12, 20, 17, 100, 22], 'circle-opacity': 0.86 } })
  map.addLayer({ id: POI_COUNT_LAYER, type: 'symbol', source: POI_SOURCE, filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 10 }, paint: { 'text-color': '#ffffff' } })
  map.addLayer({ id: POI_POINT_LAYER, type: 'circle', source: POI_SOURCE, filter: ['!', ['has', 'point_count']], paint: { 'circle-color': ['match', ['get', 'poiType'], 'school', '#4e8fda', 'hospital', '#e35c5c', 'market', '#d99a2b', '#627a73'], 'circle-radius': 5.5, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2 } })
  styleReady = true
  map.on('click', handleMapClick)
  map.on('error', handleMapError)
  syncBasemap()
  syncSelection()
  syncPresentation()
  syncViewAndLayers()
  fitAll()
  emit('runtime-ready', { gridCount: props.gridCollection.features.length, initializationMs: performance.now() - initializationStartedAt })
}

async function initializeMap() {
  await nextTick()
  if (!container.value || disposed) return
  initializationStartedAt = performance.now()
  runtimeError.value = null
  try {
    const runtime = await loadMapGisMapboxRuntime()
    if (!container.value || disposed) return
    map = runtime.createMap({
      container: container.value,
      style: { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eaf2ef' } }] },
      center: [113.27, 23.13], zoom: 8, pitch: props.viewMode === '2.5d' ? 52 : 0,
      bearing: props.viewMode === '2.5d' ? -18 : 0, attributionControl: true,
    })
    map.addControl(runtime.createScaleControl({ maxWidth: 92, unit: 'metric' }), 'bottom-left')
    map.addControl(runtime.createNavigationControl({ showCompass: true, showZoom: false, visualizePitch: true }), 'bottom-right')
    map.on('load', handleMapLoad)
    resizeObserver = new ResizeObserver(() => map?.resize())
    resizeObserver.observe(container.value)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'MapGIS WebGL Runtime初始化失败'
    runtimeError.value = message
    emit('runtime-error', message)
  }
}

function retryRuntime() {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (map) {
    map.off('load', handleMapLoad)
    map.off('click', handleMapClick)
    map.off('error', handleMapError)
    map.remove()
  }
  map = null
  styleReady = false
  void initializeMap()
}

watch(() => props.selectedGridId, (gridId) => {
  syncSelection()
  if (gridId && props.focusOnSelectionChange) focusGrid(gridId)
})
watch(() => props.basemapId, syncBasemap)
watch(() => props.viewMode, syncViewAndLayers)
watch(() => [props.presentationMode, props.heightMultiplier] as const, () => { syncPresentation(); syncViewAndLayers() })
watch(() => props.layerVisibility, () => { if (map && styleReady) map.getSource(POI_SOURCE)?.setData(poiCollection()); syncViewAndLayers() }, { deep: true })
watch(() => props.pois, () => { if (map && styleReady) map.getSource(POI_SOURCE)?.setData(poiCollection()) })
watch(() => props.districtBoundaries, (boundaries) => { if (map && styleReady) map.getSource(DISTRICT_SOURCE)?.setData(boundaries) })
watch(() => props.gridCollection, (collection) => {
  if (!map || !styleReady) return
  map.getSource(GRID_SOURCE)?.setData(collection)
  activePoi.value = null
  syncSelection()
  fitAll()
})

onMounted(() => void initializeMap())
onBeforeUnmount(() => {
  disposed = true
  resizeObserver?.disconnect()
  if (map) {
    map.off('load', handleMapLoad); map.off('click', handleMapClick); map.off('error', handleMapError); map.remove()
  }
  map = null
  styleReady = false
})

defineExpose({ fitAll, focusGrid, resetView, resize, zoomIn, zoomOut })
</script>

<template>
  <div class="mapgis-risk-runtime">
    <div ref="container" class="mapgis-risk-runtime__canvas" :aria-label="ariaLabel"></div>
    <div v-if="showSelectionSummary && selectedFeature" class="mapgis-risk-runtime__popup mapgis-risk-runtime__popup--grid">
      <strong>{{ selectedFeature.properties.gridId }}</strong>
      <span>
        {{ selectedFeature.properties.district }} ·
        {{ selectedFeature.properties.riskValue === null ? '暂无监测结果' : selectedFeature.properties.riskValue.toFixed(3) }}
      </span>
      <small>{{ periodLabel }} · {{ selectedFeature.properties.formalHotspot ? '正式热点' : '非正式热点' }}</small>
    </div>
    <div v-if="activePoi" class="mapgis-risk-runtime__popup mapgis-risk-runtime__popup--poi">
      <strong>{{ activePoi.name }}</strong><span>{{ activePoi.type }}</span>
    </div>
    <div v-if="runtimeError" class="mapgis-risk-runtime__error" role="alert">
      <strong>MapGIS 风险地图加载失败</strong><span>{{ runtimeError }}</span>
      <el-button size="small" @click="retryRuntime">重新加载地图</el-button>
    </div>
  </div>
</template>

<style scoped>
.mapgis-risk-runtime { position: relative; width: 100%; height: 100%; min-height: 480px; overflow: hidden; border-radius: 12px; background: #eaf2ef; }
.mapgis-risk-runtime__canvas { position: absolute; inset: 0; }
.mapgis-risk-runtime__popup { position: absolute; z-index: 2; display: grid; gap: 3px; max-width: min(260px, calc(100% - 32px)); padding: 9px 11px; border: 1px solid rgba(8,127,114,.2); border-radius: 8px; color: var(--color-text-primary); background: rgba(255,255,255,.94); box-shadow: 0 8px 24px rgba(25,63,57,.12); font-size: 10px; pointer-events: none; }
.mapgis-risk-runtime__popup--grid { top: 14px; left: 14px; }
.mapgis-risk-runtime__popup--poi { right: 14px; bottom: 14px; }
.mapgis-risk-runtime__popup span,.mapgis-risk-runtime__popup small { overflow-wrap: anywhere; color: var(--color-text-secondary); }
.mapgis-risk-runtime__error { position: absolute; inset: 18px; z-index: 3; display: grid; place-content: center; gap: 8px; padding: 20px; border: 1px solid rgba(183,66,66,.28); border-radius: 10px; color: #8f2f2f; background: rgba(255,248,246,.96); text-align: center; }
.mapgis-risk-runtime__error span { color: #76524f; font-size: 12px; }
.mapgis-risk-runtime :deep(.mapboxgl-ctrl-scale) { border-color: rgba(20,63,57,.72); color: #244e48; background: rgba(255,255,255,.84); font-size: 9px; }
.mapgis-risk-runtime :deep(.mapboxgl-ctrl-group) { overflow: hidden; border: 1px solid rgba(20,63,57,.16); border-radius: 7px; box-shadow: 0 4px 14px rgba(25,63,57,.1); }
.mapgis-risk-runtime :deep(.mapboxgl-ctrl-group button) { width: 29px; height: 29px; }
.mapgis-risk-runtime :deep(.mapboxgl-ctrl-attrib) { color: #60746f; background: rgba(255,255,255,.76); font-size: 8px; }
@media (max-width: 1400px) { .mapgis-risk-runtime { min-height: 430px; } }
</style>
