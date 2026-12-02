<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseMap from '@/components/map/BaseMap.vue'
import GeoJsonGridRenderer from '@/components/map/GeoJsonGridRenderer.vue'
import MapLegend from '@/components/map/MapLegend.vue'
import { formalHotspotPresentation, riskLevelPresentation } from '@/config/mapPresentation'
import type { GiStarClass } from '@/types/processedHotspot'
import type {
  DashboardMapVM,
  DashboardPoiCatalogVM,
  DashboardPoiVM,
} from '@/types/viewModels/dashboard'
import type { AsyncDataStatus, RegionId } from '@/types/viewModels/common'
import type { MapLegendVM, MockGridCellVM } from '@/types/viewModels/map'

const props = defineProps<{
  map: DashboardMapVM
  selectedGridId: string | null
  periodLabel: string
  selectedPoi?: DashboardPoiVM | null
  poiCatalog?: DashboardPoiCatalogVM | null
  poiStatus?: AsyncDataStatus
  poiMessage?: string | null
  regionId?: RegionId
}>()

const emit = defineEmits<{
  'select-grid': [gridId: string]
  'select-poi': [poi: DashboardPoiVM]
  'clear-poi': []
  'retry-poi': []
}>()

interface GridRendererHandle {
  capturePng(): Promise<Blob>
}

const renderer = ref<GridRendererHandle | null>(null)
function hotspotLabel(value: GiStarClass): string {
  if (value === 'hotspot_99' || value === 'hotspot_95') {
    return formalHotspotPresentation[value].label
  }
  if (value === 'hotspot_90') return '热点 90%'
  if (value.startsWith('coldspot_')) return '冷点'
  return '不显著'
}

const cells = computed<MockGridCellVM[]>(() => props.map.grids.map((grid) => ({
  id: grid.gridId,
  row: Number(grid.gridId.match(/^R(\d+)_C/)?.[1] ?? 1),
  column: Number(grid.gridId.match(/_C(\d+)$/)?.[1] ?? 1),
  fillColor: riskLevelPresentation[grid.riskLevel].color,
  riskLevel: grid.riskLevel,
  title: grid.gridId + ' · ' + riskLevelPresentation[grid.riskLevel].label,
  value: { label: 'Rmax', value: grid.riskValue.toFixed(3) },
  tooltip: [
    { id: 'period', label: '时期', value: props.periodLabel },
    { id: 'risk', label: '历史重建 Rmax', value: grid.riskValue.toFixed(3) },
    {
      id: 'hotspot',
      label: 'Gi* 分类',
      value: hotspotLabel(grid.gistarClass),
    },
  ],
})))

const legend = computed<MapLegendVM>(() => ({
  title: '历史重建风险等级',
  mode: 'discrete',
  items: ([1, 2, 3, 4] as const).map((level) => ({
    id: String(level),
    label: riskLevelPresentation[level].label,
    color: riskLevelPresentation[level].color,
    valueLabel: riskLevelPresentation[level].rmaxLegendLabel,
  })),
}))

function capturePng(): Promise<Blob> {
  return renderer.value?.capturePng() ?? Promise.reject(new Error('首页地图尚未就绪'))
}

function locateGrid(gridId: string): Promise<boolean> {
  return Promise.resolve(props.map.geometry.features.some((feature) => feature.id === gridId))
}

defineExpose({ capturePng, locateGrid })
</script>

<template>
  <BaseMap
    title=""
    subtitle=""
    ariaLabel="天河区历史风险重建网格地图"
    min-height="560px"
  >
    <template #header-actions>
      <div class="dashboard-map-panel__header-actions">
        <div class="dashboard-map-panel__title-column">
          <h2 class="card-title">天河区蚊媒风险网格</h2>
          <span class="map-period">{{ periodLabel }} · 历史风险重建</span>
        </div>
      </div>
    </template>

    <GeoJsonGridRenderer
      ref="renderer"
      :cells="cells"
      :geometry="map.geometry"
      :selected-grid-id="selectedGridId"
      aria-label="天河区历史重建风险网格，点击网格查看风险详情"
      @select-grid="emit('select-grid', $event)"
    />

    <template #legend><MapLegend :legend="legend" collapsible /></template>
  </BaseMap>
</template>

<style scoped>
.dashboard-map-panel__header-actions { display: flex; min-width: 0; align-items: center; }
.dashboard-map-panel__title-column { display: grid; min-width: 0; gap: 4px; }
.map-period { color: var(--color-text-secondary); font-size: 11px; }
</style>
