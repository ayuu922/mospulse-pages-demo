<script setup lang="ts">
import { computed } from 'vue'
import type { Component } from 'vue'
import { FullScreen, Minus, Plus, RefreshRight } from '@element-plus/icons-vue'
import type { MapToolAction, MapToolVM } from '@/types/viewModels/map'

const props = withDefaults(
  defineProps<{
    tools?: MapToolVM[]
    orientation?: 'vertical' | 'horizontal'
    disabled?: boolean
    ariaLabel?: string
  }>(),
  {
    tools: undefined,
    orientation: 'vertical',
    disabled: false,
    ariaLabel: '地图工具',
  },
)

const emit = defineEmits<{
  action: [action: MapToolAction]
}>()

const defaultTools: MapToolVM[] = [
  { id: 'zoom-in', label: '放大' },
  { id: 'zoom-out', label: '缩小' },
  { id: 'reset', label: '复位' },
  { id: 'fit', label: '适应窗口' },
]

const toolIcons: Record<MapToolAction, Component> = {
  'zoom-in': Plus,
  'zoom-out': Minus,
  reset: RefreshRight,
  fit: FullScreen,
}

const visibleTools = computed(() => props.tools ?? defaultTools)

function triggerAction(tool: MapToolVM) {
  if (props.disabled || tool.disabled) return
  emit('action', tool.id)
}
</script>

<template>
  <div
    class="map-toolbar"
    :class="`map-toolbar--${orientation}`"
    role="toolbar"
    :aria-label="ariaLabel"
    :aria-disabled="disabled"
  >
    <el-tooltip
      v-for="tool in visibleTools"
      :key="tool.id"
      :content="tool.label"
      :placement="orientation === 'vertical' ? 'left' : 'top'"
    >
      <button
        type="button"
        :aria-label="tool.label"
        :disabled="disabled || tool.disabled"
        @click="triggerAction(tool)"
      >
        <el-icon><component :is="toolIcons[tool.id]" /></el-icon>
      </button>
    </el-tooltip>
  </div>
</template>

<style scoped>
.map-toolbar {
  display: flex;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: white;
  box-shadow: 0 5px 16px rgba(35, 75, 69, 0.08);
}

.map-toolbar--vertical {
  flex-direction: column;
}

.map-toolbar button {
  display: grid;
  width: 32px;
  height: 31px;
  place-items: center;
  padding: 0;
  border: 0;
  color: var(--color-text-primary);
  background: white;
  cursor: pointer;
}

.map-toolbar--vertical button {
  border-bottom: 1px solid var(--color-border-light);
}

.map-toolbar--horizontal button {
  border-right: 1px solid var(--color-border-light);
}

.map-toolbar button:last-child {
  border: 0;
}

.map-toolbar button:hover:not(:disabled),
.map-toolbar button:focus-visible {
  color: var(--color-primary);
  background: var(--color-primary-pale);
}

.map-toolbar button:focus-visible {
  position: relative;
  z-index: 1;
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.map-toolbar button:disabled {
  color: #b9c6c2;
  cursor: not-allowed;
}
</style>
