<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { AsyncDataStatus, RegionId } from '@/types/viewModels/common'
import type { DashboardPoiCatalogVM, DashboardPoiVM } from '@/types/viewModels/dashboard'
import {
  createDashboardPoiSearchIndex,
  dashboardPoiDisplayName,
  searchDashboardPoi,
  type DashboardPoiSearchIndex,
} from '@/utils/dashboardPoiSearch'

const props = defineProps<{
  catalog: DashboardPoiCatalogVM | null
  status: AsyncDataStatus
  message: string | null
  regionId: RegionId
}>()

const emit = defineEmits<{
  select: [poi: DashboardPoiVM]
  clear: []
  retry: []
}>()

const query = ref('')
const results = ref<DashboardPoiVM[]>([])
const activeIndex = ref(-1)
const searchIndex = shallowRef<DashboardPoiSearchIndex | null>(null)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

watch(() => props.catalog, (catalog) => {
  searchIndex.value = catalog ? createDashboardPoiSearchIndex(catalog) : null
  results.value = []
  activeIndex.value = -1
  scheduleSearch()
}, { immediate: true })

watch([() => props.regionId, () => props.status], () => {
  results.value = []
  activeIndex.value = -1
  scheduleSearch()
})

function clearDebounce(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

function scheduleSearch(): void {
  clearDebounce()
  if (props.status !== 'ready' || !searchIndex.value || !query.value.trim()) {
    results.value = []
    activeIndex.value = -1
    return
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null
    if (searchIndex.value && props.status === 'ready') {
      results.value = searchDashboardPoi(searchIndex.value, query.value, props.regionId)
      activeIndex.value = -1
    }
  }, 120)
}

function handleInput(): void {
  if (!query.value.trim()) {
    clearDebounce()
    results.value = []
    activeIndex.value = -1
    emit('clear')
    return
  }
  scheduleSearch()
}

function selectPoi(poi: DashboardPoiVM): void {
  query.value = dashboardPoiDisplayName(poi)
  results.value = []
  activeIndex.value = -1
  emit('select', poi)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (results.value.length > 0) activeIndex.value = Math.min(activeIndex.value + 1, results.value.length - 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = Math.max(activeIndex.value - 1, -1)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const poi = results.value[activeIndex.value]
    if (poi) selectPoi(poi)
  } else if (event.key === 'Escape') {
    results.value = []
    activeIndex.value = -1
  }
}

function clearSearch(): void {
  query.value = ''
  clearDebounce()
  results.value = []
  activeIndex.value = -1
  emit('clear')
}

onBeforeUnmount(clearDebounce)
</script>

<template>
  <div class="dashboard-poi-search" data-poi-search>
    <div class="dashboard-poi-search__row">
      <label for="dashboard-poi-search-input">POI 搜索</label>
      <div v-if="status === 'ready'" class="dashboard-poi-search__input-wrap">
        <input
          id="dashboard-poi-search-input"
          v-model="query"
          data-poi-search-input
          role="combobox"
          type="search"
          autocomplete="off"
          placeholder="搜索学校、医院、市场或区县"
          :aria-expanded="results.length > 0"
          aria-controls="dashboard-poi-results"
          :aria-activedescendant="activeIndex >= 0 ? `dashboard-poi-result-${results[activeIndex]?.poiId}` : undefined"
          @input="handleInput"
          @keydown="handleKeydown"
        >
        <button v-if="query" type="button" data-poi-clear aria-label="清空 POI 搜索" @click="clearSearch">清空</button>
      </div>
    </div>
    <p v-if="status === 'loading'" data-poi-state="loading">正在加载场所目录…</p>
    <div v-else-if="status === 'error' || status === 'offline'" data-poi-state="error">
      <p>{{ message || '场所目录加载失败' }}</p>
      <button type="button" data-poi-retry @click="emit('retry')">重试</button>
    </div>
    <p v-else-if="status === 'empty'" data-poi-state="empty">暂无场所数据</p>
    <template v-else-if="status === 'ready'">
      <ul v-if="results.length > 0" id="dashboard-poi-results" role="listbox" class="dashboard-poi-search__results">
        <li v-for="(poi, index) in results" :key="poi.poiId">
          <button
            :id="`dashboard-poi-result-${poi.poiId}`"
            type="button"
            role="option"
            data-poi-result
            :aria-selected="index === activeIndex"
            @click="selectPoi(poi)"
          >
            <span>{{ dashboardPoiDisplayName(poi) }}</span>
            <small>{{ poi.districtName }} · {{ poi.gridId }}</small>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.dashboard-poi-search { position: relative; min-width: 240px; }
.dashboard-poi-search__row { display: flex; min-width: 0; align-items: center; gap: 10px; }
.dashboard-poi-search label { flex: 0 0 auto; color: var(--color-text-secondary); font-size: 12px; font-weight: 650; white-space: nowrap; }
.dashboard-poi-search__input-wrap { display: flex; min-width: 0; flex: 1 1 auto; align-items: center; gap: 6px; }
.dashboard-poi-search input { min-width: 0; flex: 1; padding: 8px 10px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); font-size: 12px; }
.dashboard-poi-search button { padding: 6px 8px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: white; color: var(--color-text-secondary); cursor: pointer; }
.dashboard-poi-search__results { position: absolute; z-index: 20; top: calc(100% + 4px); right: 0; left: 0; max-height: 220px; margin: 0; padding: 0; overflow: auto; border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: white; box-shadow: var(--shadow-card); list-style: none; }
.dashboard-poi-search__results button { display: grid; width: 100%; gap: 3px; padding: 8px 10px; border: 0; border-bottom: 1px solid var(--color-border); border-radius: 0; text-align: left; }
.dashboard-poi-search__results button:hover, .dashboard-poi-search__results button[aria-selected="true"] { background: #eef5f3; }
.dashboard-poi-search__results small { color: var(--color-text-secondary); font-size: 11px; }
.dashboard-poi-search p { margin: 0; color: var(--color-text-secondary); font-size: 11px; }
</style>
