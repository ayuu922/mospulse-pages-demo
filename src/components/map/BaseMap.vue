<script setup lang="ts">
import { computed } from 'vue'
import MapStatus from './MapStatus.vue'
import type { MapStatusVM } from '@/types/viewModels/map'

const props = withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    ariaLabel: string
    status?: MapStatusVM
    variant?: '2d' | '3d'
    minHeight?: string
    fill?: boolean
    statusBlocking?: boolean
    showReadyStatus?: boolean
  }>(),
  {
    title: '',
    subtitle: '',
    status: undefined,
    variant: '2d',
    minHeight: '360px',
    fill: false,
    statusBlocking: undefined,
    showReadyStatus: true,
  },
)

const emit = defineEmits<{
  retry: []
}>()

const viewportStyle = computed(() => ({
  '--base-map-min-height': props.minHeight,
}))
</script>

<template>
  <section
    class="base-map surface-card"
    :class="[`base-map--${variant}`, { 'base-map--fill': fill }]"
  >
    <header v-if="title || subtitle || $slots['header-actions']" class="card-heading base-map__heading">
      <div class="base-map__heading-copy">
        <h2 v-if="title" class="card-title">{{ title }}</h2>
        <p v-if="subtitle" class="card-subtitle">{{ subtitle }}</p>
      </div>
      <slot name="header-actions"></slot>
    </header>

    <div
      class="base-map__viewport"
      :style="viewportStyle"
      role="region"
      :aria-label="ariaLabel"
      :aria-busy="status?.status === 'loading'"
    >
      <div class="base-map__renderer">
        <slot></slot>
      </div>

      <div v-if="$slots.legend" class="base-map__overlay base-map__legend">
        <slot name="legend"></slot>
      </div>
      <div v-if="$slots.toolbar" class="base-map__overlay base-map__toolbar">
        <slot name="toolbar"></slot>
      </div>
      <div v-if="$slots.layers" class="base-map__overlay base-map__layers">
        <slot name="layers"></slot>
      </div>
      <slot name="overlay"></slot>

      <!-- 三类业务地图可关闭 ready 工程浮层，但异常/空态/离线状态仍由同一状态组件接管。 -->
      <MapStatus
        v-if="status && (showReadyStatus || status.status !== 'ready')"
        :status="status"
        :blocking="statusBlocking"
        @retry="emit('retry')"
      />
    </div>
  </section>
</template>

<style scoped>
.base-map {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  padding: var(--space-4);
  border-radius: var(--radius-md);
}

.base-map--fill {
  height: 100%;
}

.base-map__heading {
  flex: 0 0 auto;
  align-items: center;
}

.base-map__heading-copy {
  min-width: 0;
}

.base-map__heading-copy .card-title,
.base-map__heading-copy .card-subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/*
 * viewport 是所有 renderer 的共同裁剪边界。isolation 建立独立层叠上下文，
 * 防止地图图层的 z-index 穿透到页面筛选器或相邻卡片。
 */
.base-map__viewport {
  position: relative;
  min-width: 0;
  min-height: var(--base-map-min-height);
  flex: 1;
  overflow: hidden;
  margin-top: var(--space-3);
  border: 1px solid #cadbd6;
  border-radius: var(--radius-md);
  background: #edf4ef;
  container-type: inline-size;
  isolation: isolate;
}

.base-map__renderer {
  position: absolute;
  inset: 0;
  min-width: 0;
  min-height: 0;
}

.base-map__overlay {
  position: absolute;
  z-index: 10;
  max-width: calc(100% - 84px);
}

.base-map__legend {
  top: 14px;
  left: 14px;
}

.base-map__toolbar {
  top: 14px;
  right: 14px;
}

.base-map__layers {
  top: 14px;
  right: 58px;
}

@media (max-width: 680px) {
  .base-map {
    padding: var(--space-3);
  }

  .base-map__heading {
    align-items: stretch;
    flex-direction: column;
  }

  .base-map__viewport {
    min-height: min(var(--base-map-min-height), 360px);
  }

  .base-map__layers {
    top: 54px;
    right: 10px;
  }

  .base-map__legend {
    top: 10px;
    left: 10px;
  }

  .base-map__toolbar {
    top: 10px;
    right: 10px;
  }
}
</style>
