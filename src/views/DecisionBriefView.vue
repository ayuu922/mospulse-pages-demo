<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Back, Printer, Refresh } from '@element-plus/icons-vue'
import { processedReportAssetManifestUrl } from '@/generated/processedReportManifest'
import { createProcessedReportRepository } from '@/repositories/processedReportRepository'
import { createProcessedDecisionBrief } from '@/adapters/processedReportMapper'
import { useSpatialContextStore } from '@/stores/spatialContext'
import { buildSpatialRoute, spatialContextFromStore } from '@/router/spatialRouteContext'
import type { DecisionBriefVM } from '@/types/viewModels/report'

const store = useSpatialContextStore()
const { selectedQuarterId, selectedRegionId, selectedGridId } = storeToRefs(store)
const repository = createProcessedReportRepository(processedReportAssetManifestUrl)
const status = ref<'loading' | 'ready' | 'error'>('loading')
const errorMessage = ref('')
const brief = ref<DecisionBriefVM | null>(null)
const year = computed(() => Number(selectedQuarterId.value.slice(0, 4)))
const quarter = computed(() => Number(selectedQuarterId.value.slice(-1)) as 1 | 2 | 3 | 4)
const regionName = computed(() => store.regionOptions.find((item) => item.id === selectedRegionId.value)?.label ?? '广州市')
const backRoute = computed(() => buildSpatialRoute('/ai', spatialContextFromStore(store)))

async function loadBrief() {
  status.value = 'loading'
  brief.value = null
  errorMessage.value = ''
  try {
    const query = { year: year.value, quarter: quarter.value, regionId: selectedRegionId.value, regionName: regionName.value, gridId: selectedGridId.value }
    brief.value = createProcessedDecisionBrief(await repository.load(query), query)
    status.value = 'ready'
  } catch {
    status.value = 'error'
    errorMessage.value = '当前正式成果暂时无法生成，请重试。'
  }
}

function printBrief() {
  window.print()
}

function formatInteger(value: number) {
  return Math.round(value).toLocaleString('zh-CN')
}

function formatRmax(value: number) {
  return value.toFixed(2)
}

watch(() => [selectedQuarterId.value, selectedRegionId.value, selectedGridId.value], () => void loadBrief(), { immediate: true })
</script>

<template>
  <main class="brief-page">
    <header class="brief-toolbar no-print">
      <RouterLink :to="backRoute"><el-icon><Back /></el-icon>返回决策中心</RouterLink>
      <div class="brief-toolbar__actions">
        <span class="brief-print-hint">导出时请选择 A4 纵向，并关闭浏览器页眉和页脚。</span>
        <el-button :icon="Refresh" @click="loadBrief">重新加载</el-button>
        <el-button data-report-print type="primary" :icon="Printer" :disabled="status !== 'ready'" @click="printBrief">打印 / 保存 PDF</el-button>
      </div>
    </header>

    <section v-if="status === 'loading'" data-report-loading class="brief-state">正在生成当前空间上下文研判简报…</section>
    <el-result v-else-if="status === 'error'" data-report-error icon="error" title="研判简报暂不可用" :sub-title="errorMessage">
      <template #extra><el-button data-report-retry @click="loadBrief">重试</el-button></template>
    </el-result>

    <article v-else-if="brief" class="brief-sheet" :class="{ 'brief-sheet--regional': !brief.context.gridId }">
      <header class="brief-masthead">
        <div class="brief-brand" data-brief-brand>
          <strong>蚊风而动 MosPulse</strong>
          <span>{{ brief.header.subtitle }}</span>
        </div>
        <h1>{{ brief.header.title }}</h1>
        <p class="brief-meta">
          {{ brief.context.regionName }} · {{ brief.context.periodLabel }}<template v-if="brief.context.gridId"> · 网格 {{ brief.context.gridId }}</template>
        </p>
      </header>

      <section data-brief-section="conclusion" class="brief-section brief-conclusion" aria-labelledby="brief-conclusion-title">
        <h2 id="brief-conclusion-title">研判结论</h2>
        <p>{{ brief.conclusion }}</p>
      </section>

      <section data-brief-section="evidence" class="brief-section" aria-labelledby="brief-evidence-title">
        <h2 id="brief-evidence-title">关键证据</h2>
        <div class="brief-evidence-grid" :class="{ 'brief-evidence-grid--regional': !brief.context.gridId }">
          <div class="brief-evidence-item"><span>{{ brief.context.gridId ? '风险' : '平均风险' }}</span><strong><template v-if="brief.context.gridId">{{ brief.risk.level }} · Rmax {{ formatRmax(brief.risk.value) }}</template><template v-else>Rmax {{ formatRmax(brief.risk.value) }}</template></strong><small>{{ brief.risk.valueSourceLabel }}</small></div>
          <div v-if="brief.context.gridId" class="brief-evidence-item"><span>Gi*</span><strong>{{ brief.hotspot.giClass }}</strong><small>热点统计</small></div>
          <div v-if="brief.context.gridId" class="brief-evidence-item"><span>LISA</span><strong>{{ brief.hotspot.lisaCluster }}</strong><small>热点变化：{{ brief.hotspot.persistence }}</small></div>
          <div v-else class="brief-evidence-item"><span>正式热点</span><strong>{{ formatInteger(brief.hotspot.formalHotspotCount) }} 格</strong><small>Gi* 统计</small></div>
          <div class="brief-evidence-item"><span>人口暴露</span><strong>{{ formatInteger(brief.exposure.population) }} 人</strong><small>当前范围</small></div>
          <div class="brief-evidence-item"><span>重点场所</span><div class="brief-place-counts" aria-label="重点场所数量"><span data-brief-place-count class="brief-place-count">学校 {{ formatInteger(brief.exposure.schools) }} 处、</span><span data-brief-place-count class="brief-place-count">医院 {{ formatInteger(brief.exposure.hospitals) }} 处、</span><span data-brief-place-count class="brief-place-count">市场 {{ formatInteger(brief.exposure.markets) }} 处</span></div><small>正式暴露统计</small></div>
        </div>
      </section>

      <section v-if="brief.microhabitat?.attribution?.length" data-brief-section="environment" class="brief-section" aria-labelledby="brief-environment-title">
        <h2 id="brief-environment-title">环境关联线索</h2>
        <p class="brief-section-note">以下为季度模型关联强度与方向，不代表因果影响。</p>
        <ul class="brief-attribution-list">
          <li v-for="item in brief.microhabitat.attribution" :key="item.label">
            <strong>{{ item.label }}</strong><span>{{ item.direction === 'higher' ? '正向' : '负向' }}关联 · {{ item.strength.toFixed(2) }}</span>
          </li>
        </ul>
      </section>
      <section v-else-if="brief.context.periodType === 'future_outlook' && brief.microhabitat" data-brief-section="environment" class="brief-section" aria-labelledby="brief-environment-title">
        <h2 id="brief-environment-title">静态微生境背景</h2>
        <p class="brief-section-note">2026风险展望仅保留静态微生境背景，不提供正式环境归因。</p>
      </section>

      <section data-brief-section="decision" class="brief-section" aria-labelledby="brief-decision-title">
        <h2 id="brief-decision-title">核查建议</h2>
        <div class="brief-priority"><strong>{{ brief.decision.priorityLabel }}</strong><span>{{ brief.decision.priorityMeaning }}</span></div>
        <ol v-if="brief.decision.actions.length" class="brief-action-list">
          <li v-for="action in brief.decision.actions" :key="action.id"><strong>{{ action.title }}</strong><span>{{ action.description }}</span></li>
        </ol>
        <p v-else class="brief-section-note">当前范围暂无可用核查建议，请返回决策助手查看。</p>
        <p v-if="brief.decision.hasMoreActions" class="brief-section-note">更多建议可在 MosPulse 决策助手中查看。</p>
      </section>

      <section data-brief-section="data-boundary" class="brief-section brief-data-boundary" aria-labelledby="brief-data-title">
        <h2 id="brief-data-title">数据说明与使用边界</h2>
        <p>{{ brief.sources.join('；') }}</p>
        <p v-if="brief.limitations.length">{{ brief.limitations.join('；') }}</p>
        <footer class="brief-footer">本简报用于辅助空间研判与现场核查安排，不替代专业处置决定。</footer>
      </section>
    </article>
  </main>
</template>

<style scoped>
.brief-page{padding:20px;background:#edf3f0;color:var(--color-text-primary)}
.brief-toolbar{display:flex;max-width:210mm;align-items:center;justify-content:space-between;margin:0 auto 14px}
.brief-toolbar a{display:flex;align-items:center;gap:5px;color:var(--color-primary-dark);font-size:14px;text-decoration:none}
.brief-toolbar__actions{display:flex;align-items:center;gap:8px}
.brief-print-hint{color:var(--color-text-secondary);font-size:13px}
.brief-state{display:grid;place-items:center;font-size:15px}
.brief-sheet{box-sizing:border-box;width:min(100%,210mm);margin:0 auto;padding:12mm 16mm 0;background:#fffdf9;box-shadow:0 12px 36px rgba(22,57,51,.1);print-color-adjust:exact;-webkit-print-color-adjust:exact}
.brief-masthead{padding-bottom:10px;border-bottom:2px solid var(--color-primary-dark)}
.brief-brand{display:flex;align-items:baseline;gap:12px;color:var(--color-primary-dark)}
.brief-brand strong{font-size:18px;letter-spacing:.01em}.brief-brand span{color:var(--color-text-secondary);font-size:13px}
.brief-sheet h1{margin:10px 0 6px;color:var(--color-text-primary);font-size:28px;line-height:1.2}
.brief-meta{margin:0;color:var(--color-text-secondary);font-size:14px}
.brief-section{padding:10px 0;border-bottom:1px solid #dce7e3}
.brief-section h2{margin:0 0 6px;color:#174f48;font-size:18px;line-height:1.3}
.brief-section p{margin:0;font-size:14px;line-height:1.65}.brief-conclusion p{font-size:16px;line-height:1.65}
.brief-evidence-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 16px}.brief-evidence-grid--regional{grid-template-columns:repeat(2,minmax(0,1fr))}
.brief-evidence-item{min-width:0;padding:8px 0;border-top:2px solid #cfe1dc}
.brief-evidence-item span,.brief-evidence-item small{display:block;color:var(--color-text-secondary);font-size:13px}.brief-evidence-item strong{display:block;margin:4px 0;color:var(--color-text-primary);font-size:16px;line-height:1.35}.brief-evidence-item small{font-size:12px}.brief-place-counts{display:flex;flex-wrap:wrap;gap:5px 14px;margin:4px 0}.brief-place-counts .brief-place-count{display:inline;color:var(--color-text-primary);font-size:15px;line-height:1.4;white-space:nowrap}
.brief-section-note{color:var(--color-text-secondary);font-size:13px!important}.brief-attribution-list,.brief-action-list{margin:6px 0 0;padding-left:22px}.brief-attribution-list li,.brief-action-list li{padding:3px 0;font-size:14px;line-height:1.45}.brief-attribution-list li{display:flex;justify-content:space-between;gap:16px}.brief-attribution-list li span{color:var(--color-text-secondary)}
.brief-priority{display:flex;align-items:baseline;gap:12px;margin-bottom:6px}.brief-priority strong{color:var(--color-primary-dark);font-size:16px}.brief-priority span{color:var(--color-text-secondary);font-size:13px}.brief-action-list li span{margin-left:6px}.brief-data-boundary p+p{margin-top:4px}
.brief-footer{padding-top:8px;color:var(--color-text-secondary);font-size:13px;line-height:1.45}
@media(max-width:700px){.brief-page{padding:12px}.brief-toolbar{align-items:flex-start;flex-direction:column;gap:10px}.brief-toolbar__actions{width:100%;flex-wrap:wrap}.brief-print-hint{width:100%}.brief-sheet{width:100%;padding:24px 20px 0}.brief-evidence-grid{grid-template-columns:1fr 1fr}.brief-attribution-list li{align-items:flex-start;flex-direction:column;gap:2px}}
@media print{
  @page{size:A4 portrait;margin:0}
  :global(html),:global(body){width:210mm;margin:0!important}
  :global(.app-shell){width:210mm}
  :global(.app-shell>header),:global(.app-shell__sidebar){display:none!important}
  :global(.app-shell__body){display:block!important}
  :global(.app-shell__main){padding:0!important}
  :global(.app-shell__content){width:100%!important;max-width:none!important}
  .no-print{display:none!important}
  .brief-page{box-sizing:border-box;width:210mm;padding:0;background:#fff}
  .brief-sheet{width:210mm;margin:0;padding:12mm 16mm 0;box-shadow:none}
}
</style>
