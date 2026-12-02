<script setup lang="ts">
import { computed } from 'vue'
import type { MicrohabitatGridVM } from '@/types/viewModels/microhabitat'

const props = defineProps<{
  grid: MicrohabitatGridVM | null
  quarter: number
}>()

const sortedContributions = computed(() => [...(props.grid?.localAttribution ?? [])]
  .sort((first, second) => second.strength - first.strength))
const positiveFactors = computed(() => sortedContributions.value
  .filter((item) => item.direction === 'positive')
  .slice(0, 3))
const negativeFactors = computed(() => sortedContributions.value
  .filter((item) => item.direction === 'negative')
  .slice(0, 3))
const businessConclusion = computed(() => {
  if (!props.grid) return ''
  const positive = positiveFactors.value.map((item) => item.label).join('、') || '暂无明显增风险因素'
  const negative = negativeFactors.value.map((item) => item.label).join('、') || '暂无明显减风险因素'
  return `当前网格主要关联增风险因素为${positive}，主要关联减风险因素为${negative}。`
})
const applicabilityStatus = computed(() => props.grid?.isOutOfTrainingDomain
  ? '存在域外特征，需结合现场核查'
  : '当前网格通过范围检查')

function formatModelOutput(value: number | null) {
  return value === null ? '--' : value.toFixed(4)
}
</script>

<template>
  <section class="explanation-card surface-card">
    <div class="card-heading">
      <h2 class="card-title">网格解释</h2>
    </div>

    <template v-if="grid">
      <div class="grid-summary">
        <div><span>网格编号</span><strong>{{ grid.id }}</strong></div>
        <div><span>所属区县</span><strong>{{ grid.district }}</strong></div>
      </div>

      <dl class="explanation-meta">
        <div><dt>归因季度</dt><dd class="numeric">Q{{ quarter }}</dd></div>
        <div v-if="grid.environmentModelPrediction !== null"><dt>模型输出</dt><dd class="numeric">{{ formatModelOutput(grid.environmentModelPrediction) }}</dd></div>
      </dl>

      <div class="factor-group factor-group--positive" data-factor-direction="positive">
        <div class="factor-heading"><span>主要增风险因素 · Top 3</span><strong>因素贡献（SHAP）</strong></div>
        <div v-if="positiveFactors.length === 0" class="factor-empty">暂无明显增风险因素</div>
        <div v-for="item in positiveFactors" v-else :key="item.featureName" class="factor-row" data-factor-row>
          <span>{{ item.label }}</span>
          <strong class="numeric">+{{ item.shapValue.toFixed(4) }}</strong>
        </div>
      </div>

      <div class="factor-group factor-group--negative" data-factor-direction="negative">
        <div class="factor-heading"><span>主要减风险因素 · Top 3</span><strong>因素贡献（SHAP）</strong></div>
        <div v-if="negativeFactors.length === 0" class="factor-empty">暂无明显减风险因素</div>
        <div v-for="item in negativeFactors" v-else :key="item.featureName" class="factor-row" data-factor-row>
          <span>{{ item.label }}</span>
          <strong class="numeric">{{ item.shapValue.toFixed(4) }}</strong>
        </div>
      </div>

      <div class="business-conclusion" data-business-conclusion>
        <strong>业务归因结论</strong>
        <p>{{ businessConclusion }}</p>
      </div>

      <details class="model-applicability" data-model-applicability>
        <summary>模型适用范围</summary>
        <div class="applicability-content">
          <div><span>适用范围检查（OOD）</span><strong>{{ applicabilityStatus }}</strong></div>
          <div><span>模型贡献尺度（log-link）</span><strong>正负表示相对 baseline 的方向</strong></div>
          <div><span>因素贡献（SHAP）</span><strong>按贡献强度排序，结果用于关联解释</strong></div>
        </div>
      </details>
    </template>

    <el-empty v-else description="请选择一个网格" :image-size="80" />
  </section>
</template>

<style scoped>
.explanation-card { min-width: 0; padding: var(--space-5); border-radius: var(--radius-md); }
.grid-summary { display: grid; min-width: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); margin-top: var(--space-4); padding: 12px; border: 1px solid var(--color-border-light); border-radius: 9px; background: #f6faf8; }
.grid-summary > div { display: grid; min-width: 0; gap: 4px; }
.grid-summary span { color: var(--color-text-secondary); font-size: 12px; }
.grid-summary strong { overflow: hidden; color: var(--color-text-primary); font-family: var(--font-family-numeric); font-size: 14px; font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; text-overflow: ellipsis; white-space: nowrap; }
.explanation-meta { display: grid; margin: var(--space-3) 0 0; }
.explanation-meta > div { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 10px; padding: 7px 0; border-bottom: 1px solid var(--color-border-light); }
.explanation-meta dt { color: var(--color-text-secondary); font-size: 12px; }
.explanation-meta dd { min-width: 0; margin: 0; color: var(--color-text-primary); font-size: 12px; text-align: right; }
.numeric { font-family: var(--font-family-numeric); font-variant-numeric: lining-nums tabular-nums; font-feature-settings: 'lnum' 1, 'tnum' 1; }
.factor-group { display: grid; gap: 8px; margin-top: 12px; padding: 12px; border-radius: 8px; }
.factor-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.factor-heading span,
.factor-heading strong { color: var(--color-text-secondary); font-size: 12px; font-weight: 600; }
.factor-heading strong { color: var(--color-primary-dark); }
.factor-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center; color: var(--color-text-primary); font-size: 13px; }
.factor-row strong { font-family: var(--font-family-numeric); font-size: 13px; }
.factor-empty { color: var(--color-text-secondary); font-size: 12px; }
.factor-group--positive { background: #fff3f2; }
.factor-group--positive .factor-row strong { color: #b74f48; }
.factor-group--negative { background: #eff9f6; }
.factor-group--negative .factor-row strong { color: #176f61; }
.business-conclusion { margin-top: 12px; padding: 12px; border-radius: 8px; background: #f3f8f6; }
.business-conclusion strong { color: var(--color-primary-dark); font-size: 13px; }
.business-conclusion p { margin-top: 6px; color: var(--color-text-regular); font-size: 13px; line-height: 1.6; }
.model-applicability { margin-top: 12px; border-top: 1px solid var(--color-border-light); }
.model-applicability summary { padding: 12px 0 4px; color: var(--color-primary-dark); font-size: 13px; font-weight: 650; cursor: pointer; }
.applicability-content { display: grid; gap: 8px; padding: 8px 0 2px; }
.applicability-content > div { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 10px; color: var(--color-text-secondary); font-size: 12px; line-height: 1.45; }
.applicability-content strong { color: var(--color-text-primary); font-weight: 500; text-align: right; }
</style>
