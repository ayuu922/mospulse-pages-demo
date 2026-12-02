<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDown, ArrowUp, Hide, View } from '@element-plus/icons-vue'
import type { MapLayerGroupVM, MapLayerVM } from '@/types/viewModels/map'

const props = withDefaults(
  defineProps<{
    groups: MapLayerGroupVM[]
    title?: string
    collapsible?: boolean
    initialCollapsed?: boolean
  }>(),
  {
    title: '图层控制',
    collapsible: true,
    initialCollapsed: false,
  },
)

const emit = defineEmits<{
  'toggle-layer': [payload: { groupId: string; layerId: string; visible: boolean }]
  'change-opacity': [payload: { groupId: string; layerId: string; opacity: number }]
}>()

const collapsed = ref(props.initialCollapsed)
const visibleLayerCount = computed(() =>
  props.groups.reduce(
    (count, group) => count + group.layers.filter((layer) => layer.visible).length,
    0,
  ),
)

function toggleLayer(
  groupId: string,
  layer: MapLayerVM,
  value: string | number | boolean,
) {
  emit('toggle-layer', {
    groupId,
    layerId: layer.id,
    visible: Boolean(value),
  })
}

function changeOpacity(
  groupId: string,
  layer: MapLayerVM,
  value: number | number[],
) {
  if (typeof value !== 'number') return
  emit('change-opacity', {
    groupId,
    layerId: layer.id,
    opacity: value,
  })
}
</script>

<template>
  <section
    class="layer-panel"
    :class="{ 'is-collapsed': collapsed }"
    aria-label="地图图层控制"
  >
    <header>
      <div>
        <strong>{{ title }}</strong>
        <small>{{ visibleLayerCount }} 个图层可见</small>
      </div>
      <button
        v-if="collapsible"
        type="button"
        :aria-label="collapsed ? '展开图层面板' : '收起图层面板'"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        <el-icon><ArrowDown v-if="collapsed" /><ArrowUp v-else /></el-icon>
      </button>
    </header>

    <div v-show="!collapsed" class="layer-panel__body">
      <section v-for="group in groups" :key="group.id" class="layer-group">
        <h3>{{ group.label }}</h3>
        <div v-for="layer in group.layers" :key="layer.id" class="layer-item">
          <div class="layer-item__row">
            <el-icon :class="{ 'is-hidden': !layer.visible }">
              <View v-if="layer.visible" /><Hide v-else />
            </el-icon>
            <span :title="layer.label">{{ layer.label }}</span>
            <el-switch
              :model-value="layer.visible"
              size="small"
              :disabled="layer.disabled"
              :aria-label="`${layer.visible ? '隐藏' : '显示'}${layer.label}`"
              @change="toggleLayer(group.id, layer, $event)"
            />
          </div>

          <div
            v-if="layer.opacity !== undefined"
            class="layer-item__opacity"
            :class="{ 'is-disabled': !layer.visible || layer.disabled }"
          >
            <span>透明度</span>
            <el-slider
              :model-value="layer.opacity"
              :min="0"
              :max="1"
              :step="0.05"
              :show-tooltip="false"
              :disabled="!layer.visible || layer.disabled"
              :aria-label="`${layer.label}透明度`"
              @input="changeOpacity(group.id, layer, $event)"
            />
            <small>{{ Math.round(layer.opacity * 100) }}%</small>
          </div>
        </div>
      </section>

      <el-empty
        v-if="groups.length === 0"
        description="暂无可用图层"
        :image-size="46"
      />
    </div>
  </section>
</template>

<style scoped>
.layer-panel {
  width: 220px;
  max-width: calc(100vw - 96px);
  overflow: hidden;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
  color: var(--color-text-regular);
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 5px 16px rgba(35, 75, 69, 0.08);
  backdrop-filter: blur(6px);
}

.layer-panel.is-collapsed {
  width: 142px;
}

.layer-panel > header {
  display: flex;
  min-height: 39px;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px 7px 11px;
}

.layer-panel > header > div {
  display: grid;
  min-width: 0;
}

.layer-panel > header strong {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.layer-panel > header small {
  color: var(--color-text-secondary);
  font-size: 8px;
}

.layer-panel > header button {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: var(--color-text-secondary);
  background: transparent;
  cursor: pointer;
}

.layer-panel > header button:hover,
.layer-panel > header button:focus-visible {
  color: var(--color-primary);
  background: var(--color-primary-pale);
  outline: none;
}

/*
 * 图层数量在接入 MapGIS 后可能明显增加，限制面板高度并在内部滚动，
 * 避免覆盖整个地图后导致网格无法点击。
 */
.layer-panel__body {
  max-height: min(360px, calc(100vh - 260px));
  overflow-x: hidden;
  overflow-y: auto;
  border-top: 1px solid var(--color-border-light);
  scrollbar-color: rgba(8, 127, 114, 0.28) transparent;
  scrollbar-width: thin;
}

.layer-group {
  padding: 8px 10px 5px;
}

.layer-group + .layer-group {
  border-top: 1px solid var(--color-border-light);
}

.layer-group h3 {
  margin-bottom: 3px;
  color: var(--color-text-secondary);
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.layer-item {
  padding: 6px 0;
}

.layer-item + .layer-item {
  border-top: 1px dashed var(--color-border-light);
}

.layer-item__row {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 7px;
}

.layer-item__row > .el-icon {
  color: var(--color-primary);
}

.layer-item__row > .el-icon.is-hidden {
  color: var(--color-text-secondary);
}

.layer-item__row > span {
  overflow: hidden;
  color: var(--color-text-regular);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.layer-item__opacity {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 28px;
  align-items: center;
  gap: 6px;
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 8px;
}

.layer-item__opacity.is-disabled {
  opacity: 0.56;
}

.layer-item__opacity :deep(.el-slider) {
  --el-slider-main-bg-color: var(--color-primary);
  --el-slider-height: 3px;
  margin: 0;
}

.layer-item__opacity :deep(.el-slider__button) {
  width: 12px;
  height: 12px;
}

.layer-item__opacity small {
  font-family: var(--font-family-numeric);
  font-size: 8px;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings:
    'lnum' 1,
    'tnum' 1;
  text-align: right;
}

.layer-panel :deep(.el-empty) {
  padding: 18px 0;
}

.layer-panel :deep(.el-empty__description) {
  margin-top: 4px;
}

.layer-panel :deep(.el-empty__description p) {
  font-size: 9px;
}

@media (max-width: 680px) {
  .layer-panel {
    width: min(210px, calc(100vw - 76px));
  }

  .layer-panel__body {
    max-height: 240px;
  }
}
</style>
