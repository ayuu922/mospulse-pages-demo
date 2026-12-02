<script setup lang="ts">
import { DataAnalysis, Warning } from '@element-plus/icons-vue'
import type { StructuredDecisionAnswerVM } from '@/types/viewModels/aiDecision'

defineProps<{ answer: StructuredDecisionAnswerVM }>()
</script>

<template>
  <div class="decision-answer">
    <section class="answer-conclusion">
      <div class="section-icon"><el-icon><DataAnalysis /></el-icon></div>
      <div><span>{{ answer.title }}</span><p>{{ answer.summary }}</p></div>
    </section>
    <div class="answer-grid">
      <section v-for="section in answer.sections" :key="section.id">
        <div class="section-heading">{{ section.title }}</div>
        <ul><li v-for="item in section.items" :key="item">{{ item }}</li></ul>
      </section>
    </div>
    <div v-if="answer.limitations.length" class="uncertainty-note">
      <el-icon><Warning /></el-icon>
      <p><strong>使用边界</strong><span>{{ answer.limitations.join('；') }}</span></p>
    </div>
  </div>
</template>

<style scoped>
.decision-answer { display: grid; gap: 9px; }
.answer-conclusion { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 9px; padding: 10px; border: 1px solid #cce4de; border-radius: 9px; background: rgba(239, 249, 246, 0.78); }
.section-icon { display: grid; width: 28px; height: 28px; place-items: center; border-radius: 7px; color: var(--color-primary); background: white; }
.answer-conclusion span,
.section-heading { color: var(--color-primary-dark); font-size: 9px; font-weight: 700; }
.answer-conclusion p { margin-top: 4px; color: var(--color-text-primary); font-size: 10px; line-height: 1.65; }
.answer-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.answer-grid section { min-width: 0; padding: 9px 10px; border: 1px solid var(--color-border-light); border-radius: 8px; background: #fffefa; }
.answer-grid ul { display: grid; gap: 4px; margin: 7px 0 0; padding-left: 17px; }
.answer-grid li { color: var(--color-text-regular); font-size: 9px; line-height: 1.55; overflow-wrap: anywhere; }
.uncertainty-note { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 7px; padding: 8px 10px; border-radius: 8px; color: #866116; background: #fff8e8; }
.uncertainty-note p { display: grid; gap: 3px; }
.uncertainty-note strong { font-size: 8px; }
.uncertainty-note span { font-size: 8px; line-height: 1.5; }
@media (max-width: 700px) { .answer-grid { grid-template-columns: minmax(0, 1fr); } }
</style>
