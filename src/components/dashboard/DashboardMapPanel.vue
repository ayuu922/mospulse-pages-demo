<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseMap from '@/components/map/BaseMap.vue'
import MapLegend from '@/components/map/MapLegend.vue'
import MapToolbar from '@/components/map/MapToolbar.vue'
import DashboardPoiSearch from './DashboardPoiSearch.vue'
import MapGisDashboardRuntime from './MapGisDashboardRuntime.vue'
import { riskLevelPresentation } from '@/config/mapPresentation'
import type {
  DashboardMapVM,
  DashboardPoiCatalogVM,
  DashboardPoiVM,
} from '@/types/viewModels/dashboard'
import type { AsyncDataStatus, RegionId } from '@/types/viewModels/common'
import type { MapLegendVM, MapToolAction } from '@/types/viewModels/map'
import { createDashboardRuntimeGridCollection } from '@/map/mapGisDashboardRuntimeModel'
import type { MapGisWebClientExtent } from '@/map/mapGisDashboardRuntime'

const props = withDefaults(
  defineProps<{
    map: DashboardMapVM
    selectedGridId: string | null
    selectedPoi?: DashboardPoiVM | null
    periodLabel: string
    poiCatalog?: DashboardPoiCatalogVM | null
    poiStatus?: AsyncDataStatus
    poiMessage?: string | null
    regionId?: RegionId
  }>(),
  { poiCatalog: null, poiStatus: 'idle', poiMessage: null, regionId: 'guangzhou' },
)

const emit = defineEmits<{
  'select-grid': [gridId: string]
  'select-poi': [poi: DashboardPoiVM]
  'clear-poi': []
  'retry-poi': []
}>()

interface DashboardMapPanelExposed {
  capturePng(): Promise<Blob>
  locateGrid(gridId: string): Promise<boolean>
}

interface DashboardMapPanelRuntimeHandle extends DashboardMapPanelExposed {
  applyMapTool(action: MapToolAction): Promise<void>
}

const runtime = ref<DashboardMapPanelRuntimeHandle | null>(null)
const mode = 'risk-level' as const
const collection = computed(() => createDashboardRuntimeGridCollection(props.map))
const resetExtent = computed<MapGisWebClientExtent>(() => {
  const coordinates: Array<[number, number]> = []
  props.map.geometry.features.forEach((feature) => {
    if (feature.geometry.type === 'Polygon') feature.geometry.coordinates.forEach((ring) => ring.forEach((coordinate) => coordinates.push(coordinate)))
    else feature.geometry.coordinates.forEach((polygon) => polygon.forEach((ring) => ring.forEach((coordinate) => coordinates.push(coordinate))))
  })
  const valid = coordinates.filter(([longitude, latitude]) => Number.isFinite(longitude) && Number.isFinite(latitude))
  if (valid.length === 0) return { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }
  return {
    xmin: Math.min(...valid.map(([longitude]) => longitude)),
    ymin: Math.min(...valid.map(([, latitude]) => latitude)),
    xmax: Math.max(...valid.map(([longitude]) => longitude)),
    ymax: Math.max(...valid.map(([, latitude]) => latitude)),
  }
})

const legend = computed<MapLegendVM>(() => ({
    title: '风险等级',
    mode: 'discrete',
    items: ([1, 2, 3, 4] as const).map((level) => ({
      id: `${level}`,
      label: riskLevelPresentation[level].label,
      color: riskLevelPresentation[level].color,
      valueLabel: riskLevelPresentation[level].rmaxLegendLabel,
    })),
  }))

function handleMapTool(action: MapToolAction): void {
  const handle = runtime.value
  if (!handle) return
  void handle.applyMapTool?.(action)
}

function handleRuntimeGrid(gridId: string): void {
  emit('select-grid', gridId)
  if (props.selectedPoi?.gridId !== gridId) emit('clear-poi')
}

function capturePng(): Promise<Blob> {
  return runtime.value?.capturePng() ?? Promise.reject(new Error('首页地图尚未就绪'))
}

function locateGrid(gridId: string): Promise<boolean> {
  return runtime.value?.locateGrid(gridId) ?? Promise.reject(new Error('首页地图尚未就绪'))
}

defineExpose<DashboardMapPanelExposed>({ capturePng, locateGrid })
</script>

<template>
  <BaseMap
    title=""
    subtitle=""
    ariaLabel="广州正式风险网格地图"
    min-height="560px"
  >
    <template #header-actions>
      <div
        class="dashboard-map-panel__header-actions dashboard-map-panel__header-actions--two-columns"
        data-dashboard-map-header-actions
        data-dashboard-map-header-layout="two-columns"
      >
        <div class="dashboard-map-panel__title-column" data-dashboard-map-title-column>
          <h2 class="card-title">城市蚊媒风险网格</h2>
        </div>
        <div class="dashboard-map-panel__search-column" data-dashboard-map-search-column>
          <DashboardPoiSearch
            :catalog="poiCatalog"
            :status="poiStatus"
            :message="poiMessage"
            :region-id="regionId"
            @select="emit('select-poi', $event)"
            @clear="emit('clear-poi')"
            @retry="emit('retry-poi')"
          />
        </div>
      </div>
    </template>

    <MapGisDashboardRuntime
      ref="runtime"
      :reset-extent="resetExtent"
      :collection="collection"
      :mode="mode"
      :selected-grid-id="selectedGridId"
      :selected-poi="selectedPoi ?? null"
      @select-grid="handleRuntimeGrid"
    />
    <template #legend><MapLegend :legend="legend" collapsible /></template>
    <template #toolbar><MapToolbar @action="handleMapTool" /></template>
  </BaseMap>
</template>

<style scoped>
.dashboard-map-panel__header-actions { display: grid; width: 100%; min-width: 0; flex: 1 1 100%; grid-template-columns: minmax(190px, .8fr) minmax(300px, 1.6fr); align-items: center; gap: 14px; }
.dashboard-map-panel__title-column,
.dashboard-map-panel__search-column { min-width: 0; }
.dashboard-map-panel__title-column .card-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dashboard-map-panel__search-column { position: relative; z-index: 12; width: 100%; }
.dashboard-map-panel__search-column :deep(.dashboard-poi-search) { min-width: 0; }
@media (max-width: 1080px) {
  .dashboard-map-panel__header-actions { grid-template-columns: minmax(0, 1fr); }
  .dashboard-map-panel__title-column,
  .dashboard-map-panel__search-column { grid-column: 1; }
}
@media (max-width: 680px) {
  .dashboard-map-panel__header-actions { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .dashboard-map-panel__title-column,
  .dashboard-map-panel__search-column { grid-column: 1; width: 100%; }
}
</style>
