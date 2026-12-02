<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseMap from '@/components/map/BaseMap.vue'
import LayerPanel from '@/components/map/LayerPanel.vue'
import MapLegend from '@/components/map/MapLegend.vue'
import MapStatus from '@/components/map/MapStatus.vue'
import MapToolbar from '@/components/map/MapToolbar.vue'
import MapGisWebClientRiskRuntime from './MapGisWebClientRiskRuntime.vue'
import { resolveRiskOperationalLayerGroups } from '@/config/mapGisRuntime'
import {
  createRiskForecastGridCollection,
  createRiskHotspotCollection,
  createScenePoiCollection,
} from '@/map/mapGisRiskRuntimeModel'
import type { MapScaleReadout } from '@/map/mapGisWebClientScale'
import type { MapGisWebClientExtent } from '@/map/mapGisWebClientRuntime'
import type { RiskDataModeVM } from '@/types/viewModels/riskForecast'
import type { MapStatusVM, MapToolAction, MapToolVM, MapViewModel } from '@/types/viewModels/map'
import type {
  RiskScenePageVM,
  SceneDistrictBoundaryCollectionVM,
} from '@/types/viewModels/riskScene'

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
    dataMode: RiskDataModeVM
    selectedGridId: string | null
    gisContext?: RiskScenePageVM | null
    layerVisibility?: Readonly<Record<string, boolean>>
    auxiliaryStatus?: MapStatusVM | null
  }>(),
  {
    gisContext: null,
    layerVisibility: () => ({}),
    auxiliaryStatus: null,
  },
)

const emit = defineEmits<{
  'select-grid': [gridId: string]
  'toggle-layer': [payload: LayerTogglePayload]
  'change-layer-opacity': [payload: LayerOpacityPayload]
  retry: []
}>()

const runtime = ref<InstanceType<typeof MapGisWebClientRiskRuntime> | null>(null)
const scale = ref<MapScaleReadout | null>(null)
const toolbarTools: MapToolVM[] = [
  { id: 'reset', label: '复位' },
]
const operationalLayerGroups = computed(() =>
  resolveRiskOperationalLayerGroups(props.layerVisibility),
)
const emptyDistrictBoundaries: SceneDistrictBoundaryCollectionVM = {
  type: 'FeatureCollection',
  features: [],
}
const districtBoundaries = computed(
  () => props.gisContext?.districtBoundaries ?? emptyDistrictBoundaries,
)
const districtVisible = computed(
  () => props.layerVisibility['risk:districts'] ?? true,
)
const gridVisible = computed(
  () => props.layerVisibility['risk:grid'] ?? true,
)
const hotspotVisible = computed(
  () => props.layerVisibility['risk:hotspots'] ?? true,
)
const poiVisible = computed(
  () => props.layerVisibility['risk:pois'] ?? true,
)
const riskGridCollection = computed(() =>
  createRiskForecastGridCollection(props.map, props.dataMode, props.gisContext),
)
const hotspotCollection = computed(() =>
  createRiskHotspotCollection(riskGridCollection.value),
)
const poiCollection = computed(() =>
  createScenePoiCollection(props.gisContext?.pois ?? []),
)
const runtimeInitializationReady = computed(() => (
  Boolean(props.gisContext)
  || ['empty', 'error', 'offline'].includes(props.auxiliaryStatus?.status ?? 'idle')
))

const guangzhouExtent: MapGisWebClientExtent = {
  xmin: 112.9,
  ymin: 22.5,
  xmax: 114.1,
  ymax: 23.9,
}

function visitCoordinates(value: unknown, visit: (longitude: number, latitude: number) => void) {
  if (!Array.isArray(value)) return
  if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
    visit(value[0], value[1])
    return
  }
  value.forEach((item) => visitCoordinates(item, visit))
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
const mapAriaLabel = computed(() =>
  props.dataMode === 'monitoring'
    ? '真实网格监测风险地图'
    : props.dataMode === 'historical-reconstruction'
      ? '历史风险重建网格地图'
      : '2026风险展望网格地图',
)
/**
 * Toolbar 仍只发出抽象动作；相机操作全部转交当前唯一 MapGIS Map 实例。
 * 复位只调用 fitBounds，不触碰 Route Context 或 Pinia 中的业务选择。
 */
function handleToolAction(action: MapToolAction) {
  if (action === 'reset') runtime.value?.resetView()
}
</script>

<template>
  <BaseMap
    class="forecast-map-panel"
    :ariaLabel="mapAriaLabel"
    :status="map.status"
    :show-ready-status="false"
    min-height="560px"
    @retry="emit('retry')"
  >
    <MapGisWebClientRiskRuntime
      ref="runtime"
      :reset-extent="resetExtent"
      :aria-label="mapAriaLabel"
      :grid-collection="riskGridCollection"
      :grid-visible="gridVisible"
      :hotspot-collection="hotspotCollection"
      :hotspot-visible="hotspotVisible"
      :poi-collection="poiCollection"
      :poi-visible="poiVisible"
      :selected-grid-id="selectedGridId"
      :district-boundaries="districtBoundaries"
      :district-visible="districtVisible"
      :initialization-ready="runtimeInitializationReady"
      @select-grid="emit('select-grid', $event)"
      @scale-change="scale = $event"
    />

    <template #legend>
      <MapLegend :legend="map.legend" />
    </template>
    <template #toolbar>
      <MapToolbar :tools="toolbarTools" @action="handleToolAction" />
    </template>
    <template #layers>
      <LayerPanel
        :groups="operationalLayerGroups"
        initial-collapsed
        @toggle-layer="emit('toggle-layer', $event)"
        @change-opacity="emit('change-layer-opacity', $event)"
      />
    </template>
    <template #overlay>
      <MapStatus
        v-if="auxiliaryStatus && auxiliaryStatus.status !== 'ready'"
        :status="auxiliaryStatus"
        :blocking="false"
        @retry="emit('retry')"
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
.forecast-map-panel {
  min-width: 0;
}

.forecast-map-panel :deep(.mapgis-risk-runtime) {
  min-height: 100%;
  border-radius: 0;
}

.map-scale {
  position: absolute;
  z-index: 8;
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

</style>
