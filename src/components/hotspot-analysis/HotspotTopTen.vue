<script setup lang="ts">
import { computed } from 'vue'
import type { HotspotRegionRankVM } from '@/types/viewModels/hotspot'

const props = defineProps<{
  regions: HotspotRegionRankVM[]
}>()

const visibleRegions = computed(() => props.regions.slice(0, 3))

const emit = defineEmits<{
  selectRegion: [regionId: string]
}>()
</script>

<template>
  <section
    class="top-regions surface-card"
    data-hotspot-summary-module="top-regions"
    aria-label="区县热点暴露 Top 3"
  >
    <div class="card-heading">
      <div>
        <h2 class="card-title">区县热点暴露 Top 3</h2>
      </div>
    </div>

    <div v-if="visibleRegions.length > 0" class="ranking-list" role="list">
      <button
        v-for="(region, index) in visibleRegions"
        :key="region.regionId"
        type="button"
        class="ranking-item"
        @click="emit('selectRegion', region.regionId)"
      >
        <span class="rank" :class="`rank--${index + 1}`">{{ index + 1 }}</span>
        <span class="ranking-copy">
          <span class="area-name"><strong>{{ region.district }}</strong></span>
          <span class="ranking-meta">
            <span class="numeric hotspot-grid-count">{{ region.hotspotGridCount }} 格</span>
            <span class="numeric exposed-population">{{ region.hotspotPopulation.toLocaleString('zh-CN') }} 人</span>
          </span>
        </span>
      </button>
    </div>
    <el-empty v-else description="当前范围暂无显著热点暴露" :image-size="64" />
  </section>
</template>

<style scoped>
.top-regions {
  display: flex;
  min-height: 0;
  min-width: 0;
  flex-direction: column;
  box-sizing: border-box;
  padding: var(--space-4) var(--space-5);
}

.ranking-list {
  display: grid;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  align-content: stretch;
  margin-top: var(--space-2);
  overflow: hidden;
}

.ranking-item {
  display: grid;
  width: 100%;
  min-width: 0;
  grid-template-columns: 22px minmax(0, 1fr);
  align-items: center;
  min-height: 0;
  gap: var(--space-2);
  padding: 8px 0;
  border: 0;
  border-top: 1px solid var(--color-border-light);
  color: var(--color-text-regular);
  background: white;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.ranking-item:hover,
.ranking-item:focus-visible {
  outline: 0;
  background: var(--color-primary-pale);
  box-shadow: inset 3px 0 0 var(--color-primary);
}

.ranking-copy {
  display: grid;
  min-width: 0;
  align-content: center;
  gap: 3px;
  text-align: left;
}

.rank {
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 50%;
  color: white;
  background: #9caeaa;
  font-family: var(--font-family-numeric);
  font-size: 13px;
}

.rank--1 { background: var(--color-danger); }
.rank--2 { background: #ed8647; }
.rank--3 { background: #e5af44; }

.area-name { display: grid; min-width: 0; }
.area-name strong { overflow: hidden; color: var(--color-text-primary); font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }

.ranking-meta {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  color: var(--color-text-secondary);
}

.numeric {
  font-family: var(--font-family-numeric);
  font-size: 13px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
  white-space: nowrap;
}

.hotspot-grid-count { color: var(--color-primary-dark); font-weight: 700; }
</style>
