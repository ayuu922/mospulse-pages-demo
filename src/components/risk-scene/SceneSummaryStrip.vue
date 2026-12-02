<script setup lang="ts">
import { Aim, Location, User, Warning } from '@element-plus/icons-vue'
import type { SceneHotspotSummaryVM } from '@/types/viewModels/riskScene'
defineProps<{ summary: SceneHotspotSummaryVM; gridCount: number; selectedGridId: string | null }>()
const formatPopulation = (value:number) => value >= 10000 ? `${(value / 10000).toFixed(1)}万` : value.toLocaleString('zh-CN')
</script>
<template>
  <section class="scene-summary surface-card" aria-label="正式热点摘要">
    <div class="summary-heading"><span>SCENE SUMMARY</span><strong>当前场景摘要</strong></div>
    <div class="summary-item"><el-icon><Location /></el-icon><p><span>当前网格</span><strong>{{ gridCount }}</strong><small>格</small></p></div>
    <div class="summary-item summary-item--danger"><el-icon><Warning /></el-icon><p><span>正式热点</span><strong>{{ summary.formalHotspotCount }}</strong><small>格</small></p></div>
    <div class="summary-item"><el-icon><Aim /></el-icon><p><span>H99 / H95</span><strong>{{ summary.h99Count }} / {{ summary.h95Count }}</strong></p></div>
    <div class="summary-item"><el-icon><User /></el-icon><p><span>热点暴露人口</span><strong>{{ formatPopulation(summary.formalHotspotExposedPopulation) }}</strong></p></div>
    <div class="summary-item summary-item--selected"><el-icon><Aim /></el-icon><p><span>当前选中</span><strong>{{ selectedGridId ?? '未选择' }}</strong></p></div>
  </section>
</template>
<style scoped>
.scene-summary{display:grid;min-width:0;grid-template-columns:168px repeat(4,minmax(0,1fr)) minmax(160px,1.1fr);margin-top:var(--space-3);overflow:hidden;border-radius:var(--radius-md)}.summary-heading,.summary-item{min-width:0;padding:11px 14px;border-right:1px solid var(--color-border-light)}.summary-heading{display:flex;justify-content:center;flex-direction:column;background:var(--color-primary-pale)}.summary-heading span{color:var(--color-primary);font-size:8px;font-weight:800;letter-spacing:.14em}.summary-heading strong{margin-top:2px;font-size:14px}.summary-item{display:grid;grid-template-columns:28px minmax(0,1fr);align-items:center;gap:8px}.summary-item>.el-icon{width:28px;height:28px;border-radius:8px;color:var(--color-primary);background:var(--color-primary-pale)}.summary-item--danger>.el-icon{color:var(--color-danger);background:var(--color-danger-soft)}.summary-item span{display:block;color:var(--color-text-secondary);font-size:9px}.summary-item strong{display:inline-block;max-width:100%;margin-top:3px;overflow:hidden;color:var(--color-text-primary);font:700 17px var(--font-family-numeric);text-overflow:ellipsis;white-space:nowrap}.summary-item small{margin-left:3px;color:var(--color-text-secondary);font-size:9px}.summary-item--selected strong{color:var(--color-primary-dark);font-size:11px}@media(max-width:1300px){.scene-summary{grid-template-columns:140px repeat(4,minmax(0,1fr)) 145px}.summary-item{grid-template-columns:minmax(0,1fr)}.summary-item>.el-icon{display:none}}@media(max-width:850px){.scene-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.summary-heading{grid-column:1/-1}}
</style>
