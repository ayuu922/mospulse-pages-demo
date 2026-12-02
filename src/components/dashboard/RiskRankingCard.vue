<script setup lang="ts">
import type { DashboardDistrictRankVM } from '@/types/viewModels/dashboard'

withDefaults(defineProps<{ regions: DashboardDistrictRankVM[]; title?: string }>(), {
  title: '热点暴露区县排行',
})

function formatPopulation(value: number): string {
  return `${(value / 10_000).toFixed(2)} 万人`
}
</script>

<template>
  <section class="ranking-card">
    <div class="card-heading">
      <div>
        <h2 class="card-title">{{ title }}</h2>
      </div>
    </div>

    <ol v-if="regions.length" class="ranking-list">
      <li v-for="region in regions" :key="region.districtId">
        <span class="rank" :class="`rank--${region.rank}`">{{ region.rank }}</span>
        <span class="region-name">
          <strong>{{ region.districtName }}</strong>
          <small>{{ region.formalHotspotCount }} 个H95/H99正式热点网格</small>
        </span>
        <span class="population">
          <strong>{{ formatPopulation(region.hotspotExposedPopulation) }}</strong>
        </span>
      </li>
    </ol>
    <p v-else class="ranking-empty">当前区域暂无区县热点暴露统计。</p>

  </section>
</template>

<style scoped>
.ranking-card { display: flex; min-height: 100%; flex-direction: column; }
.ranking-list { display: grid; margin: var(--space-3) 0 0; padding: 0; list-style: none; }
.ranking-list li { display: grid; min-width: 0; min-height: 46px; grid-template-columns: 28px minmax(100px, 1fr) minmax(90px, auto); align-items: center; gap: var(--space-2); border-bottom: 1px solid var(--color-border-light); }
.rank { display: grid; width: 24px; height: 24px; place-items: center; border-radius: 50%; color: #fff; background: #a8b6b3; font-size: 11px; font-weight: 700; }
.rank--1 { background: var(--color-danger); }
.rank--2 { background: #f1884b; }
.rank--3 { background: #eab753; }
.region-name, .population { display: grid; min-width: 0; }
.region-name strong { font-size: 13px; }
.region-name small { margin-top: 2px; color: var(--color-text-secondary); font-size: 11px; }
.population { justify-items: end; text-align: right; }
.population strong { color: var(--color-danger); font-family: var(--font-family-numeric); font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; font-size: 13px; }
.ranking-empty { margin-top: auto; padding-top: var(--space-3); color: var(--color-text-secondary); font-size: 12px; }
</style>
