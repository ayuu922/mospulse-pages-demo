<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  resolveMapGisWebClientConfig,
  type MapGisWebClientBasemapId,
} from '@/config/mapGisWebClient'
import { createMapGisWebClientRuntime } from '@/map/mapGisWebClientRuntime'

const viewId = 'mapgis-official-basemap-probe-view'
const guangzhouExtent = { xmin: 112.9, ymin: 22.5, xmax: 114.1, ymax: 23.9 }
const config = resolveMapGisWebClientConfig(import.meta.env)
const runtime = createMapGisWebClientRuntime()
const activeBasemapId = ref<MapGisWebClientBasemapId>(config.defaultBasemapId)
const status = ref('等待 MapGIS WebClient 初始化')
const error = ref<string | null>(null)
let resizeObserver: ResizeObserver | null = null

function switchBasemap(id: MapGisWebClientBasemapId) {
  try {
    runtime.switchBasemap(id)
    activeBasemapId.value = id
    status.value = `同一 MapView 已切换至${config.basemaps[id].label}`
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '底图切换失败'
  }
}

onMounted(() => {
  if (!config.configured || !config.tokenValue) {
    error.value = 'VITE_MAPGIS_BASEMAP_TOKEN 未配置；Probe 不会发起带空密钥的底图请求。'
    status.value = '等待本地环境配置'
    return
  }

  try {
    runtime.create({
      viewId,
      basemaps: config.basemaps,
      defaultBasemapId: config.defaultBasemapId,
      tokenKey: config.tokenKey,
      tokenValue: config.tokenValue,
      spatialReferenceWkid: config.spatialReferenceWkid,
      resetExtent: guangzhouExtent,
    })
    resizeObserver = new ResizeObserver(() => runtime.resize())
    const container = document.getElementById(viewId)
    if (container) resizeObserver.observe(container)
    status.value = '单 MapView 已创建，默认显示标准地图'
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'MapGIS 双底图 Probe 初始化失败'
    status.value = 'Probe 初始化失败'
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  runtime.destroy()
})
</script>

<template>
  <section class="basemap-probe">
    <header>
      <div>
        <span>DEV ONLY · M8.3B-1</span>
        <h1>MapGIS WebClient Dual Basemap Probe</h1>
        <p>仅验证 Map、MapView、Basemap 与四个 WMTSLayer；不读取 Risk、Scene 或 processed 数据。</p>
      </div>
      <div class="basemap-probe__summary" :data-basemap-id="activeBasemapId">
        <strong>{{ config.basemaps[activeBasemapId].label }}</strong>
        <small>{{ status }}</small>
      </div>
    </header>

    <div v-if="error" class="basemap-probe__error" role="alert">{{ error }}</div>

    <div class="basemap-probe__body">
      <div :id="viewId" class="basemap-probe__map" aria-label="MapGIS 标准与影像底图测试地图" />
      <aside>
        <h2>底图切换</h2>
        <div class="basemap-probe__switcher" role="group" aria-label="底图类型">
          <button
            v-for="basemap in config.basemaps"
            :key="basemap.id"
            type="button"
            :class="{ active: activeBasemapId === basemap.id }"
            :data-basemap-switch="basemap.id"
            @click="switchBasemap(basemap.id)"
          >
            {{ basemap.label }}
          </button>
        </div>

        <article>
          <strong>标准地图</strong>
          <span>vec_c + cva_c</span>
          <small>矢量底图与中文注记，共用经纬度矩阵集。</small>
        </article>
        <article>
          <strong>影像地图</strong>
          <span>img_c + cia_c</span>
          <small>影像底图与中文注记，共用经纬度矩阵集。</small>
        </article>

        <dl>
          <div><dt>对象链</dt><dd>Map → MapView（单实例）</dd></div>
          <div><dt>切换方式</dt><dd>map.basemap 引用替换</dd></div>
          <div><dt>协议</dt><dd>WMTS</dd></div>
          <div><dt>坐标系</dt><dd>WKID {{ config.spatialReferenceWkid }}</dd></div>
          <div><dt>密钥</dt><dd>{{ config.configured ? '已由环境变量注入' : '未配置' }}</dd></div>
        </dl>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.basemap-probe { display: grid; min-width: 0; gap: 14px; }
.basemap-probe header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
.basemap-probe header span { color: var(--color-primary); font-size: 10px; font-weight: 800; letter-spacing: .14em; }
.basemap-probe h1 { margin: 3px 0; color: var(--color-text-primary); font-size: 23px; }
.basemap-probe p { margin: 0; color: var(--color-text-secondary); font-size: 12px; }
.basemap-probe__summary { display: grid; flex: 0 0 auto; gap: 4px; min-width: 250px; padding: 11px 13px; border: 1px solid var(--color-border); border-radius: 9px; background: white; }
.basemap-probe__summary strong { color: var(--color-primary-dark); font-size: 12px; }
.basemap-probe__summary small { color: var(--color-text-secondary); font-size: 9px; }
.basemap-probe__error { padding: 10px 12px; border: 1px solid #e3aaa5; border-radius: 8px; color: #9d3933; background: #fff6f5; font-size: 11px; }
.basemap-probe__body { display: grid; min-width: 0; min-height: 620px; grid-template-columns: minmax(0, 1fr) 290px; gap: 12px; }
.basemap-probe__map { min-width: 0; min-height: 620px; overflow: hidden; border: 1px solid var(--color-border); border-radius: 10px; background: #eaf2ef; }
.basemap-probe aside { align-self: start; display: grid; gap: 8px; padding: 14px; border: 1px solid var(--color-border); border-radius: 10px; background: white; }
.basemap-probe aside h2 { margin: 0 0 3px; color: var(--color-text-primary); font-size: 14px; }
.basemap-probe__switcher { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.basemap-probe__switcher button { padding: 8px; border: 1px solid var(--color-border); border-radius: 7px; color: var(--color-text-secondary); background: #fff; cursor: pointer; font: inherit; font-size: 10px; }
.basemap-probe__switcher button.active { border-color: var(--color-primary); color: var(--color-primary-dark); background: rgba(232, 246, 241, .7); font-weight: 700; }
.basemap-probe article { display: grid; gap: 5px; padding: 9px; border: 1px solid var(--color-border-light); border-radius: 7px; background: #fafcfb; }
.basemap-probe article strong, .basemap-probe dt { color: var(--color-text-primary); font-size: 10px; font-weight: 700; }
.basemap-probe article span { color: var(--color-primary); font-size: 10px; font-weight: 700; }
.basemap-probe article small, .basemap-probe dd { margin: 0; color: var(--color-text-secondary); font-size: 9px; }
.basemap-probe dl { display: grid; gap: 6px; margin: 5px 0 0; padding-top: 10px; border-top: 1px solid var(--color-border-light); }
.basemap-probe dl > div { display: flex; justify-content: space-between; gap: 8px; }
@media (max-width: 1100px) {
  .basemap-probe__body { grid-template-columns: 1fr; }
}
</style>
