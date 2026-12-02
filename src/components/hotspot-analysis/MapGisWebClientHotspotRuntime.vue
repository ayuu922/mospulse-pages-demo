<script setup lang="ts">
import { ViewEventType } from '@mapgis/webclient-common'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { MapView, MapViewPointerEvent } from '@mapgis/webclient-mapboxgl-plugin'
import {
  resolveMapGisWebClientConfig,
  type MapGisWebClientBasemapId,
} from '@/config/mapGisWebClient'
import {
  createMapGisWebClientRuntime,
  type MapGisWebClientExtent,
  type MapGisWebClientFlyToOptions,
  type MapGisWebClientRuntime,
} from '@/map/mapGisWebClientRuntime'
import {
  createMapScaleReadout,
  type MapScaleReadout,
} from '@/map/mapGisWebClientScale'
import {
  createHotspotGridLayer,
  createSelectedHotspotGridLayer,
  setHotspotGridVisibility,
  setSelectedHotspotGridVisibility,
  updateSelectedHotspotGridLayer,
  type HotspotGridLayerAdapter,
  type SelectedHotspotGridLayerAdapter,
} from '@/map/mapGisWebClientHotspotLayerAdapter'
import {
  createSceneDistrictLayers,
  setSceneDistrictVisibility,
  updateSceneDistrictLayers,
} from '@/map/mapGisWebClientSceneDistrictAdapter'
import type { SceneDistrictLayersAdapter } from '@/map/mapGisWebClientSceneDistrictAdapter'
import type { MapGisHotspotGridCollection } from '@/map/mapGisHotspotRuntimeModel'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

const props = withDefaults(defineProps<{
  resetExtent: MapGisWebClientExtent
  ariaLabel?: string
  basemapId?: MapGisWebClientBasemapId
  gridCollection?: MapGisHotspotGridCollection
  districtBoundaries?: SceneDistrictBoundaryCollectionVM
  gridVisible?: boolean
  districtVisible?: boolean
  selectedGridId?: string | null
  initializationReady?: boolean
}>(), {
  ariaLabel: 'MapGIS WebClient 热点分析地图',
  basemapId: 'standard',
  gridCollection: () => ({ type: 'FeatureCollection', features: [] }),
  districtBoundaries: () => ({ type: 'FeatureCollection', features: [] }),
  gridVisible: true,
  districtVisible: true,
  selectedGridId: null,
  initializationReady: true,
})

const emit = defineEmits<{
  'runtime-ready': []
  'runtime-error': [message: string]
  'select-grid': [gridId: string]
  'scale-change': [readout: MapScaleReadout | null]
}>()

const container = ref<HTMLDivElement | null>(null)
const viewId = `mapgis-webclient-hotspot-${crypto.randomUUID()}`
let runtime: MapGisWebClientRuntime | null = null
let mounted = false
let operationalLayersReady = false
let resizeObserver: ResizeObserver | null = null
let gridLayer: HotspotGridLayerAdapter | null = null
let districtLayers: SceneDistrictLayersAdapter | null = null
let selectedGridLayer: SelectedHotspotGridLayerAdapter | null = null
let activeGridCollection: MapGisHotspotGridCollection | null = null
let activeGridSignature: string | null = null
let pendingGridCollection: MapGisHotspotGridCollection | null = null
let gridReplacementGeneration = 0
let replacementRunning = false
let mapViewCleanup: (() => void) | null = null
let activeMapView: MapView | null = null
let scaleFrame: number | ReturnType<typeof setTimeout> | null = null
let lastScaleReadout: MapScaleReadout | null = null

const SCALE_TARGET_WIDTH_PX = 100
const SCALE_VIEW_EVENTS = [
  'view-change',
  'zoom',
  'zoom-end',
  'map-move',
  'map-move-end',
  'resize',
] as const

function collectionSignature(collection: { contentSignature?: string }): string | null {
  return typeof collection.contentSignature === 'string'
    ? collection.contentSignature
    : null
}

function hasSameContent(activeSignature: string | null, nextSignature: string | null): boolean {
  return activeSignature !== null
    && nextSignature !== null
    && activeSignature === nextSignature
}

function flyTo(options: MapGisWebClientFlyToOptions) {
  runtime?.flyTo(options)
  if (activeMapView) scheduleScaleUpdate(activeMapView)
}

function resetView() {
  runtime?.resetView(props.resetExtent)
  if (activeMapView) scheduleScaleUpdate(activeMapView)
}

function resize() {
  runtime?.resize()
  if (activeMapView) scheduleScaleUpdate(activeMapView)
}

function switchBasemap(id: MapGisWebClientBasemapId) {
  runtime?.switchBasemap(id)
}

function currentGridIds(): Set<string> {
  const collection = activeGridCollection ?? props.gridCollection
  return new Set(collection.features.flatMap((feature) => [
    feature.id,
    feature.properties.gridId,
  ]))
}

function isGridVisible() {
  return props.gridVisible && gridLayer?.layer.visible !== false
}

function destroyDetachedGridLayer(layer: HotspotGridLayerAdapter) {
  layer.layer.destroy?.()
}

function hideUnusedDistrictLabels(layers: SceneDistrictLayersAdapter) {
  // 复用风险分析页的正式边界构造，但热点页不挂载同一构造返回的文字层。
  layers.labelLayer.removeAll()
  layers.labelLayer.visible = false
}

function createHotspotDistrictLayers(
  boundaries: SceneDistrictBoundaryCollectionVM,
  visible: boolean,
): SceneDistrictLayersAdapter {
  const layers = createSceneDistrictLayers(boundaries, visible)
  hideUnusedDistrictLabels(layers)
  return layers
}

function updateHotspotDistrictLayers(
  layers: SceneDistrictLayersAdapter,
  boundaries: SceneDistrictBoundaryCollectionVM,
  visible: boolean,
) {
  updateSceneDistrictLayers(layers, boundaries)
  setSceneDistrictVisibility(layers, visible)
  hideUnusedDistrictLabels(layers)
}

async function drainReplacements() {
  if (replacementRunning) return
  replacementRunning = true
  try {
    while (
      mounted
      && operationalLayersReady
      && props.initializationReady
      && runtime
      && pendingGridCollection !== null
    ) {
      if (pendingGridCollection && gridLayer) {
        const generation = gridReplacementGeneration
        const collection = pendingGridCollection
        const currentLayer = gridLayer
        const contentSignature = collectionSignature(collection)
        if (hasSameContent(activeGridSignature, contentSignature)) {
          pendingGridCollection = null
          continue
        }

        let nextLayer: HotspotGridLayerAdapter | null = null
        try {
          nextLayer = createHotspotGridLayer(collection, props.gridVisible)
          await nextLayer.layer.load()
        } catch (reason) {
          if (nextLayer) destroyDetachedGridLayer(nextLayer)
          if (generation === gridReplacementGeneration) {
            pendingGridCollection = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS 热点格网加载失败，已保留上一份图层',
            )
            return
          }
          continue
        }

        if (
          !mounted
          || !operationalLayersReady
          || !props.initializationReady
          || !runtime
          || gridLayer !== currentLayer
          || generation !== gridReplacementGeneration
        ) {
          if (nextLayer) destroyDetachedGridLayer(nextLayer)
          continue
        }

        setHotspotGridVisibility(nextLayer, props.gridVisible)
        try {
          runtime.replaceOperationalLayer(currentLayer.layer, nextLayer.layer, {
            placement: 'business-bottom',
          })
        } catch (reason) {
          destroyDetachedGridLayer(nextLayer)
          if (generation === gridReplacementGeneration) {
            pendingGridCollection = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS 热点格网替换失败，已保留上一份图层',
            )
            return
          }
          continue
        }

        gridLayer = nextLayer
        activeGridCollection = collection
        activeGridSignature = contentSignature
        if (generation === gridReplacementGeneration) pendingGridCollection = null
        if (selectedGridLayer) {
          updateSelectedHotspotGridLayer(
            selectedGridLayer,
            collection,
            props.selectedGridId,
            props.gridVisible,
          )
        }
        continue
      }

    }
  } finally {
    replacementRunning = false
    if (
      mounted
      && operationalLayersReady
      && props.initializationReady
      && runtime
      && pendingGridCollection !== null
    ) {
      void drainReplacements()
    }
  }
}

function queueGridReplacement(collection: MapGisHotspotGridCollection) {
  gridReplacementGeneration += 1
  const contentSignature = collectionSignature(collection)
  if (hasSameContent(activeGridSignature, contentSignature)) {
    pendingGridCollection = null
    return
  }
  pendingGridCollection = collection
  if (operationalLayersReady && props.initializationReady) void drainReplacements()
}

function registerGridClick(view: MapView) {
  let disposed = false
  const handleImmediateClick = async (event?: MapViewPointerEvent) => {
    const x = event?.x
    const y = event?.y
    if (
      disposed
      || typeof x !== 'number'
      || typeof y !== 'number'
      || !Number.isFinite(x)
      || !Number.isFinite(y)
    ) return
    if (!isGridVisible()) return

    let results: ReturnType<MapView['hitTest']>
    try {
      results = await Promise.resolve(view.hitTest({ x, y }))
    } catch {
      return
    }
    if (disposed || !isGridVisible()) return

    const activeLayer = gridLayer?.layer
    const validGridIds = currentGridIds()
    for (const result of results) {
      if (result.layer !== activeLayer) continue
      const graphic = result.graphic
      const gridId = [
        graphic?.id,
        graphic?.attributes?.gridId,
        graphic?.properties?.gridId,
      ].find((value): value is string => (
        typeof value === 'string' && validGridIds.has(value)
      ))
      if (gridId) {
        emit('select-grid', gridId)
        return
      }
    }
  }

  view.on(ViewEventType.immediateClick, handleImmediateClick)
  return () => {
    disposed = true
    view.off(ViewEventType.immediateClick, handleImmediateClick)
  }
}

function extractMapCoordinates(value: unknown): readonly [number, number] | null {
  if (!value || typeof value !== 'object') return null
  const coordinates = (value as { coordinates?: unknown }).coordinates
  if (!Array.isArray(coordinates)) return null
  const longitude = coordinates[0]
  const latitude = coordinates[1]
  if (
    typeof longitude !== 'number'
    || typeof latitude !== 'number'
    || !Number.isFinite(longitude)
    || !Number.isFinite(latitude)
  ) return null
  return [longitude, latitude]
}

function cancelScaleUpdate() {
  if (scaleFrame === null) return
  if (typeof scaleFrame === 'number' && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(scaleFrame)
  } else {
    clearTimeout(scaleFrame as ReturnType<typeof setTimeout>)
  }
  scaleFrame = null
}

function updateScale(view: MapView) {
  const width = container.value?.clientWidth ?? 0
  const height = container.value?.clientHeight ?? 0
  const targetWidth = Math.min(SCALE_TARGET_WIDTH_PX, width - 28)
  if (targetWidth <= 0 || height <= 0) {
    emit('scale-change', lastScaleReadout)
    return
  }

  const y = Math.max(1, height - 30)
  let readout: MapScaleReadout | null = null
  try {
    const first = extractMapCoordinates(view.toMap({ x: 14, y }))
    const second = extractMapCoordinates(view.toMap({ x: 14 + targetWidth, y }))
    if (first && second) readout = createMapScaleReadout(first, second, targetWidth)
  } catch {
    readout = null
  }

  if (readout) lastScaleReadout = readout
  emit('scale-change', readout ?? lastScaleReadout)
}

function scheduleScaleUpdate(view: MapView) {
  if (scaleFrame !== null) return
  const callback = () => {
    scaleFrame = null
    updateScale(view)
  }
  if (typeof requestAnimationFrame === 'function') {
    scaleFrame = requestAnimationFrame(callback)
  } else {
    scaleFrame = setTimeout(callback, 0)
  }
}

function registerScale(view: MapView) {
  const handleViewChange = () => scheduleScaleUpdate(view)
  SCALE_VIEW_EVENTS.forEach(event => view.on(event, handleViewChange))
  scheduleScaleUpdate(view)

  return () => {
    SCALE_VIEW_EVENTS.forEach(event => view.off(event, handleViewChange))
    cancelScaleUpdate()
    lastScaleReadout = null
  }
}

function handleMapViewReady(view: MapView) {
  operationalLayersReady = true
  activeMapView = view
  const cleanupGridClick = registerGridClick(view)
  const cleanupScale = registerScale(view)
  let disposed = false
  mapViewCleanup = () => {
    if (disposed) return
    disposed = true
    cleanupGridClick()
    cleanupScale()
    activeMapView = null
    emit('scale-change', null)
  }
  if (props.initializationReady) void drainReplacements()
  return () => {
    mapViewCleanup?.()
    mapViewCleanup = null
  }
}

function startRuntimeIfReady() {
  if (!mounted || runtime || !props.initializationReady) return

  try {
    operationalLayersReady = false
    const nextRuntime = createMapGisWebClientRuntime()
    const config = resolveMapGisWebClientConfig(import.meta.env)
    nextRuntime.create({
      viewId,
      basemaps: config.basemaps,
      defaultBasemapId: props.basemapId,
      tokenKey: config.tokenKey,
      tokenValue: config.tokenValue,
      spatialReferenceWkid: config.spatialReferenceWkid,
      resetExtent: props.resetExtent,
      createOperationalLayers: () => {
        gridLayer = createHotspotGridLayer(props.gridCollection, props.gridVisible)
        districtLayers = createHotspotDistrictLayers(
          props.districtBoundaries,
          props.districtVisible,
        )
        selectedGridLayer = createSelectedHotspotGridLayer(
          props.gridCollection,
          props.selectedGridId,
          props.gridVisible,
        )
        activeGridCollection = props.gridCollection
        activeGridSignature = collectionSignature(props.gridCollection)
        return [
          gridLayer.layer,
          districtLayers.boundaryLayer,
          selectedGridLayer.layer,
        ]
      },
      onMapViewReady: handleMapViewReady,
    })
    runtime = nextRuntime
    resizeObserver = new ResizeObserver(resize)
    if (container.value) resizeObserver.observe(container.value)
    emit('runtime-ready')
    if (operationalLayersReady && props.initializationReady) void drainReplacements()
  } catch (reason) {
    operationalLayersReady = false
    emit(
      'runtime-error',
      reason instanceof Error ? reason.message : 'MapGIS WebClient 热点地图初始化失败',
    )
  }
}

onMounted(() => {
  mounted = true
  startRuntimeIfReady()
})

watch(
  () => props.resetExtent,
  (extent) => {
    runtime?.resetView(extent)
    if (activeMapView) scheduleScaleUpdate(activeMapView)
  },
  { deep: true },
)

watch(
  () => props.basemapId,
  (id) => runtime?.switchBasemap(id),
)

watch(
  () => props.gridCollection,
  (collection) => {
    if (!runtime) {
      startRuntimeIfReady()
      return
    }
    queueGridReplacement(collection)
  },
)

watch(
  () => props.gridVisible,
  (visible) => {
    if (gridLayer) setHotspotGridVisibility(gridLayer, visible)
    if (selectedGridLayer) setSelectedHotspotGridVisibility(selectedGridLayer, visible)
  },
)

watch(
  () => props.districtVisible,
  (visible) => {
    if (districtLayers) {
      setSceneDistrictVisibility(districtLayers, visible)
      hideUnusedDistrictLabels(districtLayers)
    }
  },
)

watch(
  () => props.districtBoundaries,
  (boundaries) => {
    if (!districtLayers) {
      startRuntimeIfReady()
      return
    }
    updateHotspotDistrictLayers(districtLayers, boundaries, props.districtVisible)
  },
  { deep: true },
)

watch(
  () => props.selectedGridId,
  (selectedGridId) => {
    if (!selectedGridLayer || !props.initializationReady) return
    updateSelectedHotspotGridLayer(
      selectedGridLayer,
      activeGridCollection ?? props.gridCollection,
      selectedGridId,
      props.gridVisible,
    )
  },
)

watch(
  () => props.initializationReady,
  (ready) => {
    if (!ready) return
    startRuntimeIfReady()
    if (operationalLayersReady) void drainReplacements()
  },
)

onBeforeUnmount(() => {
  mounted = false
  operationalLayersReady = false
  gridReplacementGeneration += 1
  pendingGridCollection = null
  mapViewCleanup?.()
  mapViewCleanup = null
  cancelScaleUpdate()
  activeMapView = null
  lastScaleReadout = null
  resizeObserver?.disconnect()
  resizeObserver = null
  runtime?.destroy()
  runtime = null
  gridLayer = null
  districtLayers = null
  selectedGridLayer = null
  activeGridCollection = null
  activeGridSignature = null
})

defineExpose({ flyTo, resetView, resize, switchBasemap })
</script>

<template>
  <div
    :id="viewId"
    ref="container"
    class="mapgis-webclient-hotspot-runtime"
    data-mapgis-webclient-hotspot-runtime
    role="application"
    :aria-label="ariaLabel"
  />
</template>

<style scoped>
.mapgis-webclient-hotspot-runtime {
  width: 100%;
  height: 100%;
  min-height: inherit;
  overflow: hidden;
  background: #dce7e5;
}
</style>
