<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import type {
  GlobalSearchCatalogEntry,
  GlobalSearchGridResult,
  GlobalSearchGridValidationState,
  GlobalSearchResult,
} from '@/types/globalSearch'
import {
  isCompleteGridQuery,
  normalizeGridQuery,
  searchGlobalCatalog,
} from '@/utils/globalSearch'

const props = withDefaults(defineProps<{
  catalog: readonly GlobalSearchCatalogEntry[]
  gridState?: GlobalSearchGridValidationState
  navigationError?: string | null
}>(), {
  gridState: () => ({
    status: 'idle',
    query: '',
    result: null,
    message: null,
  }),
  navigationError: null,
})

const emit = defineEmits<{
  select: [result: GlobalSearchResult]
  'validate-grid': [gridId: string]
}>()

let instanceCounter = 0
const instanceId = ++instanceCounter
const listboxId = `global-search-listbox-${instanceId}`

const rootRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const query = ref('')
const isOpen = ref(false)
const activeIndex = ref(-1)
const isComposing = ref(false)
const lastRequestedGridQuery = ref<string | null>(null)

const normalizedGridStateQuery = computed(() => normalizeGridQuery(props.gridState.query))
const currentGridQuery = computed(() => normalizeGridQuery(query.value))
const hasCurrentGridResult = computed(() => (
  props.gridState.status === 'success'
  && props.gridState.result !== null
  && normalizedGridStateQuery.value === currentGridQuery.value
))
const currentGridResult = computed<GlobalSearchGridResult | null>(() => (
  hasCurrentGridResult.value ? props.gridState.result : null
))
const matchGroups = computed(() => searchGlobalCatalog(query.value, props.catalog, currentGridResult.value))
const flatResults = computed<GlobalSearchResult[]>(() => [
  ...matchGroups.value.featureMetric,
  ...matchGroups.value.district,
  ...matchGroups.value.grid,
])
const hasQuery = computed(() => query.value.trim().length > 0)
const showResults = computed(() => isOpen.value && flatResults.value.length > 0)
const activeOptionId = computed(() => (
  activeIndex.value >= 0 && activeIndex.value < flatResults.value.length
    ? `global-search-option-${instanceId}-${activeIndex.value}`
    : ''
))
const isCurrentGridQuery = computed(() => isCompleteGridQuery(query.value))
const showGridLoading = computed(() => (
  isCurrentGridQuery.value
  && props.gridState.status === 'loading'
  && normalizedGridStateQuery.value === currentGridQuery.value
))
const showGridError = computed(() => (
  isCurrentGridQuery.value
  && props.gridState.status === 'error'
  && normalizedGridStateQuery.value === currentGridQuery.value
))
const noMatchAnnouncement = computed(() => (
  hasQuery.value && !showResults.value && !showGridLoading.value && !showGridError.value
    ? '无匹配结果'
    : ''
))

function requestGridValidation(): void {
  if (isComposing.value || !isCurrentGridQuery.value) {
    if (!isCurrentGridQuery.value) lastRequestedGridQuery.value = null
    return
  }

  const normalized = currentGridQuery.value
  if (lastRequestedGridQuery.value === normalized) return
  lastRequestedGridQuery.value = normalized
  emit('validate-grid', normalized)
}

function onInput(event: Event): void {
  const target = event.target as HTMLInputElement
  query.value = target.value
  isOpen.value = hasQuery.value
  activeIndex.value = -1
  requestGridValidation()
}

function onCompositionStart(): void {
  isComposing.value = true
}

function onCompositionEnd(event: CompositionEvent): void {
  isComposing.value = false
  onInput(event)
}

function selectResult(result: GlobalSearchResult): void {
  emit('select', result)
  query.value = ''
  isOpen.value = false
  activeIndex.value = -1
  lastRequestedGridQuery.value = null
  void nextTick(() => inputRef.value?.focus())
}

function moveActive(delta: number): void {
  if (!flatResults.value.length) return
  const next = activeIndex.value < 0
    ? delta > 0 ? 0 : flatResults.value.length - 1
    : (activeIndex.value + delta + flatResults.value.length) % flatResults.value.length
  activeIndex.value = next
}

function onKeydown(event: KeyboardEvent): void {
  const composingNavigationKey = isComposing.value || event.isComposing
  if (composingNavigationKey && ['Enter', 'ArrowDown', 'ArrowUp'].includes(event.key)) return

  if (event.key === 'ArrowDown') {
    if (!showResults.value) return
    event.preventDefault()
    moveActive(1)
    return
  }
  if (event.key === 'ArrowUp') {
    if (!showResults.value) return
    event.preventDefault()
    moveActive(-1)
    return
  }
  if (event.key === 'Enter') {
    if (activeIndex.value < 0) return
    const result = flatResults.value[activeIndex.value]
    if (!result) return
    event.preventDefault()
    selectResult(result)
    return
  }
  if (event.key === 'Escape') {
    isOpen.value = false
    activeIndex.value = -1
  }
}

function clearQuery(): void {
  query.value = ''
  isOpen.value = false
  activeIndex.value = -1
  lastRequestedGridQuery.value = null
  void nextTick(() => inputRef.value?.focus())
}

function retryGridValidation(): void {
  if (!isCurrentGridQuery.value) return
  lastRequestedGridQuery.value = null
  requestGridValidation()
}

function toggleMobileSearch(): void {
  isOpen.value = !isOpen.value
  if (isOpen.value) void nextTick(() => inputRef.value?.focus())
}

function closeOnOutsidePointer(event: MouseEvent): void {
  const target = event.target as Node | null
  if (rootRef.value && (target === document || (target && !rootRef.value.contains(target)))) {
    isOpen.value = false
    activeIndex.value = -1
  }
}

onMounted(() => document.addEventListener('mousedown', closeOnOutsidePointer))
onBeforeUnmount(() => document.removeEventListener('mousedown', closeOnOutsidePointer))
</script>

<template>
  <div ref="rootRef" class="global-search" data-global-search>
    <button
      class="global-search__mobile-trigger"
      type="button"
      data-global-search-mobile-trigger
      :aria-expanded="isOpen"
      aria-controls="global-search-input-panel"
      aria-label="打开全局搜索"
      @click="toggleMobileSearch"
    >
      搜索
    </button>

    <div id="global-search-input-panel" class="global-search__panel" :class="{ 'is-open': isOpen }">
      <div class="global-search__control-row" data-global-search-control-row>
        <label class="global-search__label" :for="`global-search-input-${instanceId}`">全局搜索</label>
        <div class="global-search__input-column" data-global-search-input-column>
          <div class="global-search__input-wrap">
          <input
            :id="`global-search-input-${instanceId}`"
            ref="inputRef"
            class="global-search__input"
            data-global-search-input
            type="search"
            role="combobox"
            autocomplete="off"
            :value="query"
            placeholder="搜索区域、指标或功能"
            :aria-expanded="showResults"
            :aria-controls="listboxId"
            :aria-activedescendant="activeOptionId"
            @input="onInput"
            @keydown="onKeydown"
            @compositionstart="onCompositionStart"
            @compositionend="onCompositionEnd"
          >
          <button
            v-if="hasQuery"
            class="global-search__clear"
            type="button"
            data-global-search-clear
            aria-label="清空搜索"
            @click="clearQuery"
            >
            ×
          </button>
          </div>
        </div>
      </div>

      <div
        v-if="showGridLoading"
        class="global-search__status"
        data-global-search-status="loading"
        role="status"
      >
        正在验证网格…
      </div>
      <div
        v-else-if="showGridError"
        class="global-search__status global-search__status--error"
        data-global-search-status="error"
        role="alert"
      >
        <span>{{ props.gridState.message || '网格验证失败' }}</span>
        <button type="button" data-global-search-retry @click="retryGridValidation">重试</button>
      </div>
      <div
        v-else-if="props.navigationError"
        class="global-search__status global-search__status--error"
        data-global-search-navigation-error
        role="alert"
      >
        {{ props.navigationError }}
      </div>

      <div
        v-if="showResults"
        :id="listboxId"
        class="global-search__results"
        role="listbox"
        aria-label="搜索结果"
      >
        <button
          v-for="(result, index) in flatResults"
          :id="`global-search-option-${instanceId}-${index}`"
          :key="result.id"
          class="global-search__result"
          type="button"
          role="option"
          :aria-selected="activeIndex === index"
          @mousedown.prevent
          @click="selectResult(result)"
        >
          <span class="global-search__result-title">{{ result.title }}</span>
          <span class="global-search__result-description">{{ result.description }}</span>
        </button>
      </div>

      <span class="visually-hidden" aria-live="polite">{{ noMatchAnnouncement }}</span>
    </div>
  </div>
</template>

<style scoped>
.global-search {
  position: relative;
  min-width: 0;
}

.global-search__panel {
  position: relative;
  min-width: 0;
}

.global-search__control-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: var(--space-2, 8px);
}

.global-search__input-column {
  min-width: 0;
  width: 100%;
  flex: 1 1 auto;
}

.global-search__label {
  display: block;
  flex: 0 0 auto;
  margin-bottom: 0;
  color: var(--color-text-secondary, #61716d);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.global-search__input-wrap {
  position: relative;
  min-width: 0;
}

.global-search__input {
  display: block;
  width: 100%;
  min-width: 0;
  height: 36px;
  padding: 0 34px 0 12px;
  border: 1px solid var(--color-border, #d8e2de);
  border-radius: 8px;
  color: var(--color-text-primary, #1d302c);
  background: #fff;
  font: inherit;
}

.global-search__input:focus {
  outline: 2px solid color-mix(in srgb, var(--color-primary, #0c8a7b) 35%, transparent);
  outline-offset: 1px;
}

.global-search__clear {
  position: absolute;
  top: 50%;
  right: 8px;
  width: 22px;
  height: 22px;
  transform: translateY(-50%);
  border: 0;
  color: var(--color-text-secondary, #61716d);
  background: transparent;
  cursor: pointer;
}

.global-search__results {
  position: absolute;
  z-index: 50;
  inset: calc(100% + 8px) 0 auto auto;
  width: clamp(420px, 32vw, 480px);
  max-height: 420px;
  overflow-y: auto;
  padding: 4px;
  border: 1px solid var(--color-border, #d8e2de);
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 12px 28px rgb(27 54 48 / 16%);
}

.global-search__result {
  display: grid;
  width: 100%;
  gap: 2px;
  padding: 8px 10px;
  border: 0;
  border-radius: 7px;
  color: inherit;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.global-search__result:hover,
.global-search__result[aria-selected='true'] {
  background: var(--color-primary-pale, #e8f5f1);
}

.global-search__result-title {
  color: var(--color-text-primary, #1d302c);
  font-size: 13px;
  font-weight: 700;
}

.global-search__result-description {
  overflow: hidden;
  color: var(--color-text-secondary, #61716d);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.global-search__status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  color: var(--color-text-secondary, #61716d);
  font-size: 11px;
}

.global-search__status--error {
  color: var(--color-danger, #b54747);
}

.global-search__status button {
  border: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
  text-decoration: underline;
}

.global-search__mobile-trigger {
  display: none;
}

.visually-hidden {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  overflow: hidden !important;
  clip: rect(0 0 0 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}

@media (max-width: 767px) {
  .global-search__mobile-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--color-border, #d8e2de);
    border-radius: 7px;
    color: var(--color-primary-dark, #05645c);
    background: #fff;
    font-size: 12px;
  }

  .global-search__panel {
    display: none;
  }

  .global-search__panel.is-open {
    display: block;
    position: absolute;
    z-index: 60;
    top: calc(100% + 6px);
    right: calc(-1 * (var(--space-4, 16px) + 34px));
    width: min(92vw, 360px);
    padding: 10px;
    border: 1px solid var(--color-border, #d8e2de);
    border-radius: 10px;
    background: #fff;
    box-shadow: 0 12px 28px rgb(27 54 48 / 16%);
  }

  .global-search__control-row {
    display: block;
  }

  .global-search__label {
    margin-bottom: 4px;
  }

  .global-search__results {
    inset-inline: 0 auto;
    width: min(calc(100vw - 32px), 420px);
    max-height: 45vh;
    box-shadow: none;
  }
}
</style>
