<script setup lang="ts">
import type { QuarterNumber } from '@/types/viewModels/common'
import type { HotspotMicrohabitatComparisonItemVM } from '@/types/viewModels/microhabitat'

defineProps<{
  items: HotspotMicrohabitatComparisonItemVM[]
  year: number
  quarter: QuarterNumber
  years: number[]
}>()

const emit = defineEmits<{
  'update:year': [year: number]
  'update:quarter': [quarter: QuarterNumber]
}>()

const quarters: QuarterNumber[] = [1, 2, 3, 4]

function updateYear(value: unknown) {
  emit('update:year', Number(value))
}

function updateQuarter(value: unknown) {
  emit('update:quarter', Number(value) as QuarterNumber)
}
</script>

<template>
  <section class="hotspot-card surface-card">
    <div class="card-heading hotspot-heading">
      <div>
        <h2 class="card-title">历史热点微生境比较</h2>
      </div>
      <div class="period-controls">
        <el-select :model-value="year" aria-label="选择历史热点年份" @update:model-value="updateYear">
          <el-option v-for="option in years" :key="option" :label="`${option}年`" :value="option" />
        </el-select>
        <el-select :model-value="quarter" aria-label="选择历史热点季度" @update:model-value="updateQuarter">
          <el-option v-for="option in quarters" :key="option" :label="`Q${option}`" :value="option" />
        </el-select>
      </div>
    </div>

    <div class="comparison-table" role="table" aria-label="历史热点与非热点微生境比较">
      <div class="comparison-header" role="row"><span>微生境类别</span><span>热点均值</span><span>非热点均值</span><span>差值</span></div>
      <div v-for="item in items" :key="item.key" class="comparison-row" role="row">
        <strong>{{ item.label }}</strong>
        <span>{{ item.hotspotMean.toFixed(2) }}%</span>
        <span>{{ item.nonHotspotMean.toFixed(2) }}%</span>
        <em :class="{ negative: item.difference < 0 }">{{ item.difference > 0 ? '+' : '' }}{{ item.difference.toFixed(2) }} 个百分点</em>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hotspot-card { min-width: 0; padding: var(--space-5); border-radius: var(--radius-md); }
.hotspot-heading { align-items: center; }
.period-controls { display: flex; gap: 7px; }
.period-controls .el-select { width: 100px; }
.comparison-table { min-width: 0; margin-top: var(--space-3); overflow: hidden; border: 1px solid var(--color-border-light); border-radius: var(--radius-sm); }
.comparison-header,
.comparison-row { display: grid; min-width: 0; grid-template-columns: minmax(120px, 1.2fr) repeat(3, minmax(90px, 1fr)); align-items: center; gap: 12px; padding: 0 13px; }
.comparison-header { min-height: 32px; color: var(--color-text-secondary); background: #f4f8f6; font-size: 12px; }
.comparison-row { min-height: 34px; border-top: 1px solid var(--color-border-light); }
.comparison-row strong { color: var(--color-text-primary); font-size: 12px; }
.comparison-row span,
.comparison-row em { color: var(--color-text-primary); font-family: var(--font-family-numeric); font-size: 12px; font-style: normal; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; }
.comparison-row em { color: #b4524b; }
.comparison-row em.negative { color: #16806d; }
@media (max-width: 680px) {
  .hotspot-heading { align-items: flex-start; flex-direction: column; }
  .comparison-header,
  .comparison-row { grid-template-columns: minmax(100px, 1.2fr) repeat(2, minmax(72px, 1fr)); gap: 7px; padding: 0 8px; }
  .comparison-header > :last-child,
  .comparison-row > :last-child { display: none; }
}
</style>
