<script setup lang="ts">
import { computed } from 'vue'
import type { RegionId } from '@/types/viewModels/common'
import type { DashboardPoiCatalogVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import { dashboardPoiDisplayName } from '@/utils/dashboardPoiSearch'

const props = defineProps<{
  poi: DashboardPoiVM | null
  catalog?: DashboardPoiCatalogVM | null
  regionId?: RegionId
}>()

const typeLabels = { school: '学校', hospital: '医院', market: '市场' } as const
const counts = computed(() => {
  if (!props.catalog) return null
  return props.regionId && props.catalog.districtTypeCounts[props.regionId]
    ? props.catalog.districtTypeCounts[props.regionId]
    : props.catalog.typeCounts
})
</script>

<template>
  <section v-if="poi" class="dashboard-poi-summary" data-poi-summary aria-label="已选正式 POI">
    <div class="dashboard-poi-summary__title">{{ dashboardPoiDisplayName(poi) }}</div>
    <div class="dashboard-poi-summary__meta">
      <span>{{ typeLabels[poi.poiType] }}</span>
      <span>{{ poi.districtName }}</span>
      <span>网格 {{ poi.gridId }}</span>
    </div>
  </section>
  <section v-if="counts" class="dashboard-poi-summary__counts" data-poi-counts aria-label="当前 POI 统计">
    <span>学校 {{ counts.school.toLocaleString('zh-CN') }}</span>
    <span>医院 {{ counts.hospital.toLocaleString('zh-CN') }}</span>
    <span>市场 {{ counts.market.toLocaleString('zh-CN') }}</span>
  </section>
</template>

<style scoped>
.dashboard-poi-summary { display: grid; gap: 4px; }
.dashboard-poi-summary__title { color: var(--color-text-primary); font-size: 13px; font-weight: 700; }
.dashboard-poi-summary__meta { display: flex; flex-wrap: wrap; gap: 8px; color: var(--color-text-secondary); font-size: 11px; }
.dashboard-poi-summary__counts { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 0 0; border-top: 1px solid var(--color-border-light); color: var(--color-text-secondary); font-size: 11px; }
</style>
