<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import MapGisRiskSceneRuntime, {
  type MapGisRuntimeViewMode,
} from '@/components/risk-scene/MapGisRiskSceneRuntime.vue'
import { processedRiskAssetManifestUrl } from '@/generated/processedRiskManifest'
import {
  createRuntimeGridCollection,
  filterRuntimeGridCollection,
  type MapGisRuntimeGridCollection,
} from '@/map/mapGisRiskRuntimeModel'
import { createProcessedRiskRepository } from '@/repositories/processedRiskRepository'
import { riskLevelPresentation } from '@/config/mapPresentation'

type RuntimeComponent = InstanceType<typeof MapGisRiskSceneRuntime>
type ProbeScope = 'nansha' | 'guangzhou'

const repository = createProcessedRiskRepository(processedRiskAssetManifestUrl)
const runtime = ref<RuntimeComponent | null>(null)
const fullCollection = ref<MapGisRuntimeGridCollection | null>(null)
const scope = ref<ProbeScope>('nansha')
const viewMode = ref<MapGisRuntimeViewMode>('2d')
const selectedGridId = ref<string | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const runtimeStatus = ref('等待 MapGIS WebGL 初始化')
const initializationMs = ref<number | null>(null)

const visibleCollection = computed(() => {
  if (!fullCollection.value) return null
  return scope.value === 'nansha'
    ? filterRuntimeGridCollection(fullCollection.value, '440115')
    : fullCollection.value
})

const selectedFeature = computed(() =>
  fullCollection.value?.features.find((feature) => feature.id === selectedGridId.value) ?? null,
)

async function loadProbeData() {
  loading.value = true
  error.value = null
  try {
    const dataset = await repository.loadForecastDataset(2025, 3, 'historical-reconstruction')
    const collection = createRuntimeGridCollection(dataset)
    if (collection.features.length !== dataset.manifest.gridCount) {
      throw new Error(`网格数量不一致：${collection.features.length}/${dataset.manifest.gridCount}`)
    }
    fullCollection.value = collection
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '正式网格数据加载失败'
  } finally {
    loading.value = false
  }
}

function handleRuntimeReady(details: { gridCount: number; initializationMs: number }) {
  initializationMs.value = details.initializationMs
  runtimeStatus.value = `MapGIS MapboxGL 已初始化 · ${details.gridCount.toLocaleString()} 格`
}

function handleSelectGrid(gridId: string) {
  selectedGridId.value = gridId
}

onMounted(() => void loadProbeData())
</script>

<template>
  <section class="runtime-probe">
    <header class="runtime-probe__header">
      <div>
        <span>DEV ONLY · M7.1</span>
        <h1>MapGIS MapboxGL Runtime Proof</h1>
        <p>2025 Q3 历史风险重建 · 高度仅为视觉编码 · Ⅳ级风险不等同于 Gi* 正式热点</p>
      </div>
      <div class="runtime-probe__status">
        <strong>{{ runtimeStatus }}</strong>
        <small v-if="initializationMs !== null">初始化约 {{ initializationMs.toFixed(0) }} ms</small>
      </div>
    </header>

    <div class="runtime-probe__controls">
      <fieldset>
        <legend>网格范围</legend>
        <button type="button" :class="{ active: scope === 'nansha' }" @click="scope = 'nansha'">南沙真实子集</button>
        <button type="button" :class="{ active: scope === 'guangzhou' }" @click="scope = 'guangzhou'">广州全量 7,866 格</button>
      </fieldset>
      <fieldset>
        <legend>视图模式</legend>
        <button type="button" :class="{ active: viewMode === '2d' }" @click="viewMode = '2d'">二维 fill</button>
        <button type="button" :class="{ active: viewMode === '2.5d' }" @click="viewMode = '2.5d'">2.5D extrusion</button>
      </fieldset>
      <button type="button" @click="runtime?.fitAll()">适配范围</button>
      <button type="button" :disabled="!selectedGridId" @click="selectedGridId && runtime?.focusGrid(selectedGridId)">飞到选中网格</button>
      <button type="button" @click="runtime?.resetView()">视角复位</button>
      <button type="button" @click="selectedGridId = null">清除选择</button>
    </div>

    <div v-if="loading" class="runtime-probe__state">正在加载正式网格资产…</div>
    <div v-else-if="error" class="runtime-probe__state runtime-probe__state--error" role="alert">{{ error }}</div>
    <div v-else-if="visibleCollection" class="runtime-probe__body">
      <MapGisRiskSceneRuntime
        ref="runtime"
        :grid-collection="visibleCollection"
        :selected-grid-id="selectedGridId"
        :view-mode="viewMode"
        @select-grid="handleSelectGrid"
        @runtime-ready="handleRuntimeReady"
        @runtime-error="runtimeStatus = $event"
      />

      <aside class="runtime-probe__detail">
        <strong>Runtime Probe</strong>
        <dl>
          <div><dt>当前范围</dt><dd>{{ visibleCollection.features.length.toLocaleString() }} 格</dd></div>
          <div><dt>选择网格</dt><dd>{{ selectedGridId ?? '点击地图选择' }}</dd></div>
          <template v-if="selectedFeature">
            <div><dt>行政区</dt><dd>{{ selectedFeature.properties.district }}</dd></div>
            <div><dt>Rmax</dt><dd>{{ selectedFeature.properties.riskValue === null ? '—' : selectedFeature.properties.riskValue.toFixed(3) }}</dd></div>
            <div><dt>风险等级</dt><dd>{{ selectedFeature.properties.riskLevel === null ? '—' : riskLevelPresentation[selectedFeature.properties.riskLevel].label }}</dd></div>
            <div><dt>数据来源</dt><dd>历史风险重建</dd></div>
          </template>
        </dl>
        <p>展示高度为Ⅰ/Ⅱ/Ⅲ/Ⅳ级的固定视觉编码，不代表真实物理高度。</p>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.runtime-probe { display: grid; min-width: 0; gap: 14px; }
.runtime-probe__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
.runtime-probe__header span { color: var(--color-primary); font-size: 10px; font-weight: 800; letter-spacing: .14em; }
.runtime-probe__header h1 { margin: 3px 0; color: var(--color-text-primary); font-size: 23px; }
.runtime-probe__header p { color: var(--color-text-secondary); font-size: 12px; }
.runtime-probe__status { display: grid; flex: 0 0 auto; gap: 3px; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: 9px; background: white; }
.runtime-probe__status strong { color: var(--color-primary-dark); font-size: 11px; }
.runtime-probe__status small { color: var(--color-text-secondary); font-size: 9px; }
.runtime-probe__controls { display: flex; min-width: 0; align-items: end; flex-wrap: wrap; gap: 8px; padding: 10px; border: 1px solid var(--color-border); border-radius: 10px; background: white; }
.runtime-probe__controls fieldset { display: flex; gap: 4px; padding: 0; border: 0; }
.runtime-probe__controls legend { margin-bottom: 4px; color: var(--color-text-secondary); font-size: 9px; }
.runtime-probe__controls button { min-height: 30px; padding: 6px 10px; border: 1px solid var(--color-border); border-radius: 6px; color: var(--color-text-regular); background: white; cursor: pointer; font-size: 10px; }
.runtime-probe__controls button.active { color: white; border-color: var(--color-primary); background: var(--color-primary); }
.runtime-probe__controls button:disabled { cursor: not-allowed; opacity: .45; }
.runtime-probe__body { display: grid; min-width: 0; min-height: 600px; grid-template-columns: minmax(0, 1fr) 238px; gap: 12px; }
.runtime-probe__detail { align-self: start; padding: 14px; border: 1px solid var(--color-border); border-radius: 10px; background: white; }
.runtime-probe__detail > strong { color: var(--color-primary-dark); font-size: 13px; }
.runtime-probe__detail dl { display: grid; gap: 8px; margin: 12px 0; }
.runtime-probe__detail dl div { display: grid; gap: 2px; padding-bottom: 7px; border-bottom: 1px solid var(--color-border-light); }
.runtime-probe__detail dt { color: var(--color-text-secondary); font-size: 9px; }
.runtime-probe__detail dd { margin: 0; overflow-wrap: anywhere; color: var(--color-text-primary); font-size: 11px; font-weight: 700; }
.runtime-probe__detail p { color: var(--color-text-secondary); font-size: 9px; line-height: 1.6; }
.runtime-probe__state { min-height: 600px; display: grid; place-items: center; border: 1px solid var(--color-border); border-radius: 10px; color: var(--color-text-secondary); background: white; }
.runtime-probe__state--error { color: #a33c35; }
@media (max-width: 1400px) { .runtime-probe__body { min-height: 535px; grid-template-columns: minmax(0, 1fr) 210px; } }
</style>
