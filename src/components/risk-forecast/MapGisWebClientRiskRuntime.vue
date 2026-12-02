<script setup lang="ts">
import { ViewEventType } from '@mapgis/webclient-common'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { GeoJSONLayer, GraphicsLayer } from '@mapgis/webclient-common'
import type { MapView, MapViewPointerEvent } from '@mapgis/webclient-mapboxgl-plugin'
import {
  resolveMapGisWebClientConfig,
  type MapGisWebClientBasemapId,
} from '@/config/mapGisWebClient'
import {
  createMapGisWebClientRuntime,
  type MapGisWebClientExtent,
  type MapGisWebClientFlyToOptions,
  type MapGisWebClientOperationalLayer,
  type MapGisWebClientRuntime,
} from '@/map/mapGisWebClientRuntime'
import {
  createMapScaleReadout,
  type MapScaleReadout,
} from '@/map/mapGisWebClientScale'
import {
  createDistrictLayer,
  createHotspotLayer,
  createPoiLayer,
  createRiskGridLayer,
  createSelectedRiskGridLayer,
  setDistrictVisibility,
  setHotspotVisibility,
  setPoiVisibility,
  setRiskGridVisibility,
  setSelectedRiskGridVisibility,
  type DistrictLayerAdapter,
  type HotspotLayerAdapter,
  type PoiLayerAdapter,
  type RiskGridLayerAdapter,
  type SelectedRiskGridLayerAdapter,
  updateSelectedRiskGridLayer,
} from '@/map/mapGisWebClientRiskLayerAdapter'
import type { MapGisRuntimeGridCollection, ScenePoiPointCollection } from '@/map/mapGisRiskRuntimeModel'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

const props = withDefaults(defineProps<{
  resetExtent: MapGisWebClientExtent
  ariaLabel?: string
  basemapId?: MapGisWebClientBasemapId
  gridCollection?: MapGisRuntimeGridCollection
  gridVisible?: boolean
  hotspotCollection?: MapGisRuntimeGridCollection
  hotspotVisible?: boolean
  poiCollection?: ScenePoiPointCollection
  poiVisible?: boolean
  selectedGridId?: string | null
  districtBoundaries: SceneDistrictBoundaryCollectionVM
  districtVisible: boolean
  initializationReady?: boolean
}>(), {
  ariaLabel: 'MapGIS WebClient 风险地图',
  basemapId: 'standard',
  gridCollection: () => ({ type: 'FeatureCollection', features: [] }),
  gridVisible: true,
  hotspotCollection: () => ({ type: 'FeatureCollection', features: [] }),
  hotspotVisible: true,
  poiCollection: () => ({ type: 'FeatureCollection', features: [] }),
  poiVisible: true,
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
const viewId = `mapgis-webclient-risk-${crypto.randomUUID()}`
let runtime: MapGisWebClientRuntime | null = null
let mounted = false
let resizeObserver: ResizeObserver | null = null
let districtLayer: DistrictLayerAdapter | null = null
let riskGridLayer: RiskGridLayerAdapter | null = null
let activeRiskGridCollection: MapGisRuntimeGridCollection | null = null
let activeRiskGridContentSignature: string | null = null
let hotspotLayer: HotspotLayerAdapter | null = null
let activeHotspotContentSignature: string | null = null
let poiLayer: PoiLayerAdapter | null = null
let activePoiContentSignature: string | null = null
let selectedRiskGridLayer: SelectedRiskGridLayerAdapter | null = null
let activeDistrictContentSignature: string | null = null
let operationalLayersReady = false
let riskGridReplacementGeneration = 0
let pendingRiskGridCollection: MapGisRuntimeGridCollection | null = null
let riskGridReplacementRunning = false
let districtReplacementGeneration = 0
let pendingDistrictBoundaries: SceneDistrictBoundaryCollectionVM | null = null
let hotspotReplacementGeneration = 0
let pendingHotspotCollection: MapGisRuntimeGridCollection | null = null
let poiReplacementGeneration = 0
let pendingPoiCollection: ScenePoiPointCollection | null = null
let auxiliaryReplacementRunning = false
let activeMapView: MapView | null = null
let scaleFrame: number | ReturnType<typeof setTimeout> | null = null

const SCALE_TARGET_WIDTH_PX = 100
const SCALE_VIEW_EVENTS = [
  'view-change',
  'zoom',
  'zoom-end',
  'map-move',
  'map-move-end',
  'resize',
] as const

interface InitialOperationalLayerSnapshot {
  districtBoundaries: SceneDistrictBoundaryCollectionVM
  districtVisible: boolean
  gridCollection: MapGisRuntimeGridCollection
  gridVisible: boolean
  hotspotCollection: MapGisRuntimeGridCollection
  hotspotVisible: boolean
  poiCollection: ScenePoiPointCollection
  poiVisible: boolean
  selectedGridId: string | null
  riskGeneration: number
  districtGeneration: number
  hotspotGeneration: number
  poiGeneration: number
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

function currentRiskGridIds(): Set<string> {
  const collection = activeRiskGridCollection ?? props.gridCollection
  return new Set(
    collection.features.flatMap((feature) =>
      [feature.id, feature.properties?.gridId].filter(
        (value): value is string => typeof value === 'string',
      ),
    ),
  )
}

function isRiskGridVisible(): boolean {
  return props.gridVisible && riskGridLayer?.layer.visible !== false
}

function collectionContentSignature(collection: { contentSignature?: string }): string | null {
  return typeof collection.contentSignature === 'string' ? collection.contentSignature : null
}

function updateContentHash(hash: number, value: unknown) {
  const text = String(value ?? '')
  let next = hash
  for (let index = 0; index < text.length; index += 1) {
    next ^= text.charCodeAt(index)
    next = Math.imul(next, 16777619)
  }
  next ^= 124
  return Math.imul(next, 16777619)
}

function createDistrictContentSignature(boundaries: SceneDistrictBoundaryCollectionVM): string {
  let hash = 2166136261
  const visitGeometry = (value: unknown) => {
    if (Array.isArray(value)) {
      hash = updateContentHash(hash, value.length)
      value.forEach(visitGeometry)
      return
    }
    hash = updateContentHash(hash, value)
  }

  boundaries.features.forEach((feature) => {
    hash = updateContentHash(hash, feature.properties.districtId)
    hash = updateContentHash(hash, feature.properties.districtName)
    hash = updateContentHash(hash, feature.geometry.type)
    visitGeometry(feature.geometry.coordinates)
  })
  return `district:${boundaries.features.length}:${(hash >>> 0).toString(16)}`
}

function hasSameContent(activeSignature: string | null, nextSignature: string | null) {
  return activeSignature !== null
    && nextSignature !== null
    && activeSignature === nextSignature
}

function destroyDetachedRiskGridLayer(layer: GeoJSONLayer) {
  layer.destroy?.()
}

async function drainRiskGridReplacement() {
  if (riskGridReplacementRunning) return

  riskGridReplacementRunning = true
  try {
    while (
      mounted &&
      operationalLayersReady &&
      props.initializationReady &&
      runtime &&
      riskGridLayer &&
      pendingRiskGridCollection
    ) {
      const generation = riskGridReplacementGeneration
      const collection = pendingRiskGridCollection
      const currentLayer = riskGridLayer
      const contentSignature = collectionContentSignature(collection)
      if (hasSameContent(activeRiskGridContentSignature, contentSignature)) {
        pendingRiskGridCollection = null
        continue
      }
      let nextLayer: RiskGridLayerAdapter | null = null

      try {
        nextLayer = createRiskGridLayer(collection, props.gridVisible)
        await nextLayer.layer.load()
      } catch (reason) {
        if (nextLayer) destroyDetachedRiskGridLayer(nextLayer.layer)
        if (generation === riskGridReplacementGeneration) {
          pendingRiskGridCollection = null
          emit(
            'runtime-error',
            reason instanceof Error ? reason.message : 'MapGIS 风险图层加载失败，已保留上一份图层',
          )
          return
        }
        continue
      }

      if (
        !nextLayer ||
        !mounted ||
        !operationalLayersReady ||
        !props.initializationReady ||
        !runtime ||
        riskGridLayer !== currentLayer ||
        generation !== riskGridReplacementGeneration
      ) {
        if (nextLayer) destroyDetachedRiskGridLayer(nextLayer.layer)
        continue
      }

      setRiskGridVisibility(nextLayer, props.gridVisible)
      try {
        runtime.replaceOperationalLayer(currentLayer.layer, nextLayer.layer, {
          placement: 'business-bottom',
        })
      } catch (reason) {
        destroyDetachedRiskGridLayer(nextLayer.layer)
        if (generation === riskGridReplacementGeneration) {
          pendingRiskGridCollection = null
          emit(
            'runtime-error',
            reason instanceof Error ? reason.message : 'MapGIS 风险图层替换失败，已保留上一份图层',
          )
          return
        }
        continue
      }

      riskGridLayer = nextLayer
      activeRiskGridCollection = collection
      activeRiskGridContentSignature = contentSignature
      if (generation === riskGridReplacementGeneration) pendingRiskGridCollection = null
      if (selectedRiskGridLayer) {
        updateSelectedRiskGridLayer(
          selectedRiskGridLayer,
          collection,
          props.selectedGridId,
          props.gridVisible,
        )
      }
    }
  } finally {
    riskGridReplacementRunning = false
    if (
      mounted &&
      operationalLayersReady &&
      props.initializationReady &&
      pendingRiskGridCollection
    ) {
      void drainRiskGridReplacement()
    }
  }
}

function queueRiskGridReplacement(collection: MapGisRuntimeGridCollection) {
  riskGridReplacementGeneration += 1
  const contentSignature = collectionContentSignature(collection)
  if (hasSameContent(activeRiskGridContentSignature, contentSignature)) {
    pendingRiskGridCollection = null
    return
  }
  pendingRiskGridCollection = collection
  if (props.initializationReady && operationalLayersReady) void drainRiskGridReplacement()
}

function destroyDetachedDistrictLayer(layer: DistrictLayerAdapter) {
  layer.layers.forEach(detachedLayer => detachedLayer.destroy?.())
  layer.labelLayer.destroy?.()
}

function destroyDetachedAuxiliaryLayer(layer: GeoJSONLayer | GraphicsLayer) {
  layer.destroy?.()
}

function hasReplaceableAuxiliaryWork(): boolean {
  return Boolean(
    (pendingDistrictBoundaries && districtLayer)
    || (pendingHotspotCollection && hotspotLayer)
    || (pendingPoiCollection && poiLayer),
  )
}

async function drainAuxiliaryReplacements() {
  if (auxiliaryReplacementRunning) return

  auxiliaryReplacementRunning = true
  try {
    while (
      mounted
      && operationalLayersReady
      && props.initializationReady
      && runtime
      && hasReplaceableAuxiliaryWork()
    ) {
      if (pendingDistrictBoundaries && districtLayer) {
        const generation = districtReplacementGeneration
        const boundaries = pendingDistrictBoundaries
        const currentLayer = districtLayer
        const contentSignature = createDistrictContentSignature(boundaries)
        if (hasSameContent(activeDistrictContentSignature, contentSignature)) {
          pendingDistrictBoundaries = null
          continue
        }
        let nextLayer: DistrictLayerAdapter | null = null

        try {
          nextLayer = createDistrictLayer(boundaries, props.districtVisible)
          await Promise.all(nextLayer.layers.map(layer => layer.load()))
        } catch (reason) {
          if (nextLayer) destroyDetachedDistrictLayer(nextLayer)
          if (generation === districtReplacementGeneration) {
            pendingDistrictBoundaries = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS 区县图层加载失败，已保留上一份图层',
            )
            continue
          }
          continue
        }

        if (
          !nextLayer
          || !mounted
          || !operationalLayersReady
          || !props.initializationReady
          || !runtime
          || districtLayer !== currentLayer
          || generation !== districtReplacementGeneration
        ) {
          if (nextLayer) destroyDetachedDistrictLayer(nextLayer)
          continue
        }

        setDistrictVisibility(nextLayer, props.districtVisible)
        try {
          runtime.replaceOperationalLayers(
            [...currentLayer.layers, currentLayer.labelLayer],
            [...nextLayer.layers, nextLayer.labelLayer],
          )
        } catch (reason) {
          destroyDetachedDistrictLayer(nextLayer)
          if (generation === districtReplacementGeneration) {
            pendingDistrictBoundaries = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS 区县图层替换失败，已保留上一份图层',
            )
            continue
          }
          continue
        }

        districtLayer = nextLayer
        activeDistrictContentSignature = contentSignature
        if (generation === districtReplacementGeneration) pendingDistrictBoundaries = null
        continue
      }

      if (pendingHotspotCollection && hotspotLayer) {
        const generation = hotspotReplacementGeneration
        const collection = pendingHotspotCollection
        const currentLayer = hotspotLayer
        const contentSignature = collectionContentSignature(collection)
        if (hasSameContent(activeHotspotContentSignature, contentSignature)) {
          pendingHotspotCollection = null
          continue
        }
        let nextLayer: HotspotLayerAdapter | null = null

        try {
          nextLayer = createHotspotLayer(
            collection,
            props.gridVisible && props.hotspotVisible,
          )
          await nextLayer.layer.load()
        } catch (reason) {
          if (nextLayer) destroyDetachedAuxiliaryLayer(nextLayer.layer)
          if (generation === hotspotReplacementGeneration) {
            pendingHotspotCollection = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS 热点图层加载失败，已保留上一份图层',
            )
            continue
          }
          continue
        }

        if (
          !nextLayer
          || !mounted
          || !operationalLayersReady
          || !props.initializationReady
          || !runtime
          || hotspotLayer !== currentLayer
          || generation !== hotspotReplacementGeneration
        ) {
          if (nextLayer) destroyDetachedAuxiliaryLayer(nextLayer.layer)
          continue
        }

        setHotspotVisibility(nextLayer, props.gridVisible && props.hotspotVisible)
        try {
          runtime.replaceOperationalLayers([currentLayer.layer], [nextLayer.layer])
        } catch (reason) {
          destroyDetachedAuxiliaryLayer(nextLayer.layer)
          if (generation === hotspotReplacementGeneration) {
            pendingHotspotCollection = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS 热点图层替换失败，已保留上一份图层',
            )
            continue
          }
          continue
        }

        hotspotLayer = nextLayer
        activeHotspotContentSignature = contentSignature
        if (generation === hotspotReplacementGeneration) pendingHotspotCollection = null
        continue
      }

      if (pendingPoiCollection && poiLayer) {
        const generation = poiReplacementGeneration
        const collection = pendingPoiCollection
        const currentLayer = poiLayer
        const contentSignature = collectionContentSignature(collection)
        if (hasSameContent(activePoiContentSignature, contentSignature)) {
          pendingPoiCollection = null
          continue
        }
        let nextLayer: PoiLayerAdapter | null = null

        try {
          nextLayer = createPoiLayer(collection, props.poiVisible)
          await nextLayer.layer.load()
        } catch (reason) {
          if (nextLayer) destroyDetachedAuxiliaryLayer(nextLayer.layer)
          if (generation === poiReplacementGeneration) {
            pendingPoiCollection = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS POI 图层加载失败，已保留上一份图层',
            )
            continue
          }
          continue
        }

        if (
          !nextLayer
          || !mounted
          || !operationalLayersReady
          || !props.initializationReady
          || !runtime
          || poiLayer !== currentLayer
          || generation !== poiReplacementGeneration
        ) {
          if (nextLayer) destroyDetachedAuxiliaryLayer(nextLayer.layer)
          continue
        }

        setPoiVisibility(nextLayer, props.poiVisible)
        try {
          runtime.replaceOperationalLayers([currentLayer.layer], [nextLayer.layer])
        } catch (reason) {
          destroyDetachedAuxiliaryLayer(nextLayer.layer)
          if (generation === poiReplacementGeneration) {
            pendingPoiCollection = null
            emit(
              'runtime-error',
              reason instanceof Error ? reason.message : 'MapGIS POI 图层替换失败，已保留上一份图层',
            )
            continue
          }
          continue
        }

        poiLayer = nextLayer
        activePoiContentSignature = contentSignature
        if (generation === poiReplacementGeneration) pendingPoiCollection = null
      }
    }
  } finally {
    auxiliaryReplacementRunning = false
    if (
      mounted
      && operationalLayersReady
      && props.initializationReady
      && runtime
      && hasReplaceableAuxiliaryWork()
    ) {
      void drainAuxiliaryReplacements()
    }
  }
}

function queueDistrictReplacement(boundaries: SceneDistrictBoundaryCollectionVM) {
  districtReplacementGeneration += 1
  const contentSignature = createDistrictContentSignature(boundaries)
  if (hasSameContent(activeDistrictContentSignature, contentSignature)) {
    pendingDistrictBoundaries = null
    return
  }
  pendingDistrictBoundaries = boundaries
  if (props.initializationReady && operationalLayersReady) void drainAuxiliaryReplacements()
}

function queueHotspotReplacement(collection: MapGisRuntimeGridCollection) {
  hotspotReplacementGeneration += 1
  const contentSignature = collectionContentSignature(collection)
  if (hasSameContent(activeHotspotContentSignature, contentSignature)) {
    pendingHotspotCollection = null
    return
  }
  pendingHotspotCollection = collection
  if (props.initializationReady && operationalLayersReady) void drainAuxiliaryReplacements()
}

function queuePoiReplacement(collection: ScenePoiPointCollection) {
  poiReplacementGeneration += 1
  const contentSignature = collectionContentSignature(collection)
  if (hasSameContent(activePoiContentSignature, contentSignature)) {
    pendingPoiCollection = null
    return
  }
  pendingPoiCollection = collection
  if (props.initializationReady && operationalLayersReady) void drainAuxiliaryReplacements()
}

function consumeInitialOperationalLayerPending(snapshot: InitialOperationalLayerSnapshot) {
  // Props may have changed while MapGIS was waiting for MapView.loaded. If the
  // initial layer transaction already uses that same latest generation, its
  // pending work has been absorbed and must not be replaced a second time.
  if (
    (riskGridReplacementGeneration === snapshot.riskGeneration
      && pendingRiskGridCollection === snapshot.gridCollection)
    || hasSameContent(
      activeRiskGridContentSignature,
      collectionContentSignature(snapshot.gridCollection),
    )
  ) {
    pendingRiskGridCollection = null
  }
  if (
    (districtReplacementGeneration === snapshot.districtGeneration
      && pendingDistrictBoundaries === snapshot.districtBoundaries)
    || hasSameContent(
      activeDistrictContentSignature,
      createDistrictContentSignature(snapshot.districtBoundaries),
    )
  ) {
    pendingDistrictBoundaries = null
  }
  if (
    (hotspotReplacementGeneration === snapshot.hotspotGeneration
      && pendingHotspotCollection === snapshot.hotspotCollection)
    || hasSameContent(
      activeHotspotContentSignature,
      collectionContentSignature(snapshot.hotspotCollection),
    )
  ) {
    pendingHotspotCollection = null
  }
  if (
    (poiReplacementGeneration === snapshot.poiGeneration
      && pendingPoiCollection === snapshot.poiCollection)
    || hasSameContent(
      activePoiContentSignature,
      collectionContentSignature(snapshot.poiCollection),
    )
  ) {
    pendingPoiCollection = null
  }
}

function registerRiskGridClick(view: MapView) {
  let disposed = false

  const handleImmediateClick = async (event?: MapViewPointerEvent) => {
    const x = event?.x
    const y = event?.y
    if (
      disposed ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) return
    if (!isRiskGridVisible()) return

    let results: ReturnType<MapView['hitTest']>
    try {
      results = await Promise.resolve(view.hitTest({ x, y }))
    } catch {
      return
    }

    if (disposed || !isRiskGridVisible()) return

    const riskLayer = riskGridLayer?.layer
    const validGridIds = currentRiskGridIds()
    for (const result of results) {
      if (result.layer !== riskLayer) continue

      const graphic = result.graphic
      const gridId = [
        graphic?.id,
        graphic?.attributes?.gridId,
        graphic?.properties?.gridId,
      ].find((value): value is string => typeof value === 'string' && validGridIds.has(value))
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
    emit('scale-change', null)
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

  emit('scale-change', readout)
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
  }
}

function handleMapViewReady(view: MapView) {
  operationalLayersReady = true
  activeMapView = view
  const cleanupGridClick = registerRiskGridClick(view)
  const cleanupScale = registerScale(view)
  let disposed = false
  const cleanup = () => {
    if (disposed) return
    disposed = true
    cleanupGridClick()
    cleanupScale()
    activeMapView = null
    emit('scale-change', null)
  }
  if (props.initializationReady) {
    void drainRiskGridReplacement()
    void drainAuxiliaryReplacements()
  }
  return cleanup
}

function startRuntimeIfReady() {
  if (
    !mounted
    || runtime
    || !props.initializationReady
    || props.gridCollection.features.length === 0
  ) return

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
        const snapshot: InitialOperationalLayerSnapshot = {
          districtBoundaries: props.districtBoundaries,
          districtVisible: props.districtVisible,
          gridCollection: props.gridCollection,
          gridVisible: props.gridVisible,
          hotspotCollection: props.hotspotCollection,
          hotspotVisible: props.hotspotVisible,
          poiCollection: props.poiCollection,
          poiVisible: props.poiVisible,
          selectedGridId: props.selectedGridId,
          riskGeneration: riskGridReplacementGeneration,
          districtGeneration: districtReplacementGeneration,
          hotspotGeneration: hotspotReplacementGeneration,
          poiGeneration: poiReplacementGeneration,
        }
        districtLayer = createDistrictLayer(snapshot.districtBoundaries, snapshot.districtVisible)
        riskGridLayer = createRiskGridLayer(snapshot.gridCollection, snapshot.gridVisible)
        activeRiskGridCollection = snapshot.gridCollection
        activeRiskGridContentSignature = collectionContentSignature(snapshot.gridCollection)
        hotspotLayer = createHotspotLayer(
          snapshot.hotspotCollection,
          snapshot.gridVisible && snapshot.hotspotVisible,
        )
        activeHotspotContentSignature = collectionContentSignature(snapshot.hotspotCollection)
        poiLayer = createPoiLayer(snapshot.poiCollection, snapshot.poiVisible)
        activePoiContentSignature = collectionContentSignature(snapshot.poiCollection)
        activeDistrictContentSignature = createDistrictContentSignature(snapshot.districtBoundaries)
        selectedRiskGridLayer = createSelectedRiskGridLayer(
          snapshot.gridCollection,
          snapshot.selectedGridId,
          snapshot.gridVisible,
        )
        consumeInitialOperationalLayerPending(snapshot)
        return [
          riskGridLayer.layer,
          hotspotLayer.layer,
          poiLayer.layer,
          ...districtLayer.layers,
          districtLayer.labelLayer,
          selectedRiskGridLayer.layer,
        ] as MapGisWebClientOperationalLayer[]
      },
      onMapViewReady: handleMapViewReady,
    })
    runtime = nextRuntime
    resizeObserver = new ResizeObserver(resize)
    if (container.value) resizeObserver.observe(container.value)
    emit('runtime-ready')
    if (props.initializationReady && operationalLayersReady) void drainRiskGridReplacement()
    if (props.initializationReady && operationalLayersReady) void drainAuxiliaryReplacements()
  } catch (reason) {
    operationalLayersReady = false
    emit('runtime-error', reason instanceof Error ? reason.message : 'MapGIS WebClient Runtime 初始化失败')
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
  () => props.districtBoundaries,
  (boundaries) => {
    if (!runtime) {
      startRuntimeIfReady()
      return
    }
    queueDistrictReplacement(boundaries)
  },
)

watch(
  () => props.districtVisible,
  (visible) => {
    if (districtLayer) setDistrictVisibility(districtLayer, visible)
  },
)

watch(
  () => props.gridCollection,
  (gridCollection) => {
    if (!runtime) {
      startRuntimeIfReady()
      return
    }
    queueRiskGridReplacement(gridCollection)
  },
)

watch(
  () => props.gridVisible,
  (visible) => {
    if (riskGridLayer) setRiskGridVisibility(riskGridLayer, visible)
    if (hotspotLayer) setHotspotVisibility(hotspotLayer, visible && props.hotspotVisible)
    if (selectedRiskGridLayer) setSelectedRiskGridVisibility(selectedRiskGridLayer, visible)
  },
)

watch(
  () => props.hotspotCollection,
  (collection) => {
    if (!runtime) {
      startRuntimeIfReady()
      return
    }
    queueHotspotReplacement(collection)
  },
)

watch(
  () => props.hotspotVisible,
  (visible) => {
    if (hotspotLayer) setHotspotVisibility(hotspotLayer, props.gridVisible && visible)
  },
)

watch(
  () => props.poiCollection,
  (collection) => {
    if (!runtime) {
      startRuntimeIfReady()
      return
    }
    queuePoiReplacement(collection)
  },
)

watch(
  () => props.poiVisible,
  (visible) => {
    if (poiLayer) setPoiVisibility(poiLayer, visible)
  },
)

watch(
  () => props.selectedGridId,
  (selectedGridId) => {
    if (!props.initializationReady) return
    if (selectedRiskGridLayer) {
      updateSelectedRiskGridLayer(
        selectedRiskGridLayer,
        activeRiskGridCollection ?? props.gridCollection,
        selectedGridId,
        props.gridVisible,
      )
    }
  },
)

watch(
  () => props.initializationReady,
  (ready) => {
    if (!ready) return
    startRuntimeIfReady()
    if (operationalLayersReady) {
      void drainRiskGridReplacement()
      void drainAuxiliaryReplacements()
    }
  },
)

onBeforeUnmount(() => {
  mounted = false
  operationalLayersReady = false
  riskGridReplacementGeneration += 1
  pendingRiskGridCollection = null
  districtReplacementGeneration += 1
  pendingDistrictBoundaries = null
  hotspotReplacementGeneration += 1
  pendingHotspotCollection = null
  poiReplacementGeneration += 1
  pendingPoiCollection = null
  resizeObserver?.disconnect()
  resizeObserver = null
  runtime?.destroy()
  runtime = null
  cancelScaleUpdate()
  activeMapView = null
  districtLayer = null
  riskGridLayer = null
  activeRiskGridCollection = null
  activeRiskGridContentSignature = null
  hotspotLayer = null
  activeHotspotContentSignature = null
  poiLayer = null
  activePoiContentSignature = null
  activeDistrictContentSignature = null
  selectedRiskGridLayer = null
})

defineExpose({ flyTo, resetView, resize, switchBasemap })
</script>

<template>
  <div
    :id="viewId"
    ref="container"
    class="mapgis-webclient-risk-runtime"
    data-mapgis-webclient-risk-runtime
    role="application"
    :aria-label="ariaLabel"
  />
</template>

<style scoped>
.mapgis-webclient-risk-runtime {
  width: 100%;
  height: 100%;
  min-height: inherit;
  overflow: hidden;
  background: #dce7e5;
}
</style>
