<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { SceneRiskMode } from '@/config/mapGisWebClientScene'
import type {
  MapGisWebClientSceneRuntime,
  ScenePreparationState,
  SceneRuntimeFailure,
} from '@/map/mapGisWebClientSceneRuntime'
import { createMapGisWebClientSceneRuntime } from '@/map/mapGisWebClientSceneRuntime'
import type { MapGisRuntimeGridCollection } from '@/map/mapGisRiskRuntimeModel'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'

const props = withDefaults(defineProps<{
  gridCollection: MapGisRuntimeGridCollection
  districtBoundaries: SceneDistrictBoundaryCollectionVM
  selectedGridId: string | null
  riskMode: SceneRiskMode
  districtVisible: boolean
  retryToken?: number
  ariaLabel?: string
}>(), {
  retryToken: 0,
  ariaLabel: 'MapGIS WebClient 三维风险场景',
})

const emit = defineEmits<{
  (event: 'runtime-ready'): void
  (event: 'runtime-error', failure: SceneRuntimeFailure): void
  (event: 'switching-change', switching: boolean): void
  (event: 'preparation-change', state: ScenePreparationState, elapsedMs?: number): void
  (event: 'select-grid', gridId: string): void
}>()

const container = ref<HTMLElement | null>(null)
const failure = ref<SceneRuntimeFailure | null>(null)
const preparationState = ref<ScenePreparationState>('idle')
let runtime: MapGisWebClientSceneRuntime | null = null
let resizeObserver: ResizeObserver | null = null
let mounted = false
let switching = false
let runtimeEpoch = 0

function resize() {
  if (mounted) runtime?.resize()
}

function destroyRuntime() {
  runtime?.destroy()
  runtime = null
}

function handleRuntimeFailure(epoch: number, nextFailure: SceneRuntimeFailure) {
  if (!mounted || epoch !== runtimeEpoch) return
  failure.value = nextFailure
  emit('runtime-error', nextFailure)
}

function createRuntimeInstance() {
  if (!container.value || !mounted) return
  destroyRuntime()
  failure.value = null
  preparationState.value = 'idle'
  switching = false
  const epoch = ++runtimeEpoch
  const nextRuntime = createMapGisWebClientSceneRuntime()
  runtime = nextRuntime

  try {
    nextRuntime.create({
      container: container.value,
      viewId: 'mosquito-risk-scene-webclient-view',
      gridCollection: props.gridCollection,
      districtBoundaries: props.districtBoundaries,
      selectedGridId: props.selectedGridId,
      riskMode: props.riskMode,
      districtVisible: props.districtVisible,
      onGridSelect: (gridId) => {
        if (mounted && epoch === runtimeEpoch && !switching && !failure.value) {
          emit('select-grid', gridId)
        }
      },
      onSwitchingChange: (nextSwitching) => {
        if (mounted && epoch === runtimeEpoch) {
          switching = nextSwitching
          emit('switching-change', nextSwitching)
        }
      },
      onPreparationStateChange: (state, elapsedMs) => {
        if (mounted && epoch === runtimeEpoch) {
          preparationState.value = state
          emit('preparation-change', state, elapsedMs)
        }
      },
      onRuntimeError: (nextFailure) => handleRuntimeFailure(epoch, nextFailure),
    })
    void nextRuntime.ready
      .then(() => {
        if (mounted && epoch === runtimeEpoch && !failure.value) {
          emit('runtime-ready')
        }
      })
      .catch((error: unknown) => {
        handleRuntimeFailure(epoch, {
          kind: 'initialization',
          message: error instanceof Error ? error.message : String(error),
        })
      })
  } catch (error: unknown) {
    handleRuntimeFailure(epoch, {
      kind: 'initialization',
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

function resetView() {
  runtime?.resetView()
}

onMounted(() => {
  mounted = true
  if (!container.value) return
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(container.value)
  }
  createRuntimeInstance()
})

watch(() => props.gridCollection, (collection) => {
  if (mounted) runtime?.updateGridCollection(collection)
})

watch(() => props.districtBoundaries, (boundaries) => {
  if (mounted) runtime?.updateDistrictBoundaries(boundaries)
})

watch(() => props.selectedGridId, (gridId) => {
  if (mounted) runtime?.setSelectedGrid(gridId)
})

watch(() => props.riskMode, (mode) => {
  if (mounted) runtime?.setRiskMode(mode)
})

watch(() => props.districtVisible, (visible) => {
  if (mounted) runtime?.setDistrictVisible(visible)
})

watch(() => props.retryToken, (token, previousToken) => {
  if (mounted && token !== previousToken && failure.value) {
    createRuntimeInstance()
  }
})

onBeforeUnmount(() => {
  mounted = false
  runtimeEpoch += 1
  resizeObserver?.disconnect()
  resizeObserver = null
  destroyRuntime()
})

defineExpose({ resetView, resize })
</script>

<template>
  <div
    ref="container"
    id="mosquito-risk-scene-webclient-view"
    class="mapgis-webclient-scene-runtime"
    data-mapgis-webclient-scene-runtime
    :data-risk-mode="props.riskMode"
    :aria-label="props.ariaLabel"
  >
    <div
      v-if="preparationState === 'preparing'"
      class="scene-preparation-overlay"
      data-scene-preparation-overlay
      role="status"
      aria-live="polite"
    >
      正在准备三维风险场景…
    </div>
  </div>
</template>

<style scoped>
.mapgis-webclient-scene-runtime {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.scene-preparation-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  color: #17473f;
  background: rgba(248, 255, 252, 0.88);
  font-size: 14px;
  font-weight: 700;
}
</style>
