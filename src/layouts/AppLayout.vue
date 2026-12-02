<script setup lang="ts">
import { ref } from 'vue'
import { RouterView } from 'vue-router'
import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'

const mobileMenuVisible = ref(false)
const isPagesDemo = import.meta.env.MODE === 'pages-demo'
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--pages-demo': isPagesDemo }">
    <AppHeader @toggle-menu="mobileMenuVisible = true" />

    <div v-if="isPagesDemo" class="pages-demo-notice" role="note">
      天河区静态演示 · 页面使用项目 processed 数据，未连接在线后端
    </div>

    <div class="app-shell__body">
      <AppSidebar class="app-shell__sidebar" />
      <main class="app-shell__main">
        <div class="app-shell__content">
          <RouterView />
        </div>
      </main>
    </div>

    <el-drawer
      v-model="mobileMenuVisible"
      class="mobile-nav-drawer"
      direction="ltr"
      size="min(84vw, 300px)"
      :show-close="false"
      :with-header="false"
    >
      <AppSidebar mobile @navigate="mobileMenuVisible = false" />
    </el-drawer>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  background:
    radial-gradient(circle at 88% 8%, rgba(140, 202, 190, 0.1), transparent 22rem),
    var(--color-background);
}

.pages-demo-notice {
  padding: 7px 16px;
  color: var(--color-primary-dark);
  background: var(--color-primary-pale);
  font-size: 12px;
  text-align: center;
}

.app-shell__body {
  display: grid;
  grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
  min-height: calc(100vh - var(--header-height));
}

.app-shell__sidebar {
  position: sticky;
  top: var(--header-height);
  height: calc(100vh - var(--header-height));
}

.app-shell__main {
  min-width: 0;
  padding: var(--space-6);
}

.app-shell__content {
  width: min(100%, var(--content-max-width));
  margin: 0 auto;
}

:global(.mobile-nav-drawer .el-drawer__body) {
  padding: 0;
}

@media (max-width: 1180px) {
  .app-shell__body {
    grid-template-columns: 82px minmax(0, 1fr);
  }

  .app-shell__main {
    padding: var(--space-5);
  }
}

@media (max-width: 767px) {
  .app-shell__body {
    display: block;
  }

  .app-shell__sidebar {
    display: none;
  }

  .app-shell__main {
    padding: var(--space-4);
  }
}
</style>
