<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ChatDotRound, CopyDocument, Delete, Position, User } from '@element-plus/icons-vue'
import type { DecisionMessageVM, DecisionScopeVM } from '@/types/viewModels/aiDecision'

/** 组件只展示经过后端双重校验的自然语言，不接触 Prompt、规则计算或 Provider 细节。 */
const props = defineProps<{
  messages: DecisionMessageVM[]
  quickQuestions: readonly string[]
  scope?: DecisionScopeVM
  loading: boolean
  error: string | null
  retryable: boolean
}>()
const emit = defineEmits<{
  ask: [question: string]
  clear: []
  copy: [content: string]
  regenerate: [question: string]
  retry: []
}>()
const questionInput = ref('')
const messageScroller = ref<HTMLElement>()
const emptyStateTitle = computed(() => props.scope === 'grid' ? '想了解当前网格的什么？' : '想了解当前区域的什么？')

function submitQuestion(question?: string) {
  if (props.loading) return
  const value = (question ?? questionInput.value).trim()
  if (!value) return
  emit('ask', value)
  questionInput.value = ''
}

function clearConversation() {
  if (!props.loading) emit('clear')
}

function regenerateAnswer(question: string) {
  if (!props.loading) emit('regenerate', question)
}

function retryAnswer() {
  if (!props.loading) emit('retry')
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  submitQuestion()
}

watch(() => props.messages.map((message) => `${message.id}:${message.role}`).join('|'), async () => {
  await nextTick()
  const scroller = messageScroller.value
  if (!scroller) return
  const lastMessage = props.messages.at(-1)
  if (!lastMessage) {
    scroller.scrollTop = 0
    return
  }
  if (lastMessage.role === 'assistant') {
    const messageElements = scroller.querySelectorAll<HTMLElement>('.message')
    const lastElement = messageElements.item(messageElements.length - 1)
    scroller.scrollTop = Math.max(0, (lastElement?.offsetTop ?? 0) - 12)
    return
  }
  scroller.scrollTop = scroller.scrollHeight
})
</script>

<template>
  <section class="conversation-card surface-card">
    <div class="conversation-header">
      <div class="assistant-identity">
        <div class="assistant-avatar"><el-icon><ChatDotRound /></el-icon></div>
        <strong>问答记录</strong>
      </div>
      <el-button text size="small" :disabled="loading" @click="clearConversation"><el-icon><Delete /></el-icon>清空问答</el-button>
    </div>
    <div ref="messageScroller" class="message-scroller" aria-live="polite">
      <div v-if="messages.length === 0 && !loading && !error" class="conversation-empty">
        <strong>{{ emptyStateTitle }}</strong>
        <span>选择下方问题，或直接输入你的问题。</span>
      </div>
      <article v-for="message in messages" :key="message.id" class="message" :class="`message--${message.role}`">
        <div class="message-avatar"><el-icon><User v-if="message.role === 'user'" /><ChatDotRound v-else /></el-icon></div>
        <div class="message-body">
          <div class="message-meta"><strong>{{ message.role === 'user' ? '你' : 'MosPulse' }}</strong><span>{{ message.createdAt }}</span><span v-if="message.role === 'assistant' && message.resolvedContext">本次按{{ message.resolvedContext.label }}研判</span></div>
          <p class="plain-message">{{ message.content }}</p>
          <details v-if="message.role === 'assistant' && message.answerBasis" class="answer-basis">
            <summary>回答依据</summary>
            <div class="basis-group basis-current">
              <strong>当前数据</strong>
              <div v-for="item in message.answerBasis.currentData" :key="item.id" class="basis-row"><span><b>{{ item.label }}</b> {{ item.value }}</span></div>
              <span v-if="message.answerBasis.currentData.length === 0">当前回答未引用额外数据项。</span>
            </div>
            <div class="basis-group basis-project">
              <strong>项目知识</strong>
              <div v-for="item in message.answerBasis.projectKnowledge" :key="item.id" class="basis-project-item"><strong>{{ item.title }}</strong><span v-if="item.summary">{{ item.summary }}</span></div>
              <span v-if="message.answerBasis.projectKnowledge.length === 0">当前回答未引用项目知识条目。</span>
            </div>
            <div class="basis-group basis-boundary"><strong>{{ message.answerBasis.generalKnowledge.label }}</strong><span>{{ message.answerBasis.generalKnowledge.boundary }}</span></div>
          </details>
          <div v-if="message.role === 'assistant'" class="message-footer">
            <button type="button" class="copy-answer" @click="emit('copy', message.content)"><el-icon><CopyDocument /></el-icon>复制回答</button>
            <button type="button" class="regenerate-answer" :disabled="loading" @click="regenerateAnswer(message.sourceQuestion ?? message.content)">重新生成</button>
          </div>
        </div>
      </article>
      <div v-if="loading" class="assistant-state" role="status"><i></i><span>正在组织回答…</span></div>
      <div v-if="error" class="assistant-error" role="alert"><span>{{ error }}</span><button v-if="retryable" type="button" :disabled="loading" @click="retryAnswer">重新生成</button></div>
    </div>
    <div class="conversation-composer">
      <div class="quick-questions">
        <button v-for="question in quickQuestions" :key="question" type="button" :disabled="loading" @click="submitQuestion(question)">{{ question }}</button>
      </div>
      <div class="input-row">
        <el-input v-model="questionInput" type="textarea" resize="none" :autosize="{ minRows: 2, maxRows: 4 }" maxlength="200" placeholder="询问当前事实、优先级、核查行动或限制……" @keydown="handleKeydown" />
        <el-button type="primary" :loading="loading" :disabled="loading || !questionInput.trim()" @click="submitQuestion()"><el-icon><Position /></el-icon>查询</el-button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.conversation-card { display: flex; min-width: 0; height: 100%; min-height: 0; flex-direction: column; overflow: hidden; border-radius: var(--radius-md); }
.conversation-header { display: flex; min-height: 60px; align-items: center; justify-content: space-between; gap: var(--space-3); padding: 11px 15px; border-bottom: 1px solid var(--color-border-light); }
.assistant-identity { display: flex; min-width: 0; align-items: center; gap: 10px; }
.assistant-avatar,.message-avatar { display: grid; flex: 0 0 auto; place-items: center; color: var(--color-primary); background: var(--color-primary-soft); }
.assistant-avatar { width: 36px; height: 36px; border-radius: 10px; font-size: 18px; }
.assistant-identity strong { color: var(--color-text-primary); font-size: 15px; }
.message-scroller { flex: 1; min-height: 0; overflow-x: hidden; overflow-y: auto; padding: 15px; background: linear-gradient(180deg,#fffefa,#fbfdfc); }
.conversation-empty { display:grid; min-height:100%; place-content:center; gap:8px; padding:36px 24px; color:var(--color-text-secondary); text-align:center; }
.conversation-empty strong { color:var(--color-text-primary); font-size:20px; font-weight:600; line-height:1.35; }
.conversation-empty span { font-size:14px; line-height:1.5; }
.message { display: flex; min-width: 0; align-items: flex-start; gap: 9px; margin-bottom: 16px; }
.message--user { flex-direction: row-reverse; }
.message-avatar { width: 30px; height: 30px; border-radius: 8px; font-size: 14px; }
.message--user .message-avatar { color: white; background: var(--color-primary); }
.message-body { min-width: 0; max-width: min(720px,88%); }
.message--user .message-body { max-width: 72%; }
.message-meta { display: flex; align-items: center; gap: 7px; margin-bottom: 4px; color: var(--color-text-secondary); font-size: 13px; }
.message-meta > span:first-of-type { font-size:12px; }
.message--user .message-meta { justify-content: flex-end; }
.plain-message { padding: 10px 12px; border-radius: 4px 12px 12px; color: var(--color-text-regular); background: #edf7f4; font-size: 14px; line-height: 1.65; overflow-wrap: anywhere; white-space: pre-line; }
.message--user .plain-message { border-radius: 12px 4px 12px 12px; color: white; background: var(--color-primary); }
.message-footer { display:flex; align-items:center; justify-content:flex-end; gap:12px; margin-top:5px; }
.copy-answer,.regenerate-answer { display: flex; align-items: center; gap: 4px; padding: 3px 6px; border: 0; color: var(--color-text-secondary); background: transparent; font-size: 14px; cursor: pointer; }
.copy-answer:hover,.regenerate-answer:hover { color:var(--color-primary-dark); }
.copy-answer:disabled,.regenerate-answer:disabled { color:var(--color-text-placeholder); cursor:not-allowed; }
.answer-basis { margin-top:8px; padding:8px 10px; border:1px solid #dce9e4; border-radius:8px; color:var(--color-text-regular); background:#fbfdfc; font-size:13px; }
.answer-basis summary { color:var(--color-primary-dark); font-weight:600; cursor:pointer; }
.basis-group { display:grid; gap:5px; margin-top:8px; }
.basis-group strong { color:var(--color-text-primary); }
.basis-group span { line-height:1.45; }
.basis-row { min-width:0; padding:3px 0; border-bottom:1px solid #edf2ef; }
.basis-row span { color:var(--color-text-secondary); }
.basis-row b { color:var(--color-text-primary); font-weight:600; }
.basis-project-item { display:grid; gap:2px; padding:3px 0; }
.basis-project-item > strong { font-size:13px; }
.basis-project-item > span { color:var(--color-text-secondary); }
.basis-boundary { padding-top:7px; border-top:1px solid #e8efec; }
.assistant-state,.assistant-error { margin:0 39px 12px; padding:8px 11px; border-radius:8px; font-size:14px; }
.assistant-state { display:flex; align-items:center; gap:7px; color:var(--color-primary-dark); background:var(--color-primary-soft); }
.assistant-state i { width:7px; height:7px; border-radius:50%; background:var(--color-primary); animation:pulse 1s ease-in-out infinite; }
.assistant-error { color:var(--color-danger); background:#fff3f1; }
@keyframes pulse { 50% { opacity:.35; transform:scale(.8); } }
.conversation-composer { padding: 11px 14px 12px; border-top: 1px solid var(--color-border-light); background: white; }
.quick-questions { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.quick-questions button { padding: 5px 8px; border: 1px solid #cfe1dc; border-radius: 999px; color: var(--color-primary-dark); background: white; font-size: 14px; cursor: pointer; }
.quick-questions button:hover { background: var(--color-primary-pale); }
.quick-questions button:disabled { opacity:.55; cursor:not-allowed; }
.input-row { display: grid; min-width: 0; grid-template-columns: minmax(0,1fr) 80px; align-items: stretch; gap: 8px; }
.input-row .el-button { height: auto; min-height: 54px; }
.input-row :deep(.el-button--primary) { --el-button-bg-color: var(--color-primary); --el-button-border-color: var(--color-primary); --el-button-hover-bg-color: var(--color-primary-dark); --el-button-hover-border-color: var(--color-primary-dark); --el-button-active-bg-color: var(--color-primary-dark); --el-button-active-border-color: var(--color-primary-dark); }
@media (max-width:680px) { .message-body { max-width:94%; } .input-row { grid-template-columns:minmax(0,1fr); } .input-row .el-button { min-height:38px; } }
</style>
