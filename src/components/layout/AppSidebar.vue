<script setup lang="ts">
import { useRoute } from 'vue-router'
import guangzhouIllustration from '@/assets/mospulse-guangzhou.png'
import { navigationItems } from '@/config/navigation'
import { useSpatialContextStore } from '@/stores/spatialContext'
import { buildSpatialRoute, spatialContextFromStore } from '@/router/spatialRouteContext'

withDefaults(
  defineProps<{
    mobile?: boolean
  }>(),
  { mobile: false },
)

defineEmits<{
  navigate: []
}>()

const route = useRoute()
const spatialContext = useSpatialContextStore()

function navigationTarget(path: string) {
  return buildSpatialRoute(path, spatialContextFromStore(spatialContext))
}
</script>

<template>
  <aside class="sidebar" :class="{ 'sidebar--mobile': mobile }">
    <nav class="sidebar__nav" aria-label="主导航">
      <RouterLink
        v-for="item in navigationItems"
        :key="item.routeName"
        :to="navigationTarget(item.path)"
        class="nav-item"
        :class="{ 'nav-item--active': route.name === item.routeName }"
        @click="$emit('navigate')"
      >
        <el-icon class="nav-item__icon"><component :is="item.icon" /></el-icon>
        <span class="nav-item__text">
          <strong>{{ item.label }}</strong>
          <small>{{ item.description }}</small>
        </span>
      </RouterLink>
    </nav>

    <div class="sidebar__footer">
      <img
        class="sidebar__skyline"
        data-sidebar-city
        :src="guangzhouIllustration"
        width="664"
        height="1030"
        alt=""
        aria-hidden="true"
      />
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  z-index: 20;
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: var(--space-4) var(--space-3);
  border-right: 1px solid var(--color-border);
  background: rgba(255, 254, 250, 0.92);
}

.sidebar__nav {
  display: grid;
  gap: var(--space-1);
}

.nav-item {
  position: relative;
  display: flex;
  min-height: 58px;
  align-items: center;
  gap: var(--space-3);
  padding: 10px 12px;
  border-radius: var(--radius-md);
  color: var(--color-text-regular);
  transition: color 160ms ease, background-color 160ms ease;
}

.nav-item::before {
  position: absolute;
  top: 12px;
  bottom: 12px;
  left: -12px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--color-primary);
  content: '';
  opacity: 0;
}

.nav-item:hover {
  color: var(--color-primary);
  background: #f2f8f5;
}

.nav-item--active {
  color: var(--color-primary-dark);
  background: var(--color-primary-soft);
}

.nav-item--active::before {
  opacity: 1;
}

.nav-item__icon {
  flex: 0 0 auto;
  font-size: 21px;
}

.nav-item__text {
  display: grid;
  min-width: 0;
}

.nav-item__text strong {
  font-size: 14px;
  font-weight: 700;
}

.nav-item__text small {
  overflow: hidden;
  margin-top: 2px;
  color: var(--color-text-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar__footer {
  margin-top: auto;
  padding: var(--space-4) var(--space-2) 0;
  border-top: 1px solid var(--color-border-light);
}

.sidebar__skyline {
  display: block;
  width: calc(100% + var(--space-4));
  max-width: none;
  height: auto;
  margin: 0 calc(var(--space-2) * -1);
  -webkit-mask-image: radial-gradient(
    ellipse at center,
    #000 76%,
    rgba(0, 0, 0, 0.98) 88%,
    rgba(0, 0, 0, 0.72) 94%,
    transparent 100%
  );
  mask-image: radial-gradient(
    ellipse at center,
    #000 76%,
    rgba(0, 0, 0, 0.98) 88%,
    rgba(0, 0, 0, 0.72) 94%,
    transparent 100%
  );
  object-fit: contain;
  object-position: center bottom;
  opacity: 0.88;
}

.sidebar--mobile {
  min-height: 100vh;
  border-right: 0;
}

@media (max-height: 720px) {
  .sidebar__skyline {
    display: none;
  }
}

@media (max-width: 1180px) and (min-width: 768px) {
  .sidebar {
    align-items: center;
    padding-inline: 10px;
  }

  .sidebar__nav {
    width: 100%;
  }

  .nav-item {
    justify-content: center;
    padding-inline: 0;
  }

  .nav-item::before {
    left: -10px;
  }

  .nav-item__text,
  .sidebar__footer {
    display: none;
  }
}
</style>
