<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseMap from '@/components/map/BaseMap.vue'
import LayerPanel from '@/components/map/LayerPanel.vue'
import MapLegend from '@/components/map/MapLegend.vue'
import MapStatus from '@/components/map/MapStatus.vue'
import MapToolbar from '@/components/map/MapToolbar.vue'
import { createMicrohabitatGridCollection } from '@/map/mapGisMicrohabitatRuntimeModel'
import type { MapGisWebClientExtent } from '@/map/mapGisWebClientRuntime'
import type { MapScaleReadout } from '@/map/mapGisWebClientScale'
import type { MapStatusVM, MapToolAction, MapToolVM, MapViewModel } from '@/types/viewModels/map'
import type { MicrohabitatMapMode } from '@/types/viewModels/microhabitat'
import type { SceneDistrictBoundaryCollectionVM } from '@/types/viewModels/riskScene'
import MapGisWebClientMicrohabitatRuntime from './MapGisWebClientMicrohabitatRuntime.vue'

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
    selectedGridId: string | null
    mapMode?: MicrohabitatMapMode
    subtitle?: string
    districtBoundaries?: SceneDistrictBoundaryCollectionVM
  }>(),
  {
    mapMode: 'quarter',
    subtitle: '',
    districtBoundaries: () => ({ type: 'FeatureCollection', features: [] }),
  },
)

const emit = defineEmits<{
  'select-grid': [gridId: string]
  'toggle-layer': [payload: LayerTogglePayload]
  'change-layer-opacity': [payload: LayerOpacityPayload]
  retry: []
}>()

const mapSubtitle = computed(
  () => props.subtitle || `当前显示 ${props.map.grids.length.toLocaleString('zh-CN')} 个网格`,
)
const mapTitle = computed(() => props.mapMode === 'annual' ? '主导驱动因素空间分区' : '主导贡献特征空间分布')
const mapAriaLabel = computed(() => props.mapMode === 'annual'
  ? '微生境全年主导驱动因素网格地图'
  : '微生境当前季度环境归因网格地图')
const runtime = ref<InstanceType<typeof MapGisWebClientMicrohabitatRuntime> | null>(null)
const runtimeKey = ref(0)
const gisError = ref<string | null>(null)
const scale = ref<MapScaleReadout | null>(null)
const toolbarTools: MapToolVM[] = [{ id: 'reset', label: '复位' }]
const guangzhouExtent: MapGisWebClientExtent = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.9,
}
const gridCollection = computed(() => createMicrohabitatGridCollection(props.map))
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
const gridVisible = computed(() => props.map.layerGroups
  .flatMap((group) => group.layers)
  .find((layer) => layer.id === 'microhabitat:grid')?.visible ?? true)
const districtVisible = computed(() => props.map.layerGroups
  .flatMap((group) => group.layers)
  .find((layer) => layer.id === 'microhabitat:label' || layer.id === 'microhabitat:districts')?.visible ?? true)
const layerGroups = computed(() => props.map.layerGroups.map((group) => ({
  ...group,
  layers: group.layers.map((layer) => layer.id === 'microhabitat:label'
    ? { ...layer, label: '区县边界' }
    : layer),
})))
const runtimeInitializationReady = computed(() => props.map.status.status !== 'loading')
const gisStatus = computed<MapStatusVM | null>(() => gisError.value ? {
  status: 'error',
  title: 'MapGIS 微生境底图不可用',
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
    class="micro-map-panel"
    :title="mapTitle"
    :subtitle="mapSubtitle"
    :ariaLabel="mapAriaLabel"
    :status="map.status"
    :show-ready-status="false"
    min-height="438px"
    @retry="emit('retry')"
  >
    <MapGisWebClientMicrohabitatRuntime
      :key="runtimeKey"
      ref="runtime"
      :reset-extent="resetExtent"
      :grid-collection="gridCollection"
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

    <template #legend>
      <MapLegend :legend="map.legend" />
    </template>
    <template #toolbar>
      <MapToolbar @action="handleToolAction" />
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
.micro-map-panel {
  min-width: 0;
}

.map-scale {
  position: absolute;
  z-index: 8;
  bottom: 12px;
  left: 13px;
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
</style>
