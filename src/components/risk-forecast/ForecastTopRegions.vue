<script setup lang="ts">
import { computed } from 'vue'
import type { RiskTopRegionVM } from '@/types/viewModels/riskForecast'

const props = defineProps<{
  regions: RiskTopRegionVM[]
  title: string
}>()

const maximumRisk = computed(() =>
  Math.max(...props.regions.map((region) => region.averageRmax), 1),
)

function getBarWidth(averageRmax: number) {
  return `${Math.max(8, (averageRmax / maximumRisk.value) * 100)}%`
}
</script>

<template>
  <section class="top-regions surface-card">
    <h2 class="card-title">{{ title }}</h2>
    <ol>
      <li v-for="region in regions" :key="region.name">
        <span :class="`rank rank--${region.rank}`">{{ region.rank }}</span>
        <strong>{{ region.name }}</strong>
        <div><i :style="{ width: getBarWidth(region.averageRmax) }"></i></div>
        <span class="region-value">{{ region.averageRmax.toFixed(2) }}</span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.top-regions {
  min-width: 0;
  padding: var(--space-5);
  border-radius: var(--radius-md);
}

.top-regions ol {
  display: grid;
  margin: var(--space-3) 0 0;
  padding: 0;
  list-style: none;
}

.top-regions li {
  display: grid;
  min-width: 0;
  grid-template-columns: 26px minmax(96px, 0.8fr) minmax(42px, 1fr) 52px;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  border-bottom: 1px solid var(--color-border-light);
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
  font-size: 14px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
}

.rank--1 { background: var(--color-danger); }
.rank--2 { background: #ed8647; }
.rank--3 { background: #e5af44; }

.top-regions li > strong {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: 14px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.top-regions li > div {
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: #edf2f0;
}

.top-regions li > div i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--color-warning), var(--color-danger));
}

.region-value {
  font-family: var(--font-family-numeric);
  font-size: 14px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: 'lnum' 1, 'tnum' 1;
  white-space: nowrap;
}

.region-value {
  color: var(--color-text-primary);
}

</style>
