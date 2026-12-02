<script setup lang="ts">
import { computed } from 'vue'
import {
  Box,
  CircleCheck,
  Clock,
  Connection,
  Loading,
  WarningFilled,
} from '@element-plus/icons-vue'
import type { MapStatusVM } from '@/types/viewModels/map'
import { getDataSourceLabel } from '@/utils/mapViewModel'

const props = withDefaults(
  defineProps<{
    status: MapStatusVM
    /** overlay=false 用于抽屉等普通文档流，避免复用时依赖绝对定位。 */
    overlay?: boolean
    /** 离线且存在本地降级内容时可设为 false，让地图继续可操作。 */
    blocking?: boolean
  }>(),
  {
    overlay: true,
    blocking: undefined,
  },
)

const emit = defineEmits<{
  retry: []
}>()

const defaultTitles: Record<MapStatusVM['status'], string> = {
  idle: '等待加载地图',
  loading: '正在加载地图',
  ready: '地图已就绪',
  empty: '暂无地图数据',
  error: '地图加载失败',
  offline: '当前处于离线模式',
}

const title = computed(() => props.status.title ?? defaultTitles[props.status.status])
const isBlocking = computed(
  () =>
    props.blocking ??
    ['idle', 'loading', 'empty', 'error'].includes(props.status.status),
)
const shouldRender = computed(
  () =>
    props.status.status !== 'ready' ||
    Boolean(props.status.title || props.status.description || props.status.source === 'mock'),
)
const canRetry = computed(
  () =>
    props.status.retryable &&
    (props.status.status === 'error' || props.status.status === 'offline'),
)
const dataSourceLabel = computed(() =>
  props.status.source ? getDataSourceLabel(props.status.source) : null,
)
</script>

<template>
  <div
    v-if="shouldRender"
    class="map-status"
    :class="[
      `map-status--${status.status}`,
      { 'is-overlay': overlay, 'is-blocking': isBlocking },
    ]"
    :role="status.status === 'error' ? 'alert' : 'status'"
    :aria-live="status.status === 'error' ? 'assertive' : 'polite'"
  >
    <el-icon class="map-status__icon" :class="{ 'is-loading': status.status === 'loading' }">
      <Loading v-if="status.status === 'loading'" />
      <WarningFilled v-else-if="status.status === 'error'" />
      <Connection v-else-if="status.status === 'offline'" />
      <Box v-else-if="status.status === 'empty'" />
      <CircleCheck v-else-if="status.status === 'ready'" />
      <Clock v-else />
    </el-icon>

    <div class="map-status__content">
      <strong>{{ title }}</strong>
      <span v-if="status.description">{{ status.description }}</span>
      <small v-if="dataSourceLabel">{{ dataSourceLabel }}</small>
    </div>

    <el-button v-if="canRetry" size="small" @click="emit('retry')">重新加载</el-button>
  </div>
</template>

<style scoped>
.map-status {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 9px;
  padding: 9px 11px;
  border: 1px solid rgba(8, 127, 114, 0.18);
  border-radius: var(--radius-sm);
  color: var(--color-text-regular);
  background: rgba(255, 254, 250, 0.93);
  box-shadow: 0 5px 16px rgba(35, 75, 69, 0.08);
  backdrop-filter: blur(6px);
}

/*
 * 非阻塞状态用于“离线但仍有本地降级图”的场景，只占据顶部提示位置；
 * loading、empty、error 等阻塞状态覆盖整个 viewport，避免用户误操作旧图层。
 */
.map-status.is-overlay {
  position: absolute;
  z-index: 12;
  top: 12px;
  left: 50%;
  max-width: min(460px, calc(100% - 150px));
  transform: translateX(-50%);
}

.map-status.is-overlay.is-blocking {
  inset: 0;
  display: grid;
  max-width: none;
  place-content: center;
  justify-items: center;
  padding: 24px;
  border: 0;
  border-radius: 0;
  background: rgba(244, 249, 247, 0.9);
  box-shadow: none;
  text-align: center;
  transform: none;
}

.map-status__icon {
  flex: 0 0 auto;
  color: var(--color-primary);
  font-size: 18px;
}

.map-status--error .map-status__icon {
  color: var(--color-danger);
}

.map-status--offline .map-status__icon {
  color: var(--color-warning);
}

.map-status--ready {
  padding: 5px 9px;
}

.map-status--ready .map-status__icon {
  font-size: 14px;
}

/*
 * ready 状态只承担“演示数据源”标识，详细边界已在页面说明条中展示。
 * 保持紧凑可避免 1366px 宽度下与左右图例、图层面板互相遮挡。
 */
.map-status--ready .map-status__content span {
  display: none;
}

.map-status__icon.is-loading {
  animation: map-status-spin 1s linear infinite;
}

.map-status__content {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.map-status__content strong {
  color: var(--color-text-primary);
  font-size: 10px;
}

.map-status__content span {
  overflow-wrap: anywhere;
  color: var(--color-text-secondary);
  font-size: 9px;
  line-height: 1.5;
}

.map-status__content small {
  color: var(--color-primary);
  font-size: 8px;
}

.map-status.is-blocking .map-status__icon {
  font-size: 26px;
}

.map-status.is-blocking .map-status__content {
  justify-items: center;
  max-width: 420px;
}

.map-status .el-button {
  flex: 0 0 auto;
  margin-left: 3px;
}

@keyframes map-status-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 680px) {
  .map-status.is-overlay:not(.is-blocking) {
    top: auto;
    bottom: 10px;
    max-width: calc(100% - 20px);
  }

  .map-status__content span {
    display: none;
  }
}

@container (max-width: 600px) {
  .map-status--ready.is-overlay {
    top: auto;
    bottom: 10px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .map-status__icon.is-loading {
    animation-duration: 2s;
  }
}
</style>
