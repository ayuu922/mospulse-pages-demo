<script setup lang="ts">
import { Location } from '@element-plus/icons-vue'
import { riskLevelPresentation } from '@/config/mapPresentation'
import type { SceneGridVM, SceneSemanticsVM } from '@/types/viewModels/riskScene'
import type { QuarterNumber } from '@/types/viewModels/common'
defineProps<{ grid: SceneGridVM | null; year: number; quarter: QuarterNumber; semantics: SceneSemanticsVM | null }>()
const hotspotLabels: Record<string, string> = { hotspot_99: 'H99正式热点', hotspot_95: 'H95正式热点', hotspot_90: 'H90展示级', not_significant: '不显著', coldspot_90: 'C90冷点', coldspot_95: 'C95冷点', coldspot_99: 'C99冷点' }
</script>
<template>
  <section class="grid-detail surface-card">
    <div class="card-heading"><div><h2 class="card-title">选中网格详情</h2><p class="card-subtitle">正式风险、热点与候选核查信息</p></div><el-icon class="detail-icon"><Location /></el-icon></div>
    <template v-if="grid">
      <div class="grid-identity"><div><span>网格编号</span><strong>{{ grid.gridId }}</strong></div><em :style="{ '--level-color': riskLevelPresentation[grid.riskLevel].color }">{{ riskLevelPresentation[grid.riskLevel].label }}</em></div>
      <dl class="detail-list">
        <div><dt>行政区</dt><dd>{{ grid.districtName }}</dd></div>
        <div><dt>时间</dt><dd>{{ year }} Q{{ quarter }}</dd></div>
        <div><dt>Rmax</dt><dd class="numeric">{{ grid.riskValue.toFixed(3) }}</dd></div>
        <div><dt>正式热点</dt><dd>{{ grid.formalHotspot ? '是' : '否' }}</dd></div>
        <div><dt>Gi*</dt><dd>{{ hotspotLabels[grid.gistarClass] ?? grid.gistarClass }}</dd></div>
        <div><dt>LISA</dt><dd>{{ grid.lisaCluster }}</dd></div>
        <div><dt>候选核查优先级</dt><dd>{{ grid.candidatePriority.label }}</dd></div>
      </dl>
      <p class="priority-note">候选核查优先级用于辅助现场核查排序，不代表官方疾控处置等级。</p>
      <p v-if="semantics" class="source-note">{{ semantics.sourceNote }}</p>
    </template>
    <div v-else class="detail-empty">点击地图网格查看正式属性</div>
  </section>
</template>
<style scoped>
.grid-detail{padding:var(--space-4);border-radius:var(--radius-md);min-width:0}.detail-icon{width:30px;height:30px;border-radius:8px;color:var(--color-primary);background:var(--color-primary-pale)}
.grid-identity{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin-top:var(--space-3);padding:10px 11px;border:1px solid #dceae5;border-radius:var(--radius-sm);background:linear-gradient(135deg,#f1faf7,#fbfdfb)}.grid-identity span{display:block;color:var(--color-text-secondary);font-size:9px}.grid-identity strong{font:600 12px var(--font-family-numeric)}.grid-identity em{padding:3px 7px;border:1px solid color-mix(in srgb,var(--level-color) 55%,white);border-radius:999px;color:var(--level-color);font-size:8px;font-style:normal;white-space:nowrap}
.detail-list{margin:9px 0 0}.detail-list>div{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:29px;border-bottom:1px dashed var(--color-border-light)}dt{color:var(--color-text-secondary);font-size:9px}dd{max-width:62%;margin:0;overflow-wrap:anywhere;color:var(--color-text-regular);font-size:10px;text-align:right}.numeric{color:var(--color-danger);font:700 14px var(--font-family-numeric)}.priority-note,.source-note{margin-top:9px;padding:8px;border-radius:6px;color:var(--color-text-secondary);background:#f5f9f7;font-size:9px;line-height:1.55}.source-note{background:var(--color-primary-pale)}.detail-empty{display:grid;min-height:180px;place-items:center;color:var(--color-text-secondary);font-size:11px}
</style>
