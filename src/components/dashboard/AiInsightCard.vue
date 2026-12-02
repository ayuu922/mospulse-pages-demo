<script setup lang="ts">
import { ArrowRight, Document } from '@element-plus/icons-vue'
import type { RouteLocationRaw } from 'vue-router'
import type { AiInsight } from '@/types/dashboard'

defineProps<{
  insight: AiInsight
  to: RouteLocationRaw
}>()
</script>

<template>
  <section class="insight-card surface-card">
    <h2>当前区域候选决策摘要</h2>
    <div>
      <h3>{{ insight.title }}</h3>
      <p>{{ insight.summary }}</p>
    </div>
    <RouterLink class="plan-entry" :to="to">
      <el-icon><Document /></el-icon>
      <span>进入决策支持</span>
      <el-icon><ArrowRight /></el-icon>
    </RouterLink>
  </section>
</template>

<style scoped>
.insight-card {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border-color: #a9d8cd;
  background: var(--color-surface);
}

.insight-card h2 {
  color: var(--color-text-primary);
  font-size: 17px;
  font-weight: 700;
  line-height: 1.45;
}

.insight-card h3 {
  color: var(--color-text-primary);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.45;
}

.insight-card p {
  margin-top: var(--space-2);
  color: var(--color-text-regular);
  font-size: 12px;
  line-height: 1.7;
}

.plan-entry {
  display: grid;
  min-height: 40px;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: var(--space-2);
  margin-top: auto;
  padding: 0 var(--space-4);
  border: 1px solid #a9d8cd;
  border-radius: var(--radius-sm);
  color: var(--color-primary-dark);
  background: var(--color-primary-pale);
  font-size: 13px;
  font-weight: 700;
  transition: background-color 160ms ease, border-color 160ms ease;
}

.plan-entry:hover { border-color: var(--color-primary); background: #d9f2eb; }
</style>
