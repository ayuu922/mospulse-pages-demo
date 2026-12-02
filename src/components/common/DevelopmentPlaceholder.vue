<script setup lang="ts">
import { Clock } from '@element-plus/icons-vue'
import type { PlaceholderPageContent } from '@/types/navigation'

defineProps<{
  content: PlaceholderPageContent
}>()
</script>

<template>
  <div class="placeholder-page">
    <header class="placeholder-page__header">
      <p>{{ content.eyebrow }}</p>
      <h1>{{ content.title }}</h1>
      <span>{{ content.description }}</span>
    </header>

    <section class="placeholder-card surface-card">
      <div class="placeholder-card__icon"><el-icon><component :is="content.icon" /></el-icon></div>
      <div class="placeholder-card__status"><el-icon><Clock /></el-icon>第一阶段页面框架</div>
      <h2>功能开发中</h2>
      <p>本阶段已完成路由、统一布局和页面信息结构，复杂业务将在后续阶段逐步接入。</p>
      <div class="feature-preview">
        <span v-for="feature in content.features" :key="feature">{{ feature }}</span>
      </div>
      <small>当前为前端占位内容，尚未连接真实业务接口或 MapGIS 服务。</small>
    </section>
  </div>
</template>

<style scoped>
.placeholder-page {
  min-height: calc(100vh - var(--header-height) - var(--space-8) * 2);
}

.placeholder-page__header p {
  color: var(--color-primary);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.2em;
}

.placeholder-page__header h1 {
  margin-top: 7px;
  font-family: Georgia, 'Noto Serif SC', serif;
  font-size: clamp(25px, 2.3vw, 34px);
  font-weight: 500;
}

.placeholder-page__header span {
  display: block;
  margin-top: 6px;
  color: var(--color-text-secondary);
}

.placeholder-card {
  display: flex;
  min-height: 470px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  margin-top: var(--space-6);
  padding: clamp(28px, 5vw, 72px);
  text-align: center;
  background:
    radial-gradient(circle at 50% 38%, rgba(96, 184, 166, 0.12), transparent 13rem),
    var(--color-surface);
}

.placeholder-card__icon {
  display: grid;
  width: 74px;
  height: 74px;
  place-items: center;
  border: 1px solid #b9ddd5;
  border-radius: 22px;
  color: var(--color-primary);
  background: var(--color-primary-pale);
  font-size: 32px;
}

.placeholder-card__status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: var(--space-5);
  padding: 5px 10px;
  border-radius: 999px;
  color: var(--color-primary-dark);
  background: var(--color-primary-soft);
  font-size: 11px;
  font-weight: 700;
}

.placeholder-card h2 {
  margin-top: var(--space-3);
  font-size: 25px;
  font-weight: 700;
}

.placeholder-card > p {
  max-width: 560px;
  margin-top: var(--space-2);
  color: var(--color-text-secondary);
  line-height: 1.8;
}

.feature-preview {
  display: flex;
  max-width: 720px;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
  margin-top: var(--space-6);
}

.feature-preview span {
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-regular);
  background: white;
  font-size: 12px;
}

.placeholder-card small {
  margin-top: var(--space-6);
  color: var(--color-text-secondary);
  font-size: 10px;
}
</style>
