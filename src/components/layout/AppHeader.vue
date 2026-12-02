<script setup lang="ts">
import { Menu, UserFilled } from '@element-plus/icons-vue'
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import brandMark from '@/assets/mospulse-mark.png'
import { httpAuth } from '@/auth/httpAuth'
import { productBrand } from '@/config/brand'
import { globalSearchCatalog } from '@/config/globalSearchCatalog'
import {
  createDefaultGlobalGridValidator,
  useGlobalSearchNavigation,
} from '@/composables/useGlobalSearchNavigation'
import { isSpatialRoutePath } from '@/router/spatialRouteContext'
import { useSpatialContextStore } from '@/stores/spatialContext'
import type { GlobalSearchResult } from '@/types/globalSearch'
import GlobalSearch from './GlobalSearch.vue'

defineEmits<{
  toggleMenu: []
}>()

const router = useRouter()
const navigation = useGlobalSearchNavigation({
  router,
  store: useSpatialContextStore(),
  gridValidator: createDefaultGlobalGridValidator(),
  isSpatialPath: isSpatialRoutePath,
})
const gridValidationState = navigation.gridValidationState
const navigationError = ref<string | null>(null)
const isUserMenuOpen = ref(false)
const isPagesDemo = import.meta.env.MODE === 'pages-demo'

function handleGridValidation(gridId: string) {
  navigationError.value = null
  void navigation.validateGrid(gridId).catch(() => undefined)
}

function handleSearchSelection(result: GlobalSearchResult) {
  navigationError.value = null
  void navigation.navigate(result).catch(() => {
    navigationError.value = '导航失败，请稍后重试'
  })
}

function toggleUserMenu() {
  isUserMenuOpen.value = !isUserMenuOpen.value
}

function handleLogout() {
  // 本地会话先同步清除，跳转时守卫已经认为未登录；后端注销失败不影响登出。
  void httpAuth.logout()
  isUserMenuOpen.value = false
  void router.replace({ path: '/login' }).catch(() => undefined)
}

onBeforeUnmount(() => navigation.dispose())
</script>

<template>
  <header class="app-header">
    <div class="brand">
      <button class="mobile-menu-button" type="button" aria-label="打开导航" @click="$emit('toggleMenu')">
        <el-icon><Menu /></el-icon>
      </button>
      <img
        class="brand__mark"
        data-brand-mark
        :src="brandMark"
        alt=""
        aria-hidden="true"
      />
      <div class="brand__text">
        <strong data-brand-name>{{ productBrand.name }}</strong>
        <span data-brand-subtitle>{{ productBrand.subtitle }}</span>
      </div>
    </div>

    <div v-if="isPagesDemo" class="header-search pages-demo-scope">
      广州 · 天河区 <span>静态演示</span>
    </div>
    <div v-else class="header-search">
      <GlobalSearch
        :catalog="globalSearchCatalog"
        :grid-state="gridValidationState"
        :navigation-error="navigationError"
        @select="handleSearchSelection"
        @validate-grid="handleGridValidation"
      />
    </div>

    <div v-if="!isPagesDemo" class="header-actions">
      <div class="user-summary user-menu" data-user-menu>
        <button
          class="user-summary__trigger"
          data-user-menu-trigger
          type="button"
          aria-haspopup="menu"
          aria-label="打开管理员菜单"
          :aria-expanded="isUserMenuOpen"
          @click="toggleUserMenu"
        >
          <span class="user-summary__avatar"><el-icon><UserFilled /></el-icon></span>
          <span>管理员</span>
          <span class="user-summary__chevron" aria-hidden="true">⌄</span>
        </button>
        <div v-if="isUserMenuOpen" class="user-menu__panel" data-user-menu-panel role="menu">
          <button class="user-menu__item" data-logout type="button" role="menuitem" @click="handleLogout">
            退出登录
          </button>
        </div>
      </div>
    </div>
    <div v-else class="header-actions pages-demo-account">项目演示</div>
  </header>
</template>

<style scoped>
.pages-demo-scope {
  justify-content: center;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.pages-demo-scope span {
  margin-left: 12px;
  color: var(--color-primary-dark);
  font-size: 11px;
}

.pages-demo-account {
  color: var(--color-primary-dark);
  font-size: 12px;
  font-weight: 650;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: minmax(360px, auto) minmax(0, 1fr) auto;
  align-items: center;
  height: var(--header-height);
  padding: 0 var(--space-6);
  border-bottom: 1px solid var(--color-border);
  background: rgba(255, 254, 250, 0.96);
  box-shadow: var(--shadow-header);
  backdrop-filter: blur(12px);
}

.brand,
.header-search,
.header-actions,
.user-summary,
.global-search {
  display: flex;
  align-items: center;
}

.brand {
  gap: var(--space-3);
}

.brand__mark {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  object-fit: contain;
}

.brand__text {
  display: grid;
  line-height: 1.2;
}

.brand__text strong {
  color: var(--color-primary-dark);
  font-size: 19px;
  letter-spacing: 0.01em;
}

.brand__text span {
  margin-top: 3px;
  color: var(--color-text-regular);
  font-size: 12px;
}

.header-actions {
  justify-self: end;
}

.header-search {
  justify-self: end;
  width: clamp(220px, 22vw, 310px);
  max-width: 310px;
}

.header-search > .global-search {
  width: 100%;
}

.user-summary {
  position: relative;
  gap: var(--space-2);
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}

.user-summary__trigger {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 40px;
  padding: 3px 4px;
  border: 0;
  border-radius: var(--radius-sm);
  color: inherit;
  background: transparent;
  cursor: pointer;
  font: inherit;
}

.user-summary__trigger:hover,
.user-summary__trigger:focus-visible {
  background: var(--color-primary-pale);
}

.user-summary__trigger:focus-visible {
  outline: var(--focus-outline);
  outline-offset: 2px;
}

.user-summary__chevron {
  color: var(--color-text-secondary);
  font-size: 16px;
  line-height: 1;
}

.user-menu__panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 50;
  min-width: 132px;
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.user-menu__item {
  display: block;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: var(--radius-sm);
  color: var(--color-text-primary);
  background: transparent;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
}

.user-menu__item:hover,
.user-menu__item:focus-visible {
  color: var(--color-primary-dark);
  background: var(--color-primary-pale);
}

.user-menu__item:focus-visible {
  outline: var(--focus-outline);
  outline-offset: -2px;
}

.user-summary__avatar {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 50%;
  color: white;
  background: var(--color-primary);
}

.mobile-menu-button {
  display: none;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-primary);
  background: white;
}

@media (max-width: 1180px) {
  .app-header {
    grid-template-columns: auto 1fr auto;
  }

  .brand__text span {
    display: none;
  }
}

@media (max-width: 767px) {
  .app-header {
    grid-template-columns: minmax(0, 1fr) auto auto;
    padding: 0 var(--space-4);
  }

  .brand {
    min-width: 0;
    gap: var(--space-2);
  }

  .brand__mark {
    display: none;
  }

  .brand__text strong {
    overflow: hidden;
    font-size: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mobile-menu-button {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
  }

  .header-search {
    width: auto;
    max-width: 100%;
  }

  .user-summary__trigger > span:not(.user-summary__avatar) {
    display: none;
  }
}
</style>
