<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { riskLevelPresentation } from '@/config/mapPresentation'
import type { DashboardGridVM } from '@/types/viewModels/dashboard'

const props = defineProps<{
  grid: DashboardGridVM | null
  year: number
  quarter: number
  periodLabel: string
  to?: RouteLocationRaw | null
  showPriority?: boolean
}>()

const priorityLabel = computed(() => {
  const priority = props.grid?.candidatePriority
  if (priority === 'high_priority_inspection') return '高优先级核查'
  if (priority === 'priority_inspection') return '优先核查'
  if (priority === 'focused_attention') return '重点关注'
  return '常规关注'
})
</script>

<template>
  <section class="grid-summary" aria-label="当前选中网格摘要">
    <header>
      <div>
        <h2>网格风险摘要</h2>
      </div>
      <RouterLink v-if="grid && to" class="grid-summary__link" :to="to">查看该网格完整分析</RouterLink>
    </header>

    <div v-if="grid" class="grid-summary__content">
      <strong>{{ grid.gridId }}</strong>
      <span>{{ grid.districtName }} · {{ year }} Q{{ quarter }}</span>
      <dl>
        <div><dt>Rmax</dt><dd>{{ grid.riskValue.toFixed(3) }}</dd></div>
        <div><dt>风险等级</dt><dd>{{ riskLevelPresentation[grid.riskLevel].label }}</dd></div>
        <div><dt>正式热点</dt><dd>{{ grid.formalHotspot ? '是（H95/H99）' : '否' }}</dd></div>
        <div v-if="showPriority !== false"><dt>候选核查优先级</dt><dd>{{ priorityLabel }}</dd></div>
      </dl>
    </div>
    <div v-else class="grid-summary__empty">点击地图网格或使用地址定位查看摘要</div>
  </section>
</template>

<style scoped>
.grid-summary { min-width: 0; }
.grid-summary header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.grid-summary h2 { font-size: 16px; }
.grid-summary__link { flex: 0 0 auto; color: var(--color-primary); font-size: 12px; font-weight: 650; }
.grid-summary__content { display: grid; gap: 7px; margin-top: 14px; }
.grid-summary__content > strong { color: var(--color-primary-dark); font-family: var(--font-family-numeric); font-size: 17px; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; }
.grid-summary__content > span { color: var(--color-text-secondary); font-size: 11px; }
.grid-summary dl { display: grid; gap: 1px; margin: 5px 0 0; }
.grid-summary dl div { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--color-border-light); }
.grid-summary dt { color: var(--color-text-secondary); font-size: 11px; }
.grid-summary dd { margin: 0; color: var(--color-text-primary); font-size: 11px; font-weight: 700; text-align: right; }
.grid-summary__empty { display: grid; min-height: 190px; place-items: center; color: var(--color-text-secondary); font-size: 12px; text-align: center; }
</style>
