<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Document, Loading } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { dataAdapter as activeDataAdapter } from '@/adapters'
import { useAdapterResource } from '@/composables/useAdapterResource'
import { useDecisionAssistant } from '@/composables/useDecisionAssistant'
import DecisionConversation from '@/components/ai-decision/DecisionConversation.vue'
import DecisionSupportPanel from '@/components/ai-decision/DecisionSupportPanel.vue'
import { useSpatialContextStore } from '@/stores/spatialContext'
import { buildDecisionContextId, decisionAssistantService } from '@/services/decisionAssistantService'
import { resolveAiScopeFromSpatialContext } from '@/router/spatialPageContext'
import { buildSpatialRoute, spatialContextFromStore } from '@/router/spatialRouteContext'
import type { DecisionAssistantRequest } from '@/types/decisionAssistant'
import type { QuarterNumber, RegionId } from '@/types/viewModels/common'
import { buildConversationHistory } from '@/types/viewModels/aiDecision'
import type { AiDecisionPageVM, AiDecisionQueryVM, DecisionMessageVM, DecisionScopeVM } from '@/types/viewModels/aiDecision'

const years = [2022, 2023, 2024, 2025, 2026] as const
const quarters: readonly QuarterNumber[] = [1, 2, 3, 4]
const spatialContextStore = useSpatialContextStore()
const { selectedRegionId, selectedQuarterId, selectedGridId } = storeToRefs(spatialContextStore)
const selectedScope = ref<DecisionScopeVM>(
  resolveAiScopeFromSpatialContext(selectedGridId.value, 'district'),
)
const messages = ref<DecisionMessageVM[]>([])
const lastFailedQuestion = ref('')
const assistant = useDecisionAssistant((request, signal) => decisionAssistantService.ask(request, signal))

const { data: decisionPage, status: adapterStatus, execute: loadAiDecision } = useAdapterResource<AiDecisionQueryVM, AiDecisionPageVM>((query) => activeDataAdapter.loadAiDecision(query))

const regionModel = computed<RegionId>({ get: () => selectedRegionId.value, set: (value) => spatialContextStore.setRegionId(value) })
const selectedYear = computed({
  get: () => Number(selectedQuarterId.value.slice(0, 4)),
  set: (year: number) => spatialContextStore.setQuarterId(`${year}-Q${selectedQuarterNumber.value}`),
})
const selectedQuarterNumber = computed<QuarterNumber>({
  get: () => Number(selectedQuarterId.value.slice(-1)) as QuarterNumber,
  set: (quarter) => spatialContextStore.setQuarterId(`${selectedYear.value}-Q${quarter}`),
})
const contextSummaryLabel = computed(() => {
  const page = decisionPage.value
  if (!page) return '正在加载'
  const scopeLabel = selectedScope.value === 'grid'
    ? `网格 ${page.selectedGrid?.id ?? '待选择'}`
    : '区县研判'
  return [
    page.context.regionLabel,
    `${selectedYear.value}年第${selectedQuarterNumber.value}季度`,
    scopeLabel,
    page.context.riskSourceLabel,
  ].join(' · ')
})
const reportRoute = computed(() => buildSpatialRoute('/report', spatialContextFromStore(spatialContextStore)))

function selectedRegionLabel() {
  return spatialContextStore.regionOptions.find((region) => region.id === selectedRegionId.value)?.label ?? '广州市'
}

function pendingContextId() {
  if (selectedScope.value === 'grid') {
    return selectedGridId.value
      ? buildDecisionContextId({ scope: 'grid', year: selectedYear.value, quarter: selectedQuarterNumber.value, gridId: selectedGridId.value })
      : ''
  }
  return buildDecisionContextId({ scope: 'district', year: selectedYear.value, quarter: selectedQuarterNumber.value, district: selectedRegionLabel() })
}

function currentContextId(page: AiDecisionPageVM) {
  const identity = {
    scope: selectedScope.value,
    year: selectedYear.value,
    quarter: selectedQuarterNumber.value,
    gridId: page.selectedGrid?.id,
    district: page.context.regionLabel,
  }
  return buildDecisionContextId(identity)
}

function buildQuery(): AiDecisionQueryVM {
  return { regionId: selectedRegionId.value, quarterId: selectedQuarterId.value, scope: selectedScope.value, question: '', selectedGridId: selectedGridId.value }
}

async function reloadDecisionContext() {
  // 筛选值一变化就先失效旧请求；不能等新分片加载完成，否则迟到回答可能短暂落入新上下文。
  assistant.switchContext(pendingContextId())
  messages.value = []
  lastFailedQuestion.value = ''
  const page = await loadAiDecision(buildQuery())
  if (!page) {
    messages.value = []
    return
  }
  if (selectedScope.value === 'grid' && !page.selectedGrid) {
    // 语法合法但不属于当前正式分片的深链网格不能继续留在URL；回退区县范围而不伪造网格事实。
    spatialContextStore.selectGrid(null)
    selectedScope.value = 'district'
    messages.value = []
    assistant.switchContext('')
    return
  }
  assistant.switchContext(currentContextId(page))
  messages.value = []
}

function timeLabel() {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
}

async function askQuestion(question: string, options: { recordUser?: boolean; replaceAssistantId?: string } = {}) {
  if (assistant.loading.value) return
  if (!decisionPage.value) return
  if (selectedScope.value === 'grid' && !decisionPage.value.selectedGrid) {
    ElMessage.warning('请先从右侧重点网格选择一个网格')
    return
  }
  const historyMessages = options.replaceAssistantId
    ? messages.value.filter((message) => message.id !== options.replaceAssistantId)
    : messages.value
  const conversationHistory = buildConversationHistory(historyMessages)
  const createdAt = timeLabel()
  const request: DecisionAssistantRequest = {
    schemaVersion: 'mosquitoai_decision_assistant_request_v1', question,
    contextId: currentContextId(decisionPage.value), scope: selectedScope.value,
    year: selectedYear.value, quarter: selectedQuarterNumber.value,
    gridId: decisionPage.value.selectedGrid?.id,
     district: selectedScope.value === 'district' ? decisionPage.value.context.regionLabel : undefined,
     focusDistrict: selectedScope.value === 'district' ? (assistant.focusDistrict.value ?? undefined) : undefined,
     detailLevel: question.includes('详细') ? 'expanded' : 'normal',
    conversationHistory,
  }
  if (options.recordUser !== false) {
    messages.value.push({ id: `USER-${Date.now()}`, role: 'user', createdAt, content: question, historyEligible: true })
  }
  lastFailedQuestion.value = question
  try {
    const response = await assistant.ask(request)
    if (!response) return
    if (options.replaceAssistantId) {
      messages.value = messages.value.filter((message) => message.id !== options.replaceAssistantId)
    }
     messages.value.push({ id: `ANSWER-${Date.now()}`, role: 'assistant', createdAt: timeLabel(),
       content: response.answer, responseSource: response.responseSource, answerBasis: response.answerBasis,
       resolvedContext: response.resolvedContext,
       sourceQuestion: question, historyEligible: true })
    lastFailedQuestion.value = ''
  } catch {
    // 可见错误由聊天组件统一展示；右侧正式证据不受助手服务异常影响。
  }
}

async function regenerateQuestion(question: string) {
  const target = [...messages.value].reverse().find((message) => message.role === 'assistant' && (message.sourceQuestion ?? message.content) === question)
  await askQuestion(question, { recordUser: false, replaceAssistantId: target?.id })
}

async function retryQuestion() {
  if (lastFailedQuestion.value) await askQuestion(lastFailedQuestion.value, { recordUser: false })
}

function clearConversation() {
  if (assistant.loading.value) return
  messages.value = []
  lastFailedQuestion.value = ''
  ElMessage.success('当前决策问答已清空')
}

async function copyAnswer(content: string) {
  try { await navigator.clipboard.writeText(content); ElMessage.success('决策回答已复制') }
  catch { ElMessage.warning('当前浏览器未允许剪贴板访问') }
}

function selectGrid(gridId: string) {
  selectedScope.value = 'grid'
  spatialContextStore.selectGrid(gridId)
}

function setScope(scope: DecisionScopeVM) {
  selectedScope.value = scope
  if (scope === 'district') spatialContextStore.selectGrid(null)
}

watch(() => [selectedRegionId.value, selectedQuarterId.value, selectedScope.value, selectedGridId.value] as const, () => void reloadDecisionContext(), { immediate: true })
</script>

<template>
  <div class="ai-decision-page">
    <header class="page-header">
      <div class="page-header__title">
        <h1>MosPulse 助手</h1>
      </div>
      <div class="decision-controls">
        <el-select v-model="regionModel" aria-label="选择行政区域" class="region-select">
          <el-option v-for="region in spatialContextStore.regionOptions" :key="region.id" :label="region.label" :value="region.id" />
        </el-select>
        <el-select v-model="selectedYear" aria-label="选择年份" class="year-select"><el-option v-for="year in years" :key="year" :label="`${year}年`" :value="year" /></el-select>
        <el-select v-model="selectedQuarterNumber" aria-label="选择季度" class="quarter-select"><el-option v-for="quarter in quarters" :key="quarter" :label="`Q${quarter}`" :value="quarter" /></el-select>
        <el-segmented :model-value="selectedScope" :options="[{ label: '区县研判', value: 'district' }, { label: '网格核查', value: 'grid' }]" @change="setScope($event as DecisionScopeVM)" />
        <RouterLink :to="reportRoute" class="report-link"><el-icon><Document /></el-icon><span>生成研判简报</span></RouterLink>
      </div>
    </header>

    <div v-if="decisionPage" class="decision-context-line" aria-label="当前分析范围">{{ contextSummaryLabel }}</div>

    <div v-if="adapterStatus === 'loading' && !decisionPage" class="page-resource-state page-resource-state--loading" role="status"><el-icon class="is-loading"><Loading /></el-icon><div><strong>正在准备当前范围</strong><span>正在汇总风险、热点、暴露与核查建议。</span></div></div>
    <el-empty v-else-if="adapterStatus === 'empty'" class="page-resource-state" description="当前范围暂无可用决策数据" :image-size="80" />
    <el-alert v-else-if="adapterStatus === 'error' || adapterStatus === 'offline'" class="page-resource-alert" :type="adapterStatus === 'offline' ? 'warning' : 'error'" title="当前范围暂不可用" description="数据暂不可用，请稍后重试。" show-icon :closable="false"><template #default><el-button size="small" @click="reloadDecisionContext">重新加载</el-button></template></el-alert>

    <div v-if="decisionPage" class="decision-layout">
      <DecisionConversation :messages="messages" :quick-questions="decisionPage.quickQuestions"
        :scope="selectedScope" :loading="assistant.loading.value" :error="assistant.error.value" :retryable="assistant.retryable.value" @ask="askQuestion" @clear="clearConversation" @copy="copyAnswer" @regenerate="regenerateQuestion" @retry="retryQuestion" />
      <DecisionSupportPanel :summary="decisionPage.summary" :selected-grid="decisionPage.selectedGrid" :top-grids="decisionPage.topGrids" @select-grid="selectGrid" />
    </div>
  </div>
</template>

<style scoped>
.ai-decision-page { min-width:0; }
.page-header { display:flex; min-width:0; align-items:flex-end; justify-content:space-between; gap:var(--space-6); }
.page-header__title { flex:0 1 auto; min-width:300px; }
.page-header__title h1 { margin-top:6px; color:var(--color-text-primary); font-size:clamp(25px,2vw,32px); font-weight:700; line-height:1.25; }
.decision-controls { display:flex; min-width:0; flex:0 1 auto; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:var(--space-2); }
.decision-controls .el-button { min-height:36px; margin-left:0; }
.decision-controls :deep(.el-segmented) { --el-segmented-item-selected-color: var(--color-primary-dark); --el-segmented-item-selected-bg-color: var(--color-primary-soft); }
.report-link { display:inline-flex; min-height:36px; align-items:center; gap:6px; padding:0 14px; border:1px solid var(--color-border); border-radius:var(--radius-sm); color:var(--color-text-regular); background:#fff; font-size:14px; line-height:1; text-decoration:none; }
.report-link:hover { border-color:var(--color-primary); color:var(--color-primary-dark); background:var(--color-primary-pale); }
.region-select { width:112px; }.year-select { width:92px; }.quarter-select { width:76px; }
.decision-context-line { margin-top:var(--space-3); padding:9px 12px; border-radius:var(--radius-sm); color:var(--color-primary-dark); background:var(--color-primary-pale); font-family:var(--font-family-numeric); font-size:14px; font-variant-numeric:lining-nums tabular-nums; line-height:1.4; }
.page-resource-state { display:grid; min-height:260px; place-items:center; margin-top:var(--space-3); border:1px solid var(--color-border-light); border-radius:var(--radius-md); background:rgba(255,254,250,.72); }
.page-resource-state--loading { grid-template-columns:auto minmax(0,340px); align-content:center; justify-content:center; gap:var(--space-3); color:var(--color-primary); }
.page-resource-state--loading > .el-icon { font-size:24px; }.page-resource-state--loading > div { display:grid; gap:4px; }.page-resource-state--loading strong { color:var(--color-text-primary); font-size:16px; }.page-resource-state--loading span { color:var(--color-text-secondary); font-size:14px; line-height:1.6; }.page-resource-alert { margin-top:var(--space-3); }
/* 1080p保持双栏同屏；1366×900下缩窄右栏并让两个面板各自内部滚动，避免整页横向溢出。 */
.decision-layout { display:grid; min-width:0; height:clamp(620px,calc(100vh - 260px),760px); grid-template-columns:minmax(0,1fr) 370px; align-items:stretch; gap:var(--space-3); margin-top:var(--space-3); }
@media (max-width:1500px) { .page-header { align-items:flex-start; flex-direction:column; }.decision-controls { width:100%; justify-content:flex-start; }.decision-layout { grid-template-columns:minmax(0,1fr) 340px; height:clamp(640px,calc(100vh - 310px),720px); } }
@media (max-width:1050px) { .decision-layout { height:auto; grid-template-columns:minmax(0,1fr); }.decision-layout > :first-child { height:680px; }.decision-layout > :last-child { height:620px; } }
@media (max-width:680px) { .page-header__title { min-width:0; }.region-select,.year-select,.quarter-select { min-width:0; flex:1 1 100px; width:auto; }.decision-controls .el-button { flex:1 1 130px; }.decision-layout > :first-child { height:720px; } }
</style>
