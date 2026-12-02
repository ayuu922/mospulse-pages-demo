<script setup lang="ts">
/** 正式场景控制只管理可视化图层和高度倍率，不改变任何风险或热点事实。 */
import { computed } from 'vue'
import type { SceneLayerVisibilityVM, ScenePoiTypeVM } from '@/types/viewModels/riskScene'

const props = defineProps<{ controls: SceneLayerVisibilityVM; heightMultiplier: number }>()
const emit = defineEmits<{
  'update:controls': [controls: SceneLayerVisibilityVM]
  'update:heightMultiplier': [value: number]
}>()

function patch(patchValue: Partial<SceneLayerVisibilityVM>) {
  emit('update:controls', { ...props.controls, ...patchValue })
}
function togglePoiType(type: ScenePoiTypeVM, value: boolean) {
  patch({ poiTypes: { ...props.controls.poiTypes, [type]: value } })
}
const grids = computed({ get: () => props.controls.grids, set: (value) => patch({ grids: value }) })
const hotspots = computed({ get: () => props.controls.hotspots, set: (value) => patch({ hotspots: value }) })
const districts = computed({ get: () => props.controls.districts, set: (value) => patch({ districts: value }) })
const pois = computed({ get: () => props.controls.pois, set: (value) => patch({ pois: value }) })
</script>

<template>
  <section class="scene-control surface-card">
    <div class="card-heading">
      <div><h2 class="card-title">场景控制</h2><p class="card-subtitle">正式图层与视觉表达</p></div>
      <span class="control-status"><i></i>MapGIS渲染</span>
    </div>
    <div class="layer-switches">
      <label><span>风险网格</span><el-switch v-model="grids" size="small" /></label>
      <label><span>H95 / H99正式热点</span><el-switch v-model="hotspots" size="small" /></label>
      <label><span>行政区边界</span><el-switch v-model="districts" size="small" /></label>
      <label><span>学校 / 医院 / 市场</span><el-switch v-model="pois" size="small" /></label>
    </div>
    <div v-if="pois" class="poi-types" aria-label="重点场所类型显隐">
      <el-checkbox :model-value="controls.poiTypes.school" @update:model-value="togglePoiType('school', Boolean($event))">学校</el-checkbox>
      <el-checkbox :model-value="controls.poiTypes.hospital" @update:model-value="togglePoiType('hospital', Boolean($event))">医院</el-checkbox>
      <el-checkbox :model-value="controls.poiTypes.market" @update:model-value="togglePoiType('market', Boolean($event))">市场</el-checkbox>
    </div>
    <div class="height-control">
      <div><span>风险场高度倍率</span><strong>{{ heightMultiplier.toFixed(1) }}×</strong></div>
      <el-slider :model-value="heightMultiplier" :min="0.5" :max="2" :step="0.5" :show-tooltip="false" @update:model-value="emit('update:heightMultiplier', Number($event))" />
      <small>仅调整2.5D视觉高度，不改变Rmax与风险等级。</small>
    </div>
  </section>
</template>

<style scoped>
.scene-control { padding: var(--space-4); border-radius: var(--radius-md); }
.control-status { display:inline-flex;align-items:center;gap:5px;color:var(--color-primary);font-size:9px;white-space:nowrap; }
.control-status i { width:6px;height:6px;border-radius:50%;background:var(--color-primary);box-shadow:0 0 0 3px rgba(8,127,114,.1); }
.layer-switches { margin-top:var(--space-3);border-top:1px solid var(--color-border-light); }
.layer-switches label { display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:38px;border-bottom:1px solid var(--color-border-light);color:var(--color-text-regular);font-size:11px; }
.poi-types { display:flex;flex-wrap:wrap;gap:2px 12px;padding:8px 0;border-bottom:1px solid var(--color-border-light); }
.poi-types :deep(.el-checkbox) { margin-right:0;font-size:10px; }
.height-control { margin-top:var(--space-3); }
.height-control > div { display:flex;justify-content:space-between;color:var(--color-text-regular);font-size:11px; }
.height-control strong { color:var(--color-primary-dark);font-family:var(--font-family-numeric); }
.height-control :deep(.el-slider) { --el-slider-main-bg-color:var(--color-primary);margin:5px 0; }
.height-control small { display:block;color:var(--color-text-secondary);font-size:9px;line-height:1.5; }
</style>
