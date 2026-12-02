<script setup lang="ts">
import type { MicrohabitatDistrictComparisonItemVM } from '@/types/viewModels/microhabitat'

defineProps<{
  items: MicrohabitatDistrictComparisonItemVM[]
  district: string
}>()

function formatDifference(value: number) {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`
}
</script>

<template>
  <section class="comparison-card surface-card">
    <div class="card-heading comparison-heading">
      <div>
        <h2 class="card-title">网格与{{ district }}均值对比</h2>
      </div>
    </div>

    <div class="comparison-table" role="table" aria-label="网格与区县微生境均值对比">
      <div class="comparison-header" role="row"><span>微生境类别</span><span>当前网格</span><span>区县均值</span><span>差值</span></div>
      <div v-for="item in items" :key="item.key" class="comparison-row" role="row">
        <strong>{{ item.label }}</strong>
        <span class="numeric">{{ item.gridValue.toFixed(2) }}%</span>
        <span class="numeric muted">{{ item.districtMean.toFixed(2) }}%</span>
        <em :class="{ negative: item.difference < 0 }">{{ formatDifference(item.difference) }} 个百分点</em>
      </div>
    </div>
  </section>
</template>

<style scoped>
.comparison-card { min-width: 0; padding: var(--space-5); border-radius: var(--radius-md); }
.comparison-heading { align-items: center; }
.comparison-table { min-width: 0; margin-top: var(--space-3); overflow: hidden; border: 1px solid var(--color-border-light); border-radius: var(--radius-sm); }
.comparison-header,
.comparison-row { display: grid; min-width: 0; grid-template-columns: minmax(110px, 1.2fr) repeat(3, minmax(90px, 1fr)); align-items: center; gap: 12px; padding: 0 13px; }
.comparison-header { min-height: 32px; color: var(--color-text-secondary); background: #f4f8f6; font-size: 12px; }
.comparison-row { min-height: 34px; border-top: 1px solid var(--color-border-light); }
.comparison-row strong { color: var(--color-text-primary); font-size: 12px; }
.numeric,
.comparison-row em { color: var(--color-text-primary); font-family: var(--font-family-numeric); font-size: 12px; font-style: normal; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; }
.muted { color: var(--color-text-secondary); }
.comparison-row em { color: #b4524b; }
.comparison-row em.negative { color: #16806d; }

@media (max-width: 680px) {
  .comparison-header,
  .comparison-row { grid-template-columns: minmax(100px, 1.2fr) repeat(2, minmax(72px, 1fr)); gap: 7px; padding: 0 8px; }
  .comparison-header > :last-child,
  .comparison-row > :last-child { display: none; }
}
</style>
