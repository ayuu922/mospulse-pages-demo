<script setup lang="ts">
import { computed } from 'vue'
import { LocationInformation } from '@element-plus/icons-vue'
import MapStatus from './MapStatus.vue'
import type { GridDetailVM, MapStatusVM } from '@/types/viewModels/map'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    detail: GridDetailVM | null
    status?: MapStatusVM
    direction?: 'rtl' | 'ltr' | 'ttb' | 'btt'
    size?: string | number
    closeOnClickModal?: boolean
  }>(),
  {
    status: undefined,
    direction: 'rtl',
    size: 'min(380px, 92vw)',
    closeOnClickModal: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [visible: boolean]
  close: []
  retry: []
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const blocksDetail = computed(
  () =>
    props.status?.status === 'loading' ||
    props.status?.status === 'error' ||
    props.status?.status === 'empty',
)
</script>

<template>
  <el-drawer
    v-model="visible"
    class="grid-detail-drawer"
    :direction="direction"
    :size="size"
    :close-on-click-modal="closeOnClickModal"
    :destroy-on-close="false"
    @closed="emit('close')"
  >
    <template #header>
      <div class="drawer-heading">
        <el-icon><LocationInformation /></el-icon>
        <div>
          <h2>{{ detail?.title ?? '网格详情' }}</h2>
          <p v-if="detail?.subtitle">{{ detail.subtitle }}</p>
        </div>
      </div>
    </template>

    <MapStatus
      v-if="status && status.status !== 'ready'"
      :status="status"
      :overlay="false"
      :blocking="false"
      @retry="emit('retry')"
    />

    <div v-if="detail && !blocksDetail" class="drawer-content">
      <div v-if="detail.badges.length > 0" class="detail-badges" aria-label="网格状态">
        <span
          v-for="badge in detail.badges"
          :key="badge.id"
          :class="`detail-badge--${badge.tone}`"
        >
          {{ badge.label }}
        </span>
      </div>

      <section v-for="group in detail.groups" :key="group.id" class="detail-group">
        <h3>{{ group.title }}</h3>
        <dl>
          <div v-for="item in group.items" :key="item.id">
            <dt>{{ item.label }}</dt>
            <dd :class="{ 'is-emphasis': item.emphasis }">
              <span>{{ item.value }}</span>
              <small v-if="item.unit">{{ item.unit }}</small>
            </dd>
          </div>
        </dl>
      </section>

      <slot name="footer" :detail="detail"></slot>
    </div>

    <el-empty
      v-else-if="!status || status.status === 'ready'"
      description="请选择一个地图网格"
      :image-size="76"
    />
  </el-drawer>
</template>

<style scoped>
.drawer-heading {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
}

.drawer-heading > .el-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 9px;
  color: var(--color-primary);
  background: var(--color-primary-pale);
  font-size: 18px;
}

.drawer-heading > div {
  min-width: 0;
}

.drawer-heading h2,
.drawer-heading p {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drawer-heading h2 {
  color: var(--color-text-primary);
  font-size: 16px;
}

.drawer-heading p {
  margin-top: 2px;
  color: var(--color-text-secondary);
  font-size: 9px;
}

.grid-detail-drawer :deep(.el-drawer__header) {
  margin-bottom: 0;
  padding-bottom: var(--space-3);
  border-bottom: 1px solid var(--color-border-light);
}

/*
 * Element Plus drawer 自带滚动容器，但详情组可能很长；显式设置 min-height: 0
 * 可避免窄屏下内容将抽屉撑出视口，并保持关闭按钮始终可访问。
 */
.grid-detail-drawer :deep(.el-drawer__body) {
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding-top: var(--space-4);
  scrollbar-color: rgba(8, 127, 114, 0.28) transparent;
  scrollbar-width: thin;
}

.drawer-content {
  min-width: 0;
}

.detail-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: var(--space-3);
}

.detail-badges span {
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 9px;
}

.detail-badge--neutral {
  color: var(--color-text-regular);
  background: #eef2f0;
}

.detail-badge--primary {
  color: var(--color-primary-dark);
  background: var(--color-primary-pale);
}

.detail-badge--success {
  color: #19745f;
  background: #e4f3ee;
}

.detail-badge--warning {
  color: #956819;
  background: #fbf0d8;
}

.detail-badge--danger {
  color: #c84740;
  background: #fee9e7;
}

.detail-group + .detail-group {
  margin-top: var(--space-4);
}

.detail-group h3 {
  margin-bottom: 4px;
  color: var(--color-text-primary);
  font-size: 11px;
}

.detail-group dl {
  margin: 0;
}

.detail-group dl > div {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(88px, 0.75fr) minmax(0, 1.25fr);
  align-items: start;
  gap: var(--space-3);
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border-light);
}

.detail-group dt {
  color: var(--color-text-secondary);
  font-size: 10px;
}

.detail-group dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--color-text-primary);
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings:
    'lnum' 1,
    'tnum' 1;
  text-align: right;
}

.detail-group dd span {
  font-size: 10px;
}

.detail-group dd small {
  margin-left: 3px;
  color: var(--color-text-secondary);
  font-size: 8px;
}

.detail-group dd.is-emphasis span {
  color: var(--color-primary);
  font-family: var(--font-family-numeric);
  font-size: 15px;
  font-weight: 700;
}

.grid-detail-drawer :deep(.map-status) {
  margin-bottom: var(--space-3);
}

@media (max-width: 680px) {
  .grid-detail-drawer :deep(.el-drawer__header),
  .grid-detail-drawer :deep(.el-drawer__body) {
    padding-right: var(--space-4);
    padding-left: var(--space-4);
  }
}
</style>
