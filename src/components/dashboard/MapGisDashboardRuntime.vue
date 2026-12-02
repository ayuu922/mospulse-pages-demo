<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { resolveMapGisWebClientConfig } from '@/config/mapGisWebClient'
import type { MapToolAction } from '@/types/viewModels/map'
import type { DashboardMapMode, DashboardPoiVM } from '@/types/viewModels/dashboard'
import type { MapGisWebClientExtent } from '@/map/mapGisDashboardRuntime'
import type {
  DashboardRuntimeState,
} from '@/map/mapGisDashboardRuntime'
import { createMapGisHomepageRuntime } from '@/map/mapGisHomepageRuntime'
import type { MapGisHomepageRuntime } from '@/map/mapGisHomepageRuntime'
import type { DashboardRuntimeGridCollection } from '@/map/mapGisDashboardRuntimeModel'

const props = withDefaults(
  defineProps<{
    resetExtent: MapGisWebClientExtent
    collection: DashboardRuntimeGridCollection
    mode: DashboardMapMode
    selectedGridId: string | null
    selectedPoi: DashboardPoiVM | null
    ariaLabel?: string
  }>(),
  { ariaLabel: '首页正式风险地图' },
)

const emit = defineEmits<{
  'runtime-ready': []
  'runtime-error': [message: string]
  'select-grid': [gridId: string]
  'basemap-state': [state: 'ready' | 'missing']
}>()

const viewId = `mosquito-dashboard-map-${Math.random().toString(36).slice(2, 10)}`
const container = ref<HTMLDivElement | null>(null)
const runtime = shallowRef<MapGisHomepageRuntime | null>(null)
const runtimeState = ref<DashboardRuntimeState>('idle')
const runtimeError = ref<string | null>(null)
const basemapMissing = ref(false)
const runtimeDegradedMessage = ref<string | null>(null)
const observedWidth = ref(0)
const observedHeight = ref(0)
let componentEpoch = 0
let resizeObserver: ResizeObserver | null = null

function readableError(error: unknown): string {
  return error instanceof Error ? error.message : '首页地图运行时操作失败'
}

function handleStateChange(next: DashboardRuntimeState, message?: string): void {
  runtimeState.value = next
  if (next === 'degraded') {
    basemapMissing.value = true
    runtimeDegradedMessage.value = message ?? '底图不可用，本次仅导出业务图层'
    emit('basemap-state', 'missing')
  }
  if (next === 'ready') {
    basemapMissing.value = false
    runtimeDegradedMessage.value = null
    emit('basemap-state', 'ready')
  }
  if (next === 'error') runtimeError.value = message ?? '首页地图运行时创建失败'
}

function handleRuntimeError(error: unknown, epoch: number, handle: MapGisHomepageRuntime): void {
  if (epoch !== componentEpoch || runtime.value !== handle) return
  runtimeError.value = readableError(error)
  emit('runtime-error', runtimeError.value)
}

async function createRuntime(): Promise<void> {
  const epoch = ++componentEpoch
  const config = resolveMapGisWebClientConfig(import.meta.env)
  const handle = createMapGisHomepageRuntime()
  runtime.value = handle
  runtimeError.value = null
  runtimeDegradedMessage.value = null
  basemapMissing.value = false
  runtimeState.value = 'creating'
  try {
    await handle.create({
      viewId,
      basemap: config.basemaps[config.defaultBasemapId],
      tokenKey: config.tokenKey,
      tokenValue: config.tokenValue,
      spatialReferenceWkid: config.spatialReferenceWkid,
      resetExtent: props.resetExtent,
      collection: props.collection,
      mode: props.mode,
      selectedGridId: props.selectedGridId,
      selectedPoi: props.selectedPoi,
      onStateChange: handleStateChange,
      onGridSelected: (gridId) => {
        if (epoch === componentEpoch && runtime.value === handle) emit('select-grid', gridId)
      },
    })
    if (epoch !== componentEpoch || runtime.value !== handle) return
    if (runtimeState.value === 'creating') runtimeState.value = 'ready'
    emit('runtime-ready')
  } catch (error) {
    handleRuntimeError(error, epoch, handle)
  }
}

function runAsync(action: (handle: MapGisHomepageRuntime) => Promise<void>): void {
  const handle = runtime.value
  if (!handle) return
  const epoch = componentEpoch
  void action(handle).catch((error) => handleRuntimeError(error, epoch, handle))
}

async function retry(): Promise<void> {
  componentEpoch += 1
  const oldRuntime = runtime.value
  runtime.value = null
  oldRuntime?.destroy()
  await nextTick()
  await createRuntime()
}

function capturePng(): Promise<Blob> {
  return runtime.value?.capturePng() ?? Promise.reject(new Error('首页地图尚未就绪'))
}

function applyMapTool(action: MapToolAction): Promise<void> {
  return runtime.value?.applyMapTool(action) ?? Promise.reject(new Error('首页地图尚未就绪'))
}

function resetView(): Promise<void> {
  return runtime.value?.resetView() ?? Promise.reject(new Error('首页地图尚未就绪'))
}

function locateGrid(gridId: string): Promise<boolean> {
  return runtime.value?.locateGrid(gridId) ?? Promise.reject(new Error('首页地图尚未就绪'))
}

function retryFromTemplate(): void {
  void retry().catch((error) => {
    const handle = runtime.value
    if (handle) handleRuntimeError(error, componentEpoch, handle)
    else {
      runtimeError.value = readableError(error)
      emit('runtime-error', runtimeError.value)
    }
  })
}

defineExpose({ capturePng, applyMapTool, resetView, locateGrid })

watch(() => props.collection, (collection) => {
  runAsync((handle) => handle.updateGridCollection(collection))
})
watch(() => props.mode, (mode) => {
  runAsync((handle) => handle.setMode(mode))
})
watch(() => props.selectedGridId, (gridId) => runtime.value?.setSelectedGrid(gridId))
watch(() => props.selectedPoi, (poi) => runtime.value?.setSelectedPoi(poi))

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && container.value) {
    resizeObserver = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0
      const height = entry?.contentRect.height ?? 0
      observedWidth.value = width
      observedHeight.value = height
      runtime.value?.resize()
    })
    resizeObserver.observe(container.value)
  }
  void createRuntime().catch((error) => {
    runtimeError.value = readableError(error)
    emit('runtime-error', runtimeError.value)
  })
})

onBeforeUnmount(() => {
  componentEpoch += 1
  resizeObserver?.disconnect()
  resizeObserver = null
  runtime.value?.destroy()
  runtime.value = null
})
</script>

<template>
  <div
    :id="viewId"
    ref="container"
    class="dashboard-map-runtime"
    data-dashboard-map-container
    :data-map-runtime="runtime?.runtimeKind ?? 'pending'"
    style="min-height: 455px; height: 100%; width: 100%;"
    role="region"
    :aria-label="ariaLabel"
    :aria-busy="runtimeState === 'creating'"
    :data-resize-width="observedWidth"
    :data-resize-height="observedHeight"
  >
    <div v-if="basemapMissing" class="dashboard-map-runtime__warning" role="status" data-basemap-missing>
      {{ runtimeDegradedMessage ?? '底图不可用，本次仅导出业务图层' }}
    </div>
    <div v-if="runtimeState === 'error'" class="dashboard-map-runtime__error" role="alert">
      <span>{{ runtimeError ?? '首页地图运行时不可用' }}</span>
      <button type="button" data-dashboard-map-retry @click="retryFromTemplate">重试</button>
    </div>
  </div>
</template>

<style scoped>
.dashboard-map-runtime { position: relative; width: 100%; min-width: 0; height: 100%; min-height: 455px; overflow: hidden; background: #edf4ef; }
.dashboard-map-runtime__warning { position: absolute; z-index: 3; top: 10px; left: 50%; padding: 6px 10px; border: 1px solid #e6c67d; border-radius: 4px; color: #7d5a1a; background: #fff8e6; font-size: 11px; transform: translateX(-50%); }
.dashboard-map-runtime__error { display: grid; min-height: 100%; place-content: center; justify-items: center; gap: 10px; padding: 20px; color: #7e332d; background: rgba(255, 245, 243, 0.9); font-size: 12px; text-align: center; }
.dashboard-map-runtime__error button { padding: 6px 12px; border: 1px solid #b85047; border-radius: 4px; color: white; background: #b85047; cursor: pointer; }
</style>
