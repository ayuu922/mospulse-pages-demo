<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseMap from '@/components/map/BaseMap.vue'
import LayerPanel from '@/components/map/LayerPanel.vue'
import MapLegend from '@/components/map/MapLegend.vue'
import MapStatus from '@/components/map/MapStatus.vue'
import MapToolbar from '@/components/map/MapToolbar.vue'
import { createHotspotGridCollection } from '@/map/mapGisHotspotRuntimeModel'
import type { MapGisWebClientExtent } from '@/map/mapGisWebClientRuntime'
import type {
  HotspotAnalysisModeVM,
  HotspotCentroidChangeVM,
} from '@/types/viewModels/hotspot'
import type { MapScaleReadout } from '@/map/mapGisWebClientScale'
import type { MapStatusVM, MapToolAction, MapToolVM, MapViewModel } from '@/types/viewModels/map'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'
import MapGisWebClientHotspotRuntime from './MapGisWebClientHotspotRuntime.vue'

interface LayerTogglePayload {
  groupId: string
  layerId: string
  visible: boolean
}

interface LayerOpacityPayload {
  groupId: string
  layerId: string
  opacity: number
}

const props = withDefaults(
  defineProps<{
    map: MapViewModel
    mode: HotspotAnalysisModeVM
    selectedGridId: string | null
    centroidChange?: HotspotCentroidChangeVM | null
    districtBoundaries?: SceneDistrictBoundaryCollectionVM
  }>(),
  {
    centroidChange: null,
    districtBoundaries: () => ({ type: 'FeatureCollection', features: [] }),
  },
)

const emit = defineEmits<{
  'update:mode': [mode: HotspotAnalysisModeVM]
  'select-grid': [gridId: string]
  'toggle-layer': [payload: LayerTogglePayload]
  'change-layer-opacity': [payload: LayerOpacityPayload]
  retry: []
}>()

const runtime = ref<InstanceType<typeof MapGisWebClientHotspotRuntime> | null>(null)
const runtimeKey = ref(0)
const gisError = ref<string | null>(null)
const scale = ref<MapScaleReadout | null>(null)
const toolbarTools: MapToolVM[] = [{ id: 'reset', label: '复位' }]
const modeOptions: Array<{ value: HotspotAnalysisModeVM; label: string }> = [
  { value: 'gi-star', label: 'Gi* 热点分析' },
  { value: 'lisa', label: 'LISA 聚类' },
  { value: 'migration', label: '热点变化' },
]
const mapTitle = computed(() =>
  props.mode === 'gi-star'
    ? 'Getis-Ord Gi* 热点地图'
    : props.mode === 'lisa'
      ? 'LISA 局部聚类地图'
      : '热点空间变化地图',
)
const guangzhouExtent: MapGisWebClientExtent = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.9,
}
const resetExtent = computed<MapGisWebClientExtent>(() => {
  const features = props.map.geometry?.features ?? []
  if (features.length === 0) return guangzhouExtent
  let xmin = Number.POSITIVE_INFINITY
  let ymin = Number.POSITIVE_INFINITY
  let xmax = Number.NEGATIVE_INFINITY
  let ymax = Number.NEGATIVE_INFINITY
  features.forEach((feature) => {
    visitCoordinates(feature.geometry.coordinates, (longitude, latitude) => {
      xmin = Math.min(xmin, longitude)
      ymin = Math.min(ymin, latitude)
      xmax = Math.max(xmax, longitude)
      ymax = Math.max(ymax, latitude)
    })
  })
  return Number.isFinite(xmin) ? { xmin, ymin, xmax, ymax } : guangzhouExtent
})
const hotspotGridCollection = computed(() => createHotspotGridCollection(props.map, props.mode))
const gridVisible = computed(() => props.map.layerGroups
  .flatMap((group) => group.layers)
  .find((layer) => layer.id === 'hotspot:grid')?.visible ?? true)
const isDistrictLayer = (layerId: string) => layerId === 'hotspot:districts' || layerId === 'hotspot:label'
const districtVisible = computed(() => props.map.layerGroups
  .flatMap((group) => group.layers)
  .find((layer) => isDistrictLayer(layer.id))?.visible ?? true)
const layerGroups = computed(() => props.map.layerGroups.map((group) => ({
  ...group,
  layers: group.layers.map((layer) => isDistrictLayer(layer.id)
    ? { ...layer, label: '区县边界' }
    : layer),
})))
const runtimeInitializationReady = computed(() => props.map.status.status !== 'loading')

const gisStatus = computed<MapStatusVM | null>(() => gisError.value ? {
  status: 'error',
  title: 'MapGIS 热点底图不可用',
  description: gisError.value,
  retryable: true,
} : null)

function visitCoordinates(
  value: unknown,
  visit: (longitude: number, latitude: number) => void,
) {
  if (!Array.isArray(value)) return
  if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
    visit(value[0], value[1])
    return
  }
  value.forEach((item) => visitCoordinates(item, visit))
}

function handleToolAction(action: MapToolAction) {
  if (action === 'reset') runtime.value?.resetView()
}

function handleRuntimeReady() {
  gisError.value = null
}

function handleRuntimeError(message: string) {
  gisError.value = message
  scale.value = null
}

function retry() {
  gisError.value = null
  scale.value = null
  runtimeKey.value += 1
  emit('retry')
}
</script>

<template>
  <BaseMap
    class="hotspot-map-panel"
    :title="mapTitle"
    ariaLabel="正式风险热点空间统计地图"
    :status="map.status"
    :show-ready-status="false"
    min-height="438px"
    @retry="emit('retry')"
  >
    <MapGisWebClientHotspotRuntime
      :key="runtimeKey"
      ref="runtime"
      :reset-extent="resetExtent"
      :grid-collection="hotspotGridCollection"
      :district-boundaries="districtBoundaries"
      :grid-visible="gridVisible"
      :district-visible="districtVisible"
      :selected-grid-id="selectedGridId"
      :initialization-ready="runtimeInitializationReady"
      @runtime-ready="handleRuntimeReady"
      @runtime-error="handleRuntimeError"
      @select-grid="emit('select-grid', $event)"
      @scale-change="scale = $event"
    />

    <template #header-actions>
      <div class="mode-switch" aria-label="热点分析图层模式">
        <button
          v-for="option in modeOptions"
          :key="option.value"
          type="button"
          :class="{ active: mode === option.value }"
          @click="emit('update:mode', option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </template>

    <template #legend>
      <MapLegend :legend="map.legend" />
    </template>
    <template #toolbar>
      <MapToolbar :tools="toolbarTools" @action="handleToolAction" />
    </template>
    <template v-if="layerGroups.length > 0" #layers>
      <LayerPanel
        :groups="layerGroups"
        initial-collapsed
        @toggle-layer="emit('toggle-layer', $event)"
        @change-opacity="emit('change-layer-opacity', $event)"
      />
    </template>
    <template #overlay>
      <MapStatus
        v-if="gisStatus"
        :status="gisStatus"
        :blocking="true"
        @retry="retry"
      />
      <svg
        v-if="mode === 'migration' && centroidChange"
        class="centroid-change"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-label="风险热点空间重心变化"
      >
        <defs>
          <marker id="hotspot-centroid-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
            <path d="M0,0 L5,2.5 L0,5 Z" fill="currentColor" />
          </marker>
        </defs>
        <line
          :x1="centroidChange.fromXPercent"
          :y1="centroidChange.fromYPercent"
          :x2="centroidChange.toXPercent"
          :y2="centroidChange.toYPercent"
          marker-end="url(#hotspot-centroid-arrow)"
        />
        <circle :cx="centroidChange.fromXPercent" :cy="centroidChange.fromYPercent" r="0.9" />
        <circle :cx="centroidChange.toXPercent" :cy="centroidChange.toYPercent" r="1.15" />
      </svg>
      <div v-if="mode === 'migration' && centroidChange" class="centroid-caption">
        {{ centroidChange.fromLabel }} → {{ centroidChange.toLabel }} ·
        {{ centroidChange.distanceKm.toFixed(1) }} km
      </div>
      <div
        v-if="scale"
        class="map-scale"
        :style="{ '--map-scale-width': `${scale.widthPx}px` }"
        :aria-label="`地图比例尺 ${scale.label}`"
      >
        <span aria-hidden="true"></span>
        <small>{{ scale.label }}</small>
      </div>
    </template>
  </BaseMap>
</template>

<style scoped>
.hotspot-map-panel {
  min-width: 0;
}

.mode-switch {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  padding: 3px;
  border-radius: var(--radius-sm);
  background: #eef4f1;
}

.mode-switch button {
  min-height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  color: var(--color-text-secondary);
  background: transparent;
  font-size: 12px;
  cursor: pointer;
}

.mode-switch button.active {
  color: var(--color-primary-dark);
  background: white;
  box-shadow: 0 2px 7px rgba(27, 78, 71, 0.1);
  font-weight: 700;
}

.mode-switch button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 1px;
}

.map-scale,
.centroid-caption {
  position: absolute;
  z-index: 8;
}

/* 重心连线只在全市热点变化模式显示，表达空间重心变化而非实体迁移轨迹。 */
.centroid-change {
  position: absolute;
  z-index: 7;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  color: #7a2f34;
  pointer-events: none;
}

.centroid-change line {
  stroke: currentColor;
  stroke-width: 0.75;
  stroke-dasharray: 2 1.2;
  vector-effect: non-scaling-stroke;
}

.centroid-change circle {
  fill: #fff;
  stroke: currentColor;
  stroke-width: 0.65;
  vector-effect: non-scaling-stroke;
}

.centroid-caption {
  right: 14px;
  bottom: 42px;
  padding: 5px 8px;
  border: 1px solid rgba(122, 47, 52, 0.16);
  border-radius: 999px;
  color: #7a2f34;
  background: rgba(255, 255, 255, 0.9);
  font-family: var(--font-family-numeric);
  font-size: 12px;
  pointer-events: none;
}

.map-scale {
  bottom: 13px;
  left: 14px;
  display: grid;
  color: var(--color-primary-dark);
  pointer-events: none;
}

.map-scale span {
  width: var(--map-scale-width);
  height: 4px;
  border: solid currentColor;
  border-width: 0 1px 1px;
}

.map-scale small {
  margin-top: 2px;
  font-family: var(--font-family-numeric);
  font-size: 12px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings:
    'lnum' 1,
    'tnum' 1;
}

@media (max-width: 680px) {
  .mode-switch {
    align-self: flex-start;
    flex-wrap: wrap;
  }

  .centroid-caption {
    max-width: 58%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
