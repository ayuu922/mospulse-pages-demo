<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DecisionDistrictSummaryVM, DecisionGridVM, DecisionTopGridVM } from '@/types/viewModels/aiDecision'

const props = defineProps<{
  summary: DecisionDistrictSummaryVM
  selectedGrid: DecisionGridVM | null
  topGrids: DecisionTopGridVM[]
}>()
const emit = defineEmits<{ selectGrid: [gridId: string] }>()
const activeTab = ref('recommendations')
const priorityClass = computed(() => props.selectedGrid ? `priority--${props.selectedGrid.priority.key}` : '')
const priorityMeaningByKey: Record<string, string> = {
  routine_attention: '按常规节奏安排后续关注。',
  focused_attention: '建议优先安排后续核查。',
  priority_inspection: '建议优先安排现场核查。',
  high_priority_inspection: '优先安排现场核查。',
}
const displayPriorityMeaning = computed(() => {
  const priority = props.selectedGrid?.priority
  return priorityMeaningByKey[priority?.key ?? ''] ?? '根据当前风险与空间证据安排后续核查。'
})
const evidenceSourceLabels: Record<string, string> = {
  historical_reconstruction: '历史风险数据',
  future_outlook: '风险展望数据',
  hotspot_gistar_grid_quarter: '热点统计',
  hotspot_lisa_grid_quarter: '空间关联统计',
  grid_features: '网格与暴露统计',
}

function displayEvidenceSource(source: string) {
  return evidenceSourceLabels[source] ?? source
}

function displayConfidenceLabel(label: string) {
  return ({ '正式依据': '事实依据', '候选规则': '规则参考', '信息参考': '辅助信息' }[label] ?? label)
}
</script>

<template>
  <aside class="support-panel surface-card">
    <el-tabs v-model="activeTab" class="support-tabs" stretch>
      <el-tab-pane label="核查建议" name="recommendations">
        <div class="tab-scroller">
          <div v-if="selectedGrid" class="priority-card" :class="priorityClass">
            <span>当前核查优先级</span>
            <strong>{{ selectedGrid.priority.label }}</strong>
            <p>{{ displayPriorityMeaning }}</p>
          </div>
          <div v-else class="district-summary">
            <strong>区县决策摘要</strong>
            <dl>
              <div><dt>网格数</dt><dd>{{ summary.gridCount.toLocaleString('zh-CN') }}</dd></div>
              <div><dt>平均Rmax</dt><dd>{{ summary.riskMean.toFixed(3) }}</dd></div>
              <div><dt>正式热点</dt><dd>{{ summary.formalHotspotCount }}</dd></div>
              <div><dt>热点人口</dt><dd>{{ summary.hotspotPopulation.toLocaleString('zh-CN') }}</dd></div>
            </dl>
            <p>选择“重点网格”中的记录后，可查看逐格行动建议与事实边界。</p>
          </div>
          <article v-for="action in selectedGrid?.actions ?? []" :key="action.id" class="action-card">
            <div><span>{{ action.actionModeLabel }}</span><strong>{{ action.title }}</strong></div>
            <p>{{ action.description }}</p>
            <small v-if="action.confidenceLabel !== '辅助信息'">{{ displayConfidenceLabel(action.confidenceLabel) }}</small>
          </article>
        </div>
      </el-tab-pane>

      <el-tab-pane label="重点网格" name="grids">
        <div class="tab-scroller">
          <button v-for="grid in topGrids" :key="grid.id" type="button" class="grid-row" :class="{ selected: grid.id === selectedGrid?.id }" @click="emit('selectGrid', grid.id)">
            <span class="rank">{{ grid.rank }}</span>
            <span class="grid-name"><strong>{{ grid.id }}</strong><small>{{ grid.district }} · {{ grid.hotspotLabel }}</small></span>
            <span class="priority-label">{{ grid.priority.label }}<small>{{ grid.riskLevel }}级 · {{ grid.riskValue.toFixed(2) }}</small></span>
          </button>
          <el-empty v-if="topGrids.length === 0" description="当前范围没有重点网格摘要" :image-size="56" />
        </div>
      </el-tab-pane>

      <el-tab-pane label="依据与边界" name="basis">
        <div class="tab-scroller basis-scroller">
          <section class="basis-section">
            <h3>当前事实</h3>
            <div v-if="selectedGrid" class="basis-list">
              <article v-for="item in selectedGrid.evidence" :key="item.id" class="basis-item">
                <div><strong>{{ item.title }}</strong><p>{{ item.value }}</p><span>数据源：{{ displayEvidenceSource(item.source) }}</span></div>
              </article>
              <article class="basis-item basis-item--exposure">
                <div><strong>重点暴露对象</strong><p>学校{{ selectedGrid.poi.school }}、医院{{ selectedGrid.poi.hospital }}、市场{{ selectedGrid.poi.market }}、公园{{ selectedGrid.poi.park }}、广场{{ selectedGrid.poi.square }}</p><span>人口 {{ selectedGrid.populationCount.toLocaleString('zh-CN') }} 人 · POI总数 {{ selectedGrid.poi.total }}</span></div>
              </article>
            </div>
            <el-empty v-else description="请选择一个重点网格查看当前事实" :image-size="56" />
          </section>

          <section v-if="selectedGrid" class="basis-section">
            <h3>使用边界与环境核查线索</h3>
            <ul v-if="selectedGrid.limitations.length" class="limitation-list">
              <li v-for="item in selectedGrid.limitations" :key="item">{{ item }}</li>
            </ul>
            <div v-if="selectedGrid.attribution" class="attribution-block">
              <strong>环境核查线索</strong>
              <p>{{ selectedGrid.attribution.scopeLabel }}</p>
              <ul><li v-for="item in selectedGrid.attribution.contributions.slice(0,5)" :key="item.featureName"><span>{{ item.label }}</span><strong>{{ item.strength.toFixed(3) }}</strong><small>{{ item.directionLabel }}</small></li></ul>
            </div>
            <p v-else class="no-attribution">当前时间片不包含正式环境归因；静态微生境仅作为空间背景。</p>
          </section>

          <details v-if="selectedGrid?.ruleTraces.length" class="technical-details">
            <summary>技术详情</summary>
            <div class="technical-details__body">
              <article v-for="trace in selectedGrid.ruleTraces" :key="trace.id" class="rule-card">
                <div class="rule-card__body"><strong>{{ trace.ruleId }}</strong><span>{{ trace.ruleVersion }}</span><p>{{ trace.explanation }}</p><code>{{ trace.matchedFacts }}</code><small>{{ trace.sourceIds.join(' · ') }}</small></div>
              </article>
            </div>
          </details>
          <el-empty v-if="selectedGrid && selectedGrid.ruleTraces.length === 0" description="当前网格暂无技术详情" :image-size="56" />
        </div>
      </el-tab-pane>
    </el-tabs>

  </aside>
</template>

<style scoped>
.support-panel { display:flex; min-width:0; height:100%; min-height:0; flex-direction:column; overflow:hidden; padding:12px; border-radius:var(--radius-md); }
.support-tabs { display:flex; min-height:0; flex:1; flex-direction:column; margin-top:5px; }
.support-tabs :deep(.el-tabs__header) { flex:0 0 auto; margin-bottom:8px; }
.support-tabs :deep(.el-tabs__item) { height:36px; padding:0 4px; font-size:14px; }
.support-tabs :deep(.el-tabs__content) { min-height:0; flex:1; }
.support-tabs :deep(.el-tab-pane) { height:100%; }
.tab-scroller { height:100%; overflow-x:hidden; overflow-y:auto; padding-right:2px; }
.priority-card { margin-bottom:9px; padding:10px; border:1px solid #cde3dd; border-left:3px solid #819c96; border-radius:9px; background:#f4faf8; }
.district-summary { margin-bottom:9px; padding:10px; border:1px solid #cde3dd; border-radius:9px; background:#f4faf8; }
.priority-card > span { color:var(--color-text-secondary); font-size:13px; }
.priority-card > strong { display:block; margin-top:3px; color:var(--color-primary-dark); font-size:18px; }
.priority-card p,.district-summary p { margin-top:5px; color:var(--color-text-regular); font-size:14px; line-height:1.5; }
.priority--high_priority_inspection { border-left-color:var(--color-danger); }
.priority--priority_inspection { border-left-color:var(--color-warning); }
.priority--focused_attention { border-left-color:var(--color-primary); }
.district-summary > strong { color:var(--color-primary-dark); font-size:16px; }
.district-summary dl { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin-top:8px; }
.district-summary dl > div { padding:6px; border-radius:6px; background:white; }
.district-summary dt { color:var(--color-text-secondary); font-size:13px; }
.district-summary dd { margin:2px 0 0; color:var(--color-text-primary); font-family:var(--font-family-numeric); font-size:16px; }
.action-card { margin-bottom:8px; padding:9px; border:1px solid var(--color-border-light); border-radius:8px; background:#fffefa; }
.action-card > div { display:flex; align-items:center; gap:7px; }
.action-card > div span { padding:2px 6px; border-radius:999px; color:var(--color-primary-dark); background:var(--color-primary-pale); font-size:13px; }
.action-card strong { color:var(--color-text-primary); font-size:14px; }
.action-card p { margin-top:6px; color:var(--color-text-regular); font-size:14px; line-height:1.5; }
.action-card small { color:var(--color-text-secondary); font-size:13px; }
.action-card em { color:#98651e; font-style:normal; }
.grid-row { display:grid; width:100%; min-width:0; grid-template-columns:24px minmax(0,1fr) 82px; align-items:center; gap:7px; min-height:52px; padding:5px 7px; border:0; border-bottom:1px solid var(--color-border-light); background:white; text-align:left; cursor:pointer; }
.grid-row:hover,.grid-row.selected { background:var(--color-primary-pale); }
.rank { display:grid; width:20px; height:20px; place-items:center; border-radius:50%; color:white; background:#78918c; font-family:var(--font-family-numeric); font-size:12px; }
.grid-name,.priority-label { display:grid; min-width:0; gap:2px; }
.grid-name strong { color:var(--color-text-primary); font-size:14px; }
.grid-name small,.priority-label small { overflow:hidden; color:var(--color-text-secondary); font-size:13px; text-overflow:ellipsis; white-space:nowrap; }
.priority-label { justify-items:end; color:var(--color-primary-dark); font-size:14px; }
.basis-scroller { display:grid; align-content:start; gap:14px; }
.basis-section { padding-bottom:12px; border-bottom:1px solid var(--color-border-light); }
.basis-section h3 { margin:0 0 7px; color:var(--color-primary-dark); font-size:16px; font-weight:600; }
.basis-list { display:grid; gap:0; }
.basis-item { padding:8px 0; border-bottom:1px solid #edf2ef; }
.basis-item:last-child { border-bottom:0; }
.basis-item > div { display:grid; gap:3px; }
.basis-item strong,.rule-card strong { color:var(--color-text-primary); font-size:14px; }
.basis-item p,.rule-card p { color:var(--color-text-regular); font-size:14px; line-height:1.5; }
.basis-item span,.rule-card span,.rule-card small { color:var(--color-text-secondary); font-size:13px; line-height:1.4; }
.basis-item--exposure { padding-top:10px; }
.limitation-list { display:grid; gap:6px; margin:0; padding:0; list-style:none; }
.limitation-list li { padding:3px 0; color:#866116; font-size:14px; line-height:1.5; }
.attribution-block { margin-top:10px; padding-top:10px; border-top:1px solid #edf2ef; }
.attribution-block > strong { color:var(--color-primary-dark); font-size:14px; }
.attribution-block > p,.no-attribution { margin-top:4px; color:var(--color-text-secondary); font-size:14px; line-height:1.5; }
.attribution-block ul { display:grid; gap:5px; margin:8px 0 0; padding:0; list-style:none; }
.attribution-block li { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 7px; }
.attribution-block li span,.attribution-block li strong { font-size:13px; }
.attribution-block li small { grid-column:1/-1; color:var(--color-text-secondary); font-size:13px; }
.technical-details { padding:9px 10px; border:1px solid var(--color-border-light); border-radius:8px; background:#fffefa; }
.technical-details summary { color:var(--color-primary-dark); font-size:14px; font-weight:600; cursor:pointer; }
.technical-details__body { display:grid; gap:8px; margin-top:9px; }
.rule-card { padding:9px; border:1px solid var(--color-border-light); border-radius:8px; }
.rule-card__body { display:grid; min-width:0; gap:3px; }
.rule-card code { padding:5px; overflow-wrap:anywhere; color:#526b66; background:#f3f7f6; font-family:var(--font-family-mono,monospace); font-size:13px; white-space:normal; }
</style>
