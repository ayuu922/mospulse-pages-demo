import type {
  ControlRecommendation,
  DecisionContext,
  DecisionIntent,
  DecisionMessage,
  DecisionPriorityRegion,
  DecisionQuarter,
  DecisionRegion,
  DecisionResponseBundle,
  DecisionScope,
  EvidenceItem,
  StructuredDecisionAnswer,
  ToolCallName,
  ToolCallRecord,
} from '@/types/aiDecision'
import { quarterOptionsVM } from '@/config/dataSource'

export const decisionRegionOptions: DecisionRegion[] = [
  '广州市',
  '越秀区',
  '海珠区',
  '天河区',
  '荔湾区',
  '白云区',
  '番禺区',
  '黄埔区',
]

export const decisionQuarterOptions: DecisionQuarter[] = quarterOptionsVM.map(
  (option) => option.label as DecisionQuarter,
)

export const decisionScopeOptions: Array<{ value: DecisionScope; label: string }> = [
  { value: 'citywide', label: '全域综合分析' },
  { value: 'high-risk', label: '高风险网格' },
  { value: 'hotspot', label: '热点变化区域' },
  { value: 'exposure', label: '重点暴露对象' },
]

export const decisionScopeLabels: Record<DecisionScope, string> = {
  citywide: '全域综合分析',
  'high-risk': '高风险网格',
  hotspot: '热点变化区域',
  exposure: '重点暴露对象',
}

export const quickDecisionQuestions = [
  '为什么当前区域风险高？',
  '哪些区域应该优先开展灭蚊？',
  '为什么这个区域变成热点？',
  '给出本季度防控建议',
] as const

export const aiDecisionDisclaimer =
  '当前回答、证据链与工具调用记录均为前端 mock，不代表真实 LLM、RAG、模型服务或业务结论。'

const areaNames = ['北京街道', '赤岗街道', '石牌街道', '芳村街道', '同和街道']
const districtNames = ['越秀区', '海珠区', '天河区', '荔湾区', '白云区']
const toolNames: ToolCallName[] = [
  'get_risk_by_region',
  'get_grid_detail',
  'get_shap_explanation',
  'get_hotspot_change',
  'get_exposure_stats',
]

function createSeed(context: DecisionContext, question: string, revision: number) {
  const source = `${context.region}-${context.quarter}-${context.scope}-${question}-${revision}`
  return [...source].reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 11),
    0,
  )
}

function getIntent(question: string): DecisionIntent {
  if (/为什么.*风险|风险高|原因/.test(question)) return 'risk-reason'
  if (/优先|哪些区域|灭蚊/.test(question)) return 'priority-control'
  if (/热点|变化|变成/.test(question)) return 'hotspot-change'
  if (/建议|方案|防控|本季度/.test(question)) return 'control-plan'
  return 'general'
}

function createPriorityRegions(context: DecisionContext, seed: number): DecisionPriorityRegion[] {
  return areaNames.map((name, index) => {
    const riskValue = Number((4.68 - index * 0.23 + ((seed + index * 7) % 8) * 0.018).toFixed(2))
    return {
      id: `AREA-${String((seed + index * 37) % 9999).padStart(4, '0')}`,
      rank: index + 1,
      name,
      district: context.region === '广州市' ? (districtNames[index] ?? '越秀区') : context.region,
      riskValue,
      hotspotStatus: ['持续热点', '增强热点', '新增热点', '次热点', '持续热点'][index] ?? '热点',
      exposedPopulation: 12800 - index * 1370 + ((seed + index * 13) % 680),
      keyPoiCount: 18 - index * 2 + ((seed + index) % 3),
      priorityScore: 94 - index * 4 + ((seed + index) % 3),
    }
  })
}

function createAnswer(
  intent: DecisionIntent,
  context: DecisionContext,
  areas: DecisionPriorityRegion[],
  seed: number,
): StructuredDecisionAnswer {
  const topAreas = areas.slice(0, 3).map((area) => `${area.district}${area.name}`)
  const common = {
    id: `ANSWER-${seed}`,
    intent,
    keyAreas: topAreas,
    drivers: ['温度与降水交互项', '人口活动强度', '植被覆盖与轻型设施组合'],
    exposures: ['学校与托幼机构', '社区公园', '农贸市场与高密度居住区'],
    measures: [
      '优先排查热点网格内积水容器和雨水设施',
      '在学校、市场和公园周边加密监测与环境治理',
      '按街道建立“巡查—清理—复核”闭环台账',
    ],
    uncertainty:
      '本回答使用前端演示数据生成；真实决策还需核验现场监测、数据完整性、模型误差和最新气象条件。',
  }

  if (intent === 'risk-reason') {
    return {
      ...common,
      riskConclusion: `${context.region}${context.quarter}的演示结果表现为中高风险集聚，主要由适生气象条件、人口暴露与局部微生境共同驱动。`,
    }
  }
  if (intent === 'priority-control') {
    return {
      ...common,
      riskConclusion: `建议将${topAreas.join('、')}列为当前批次优先防控区域，并根据暴露对象密度分级安排资源。`,
    }
  }
  if (intent === 'hotspot-change') {
    return {
      ...common,
      riskConclusion: `演示热点变化显示，${topAreas[0] ?? '重点区域'}由次热点转为增强热点，风险上升与降水、历史风险延续和周边人口活动共同相关。`,
    }
  }
  if (intent === 'control-plan') {
    return {
      ...common,
      riskConclusion: `${context.region}${context.quarter}建议采取“重点网格快速处置、重点场所加密巡查、一般区域常态维护”的三级防控策略。`,
    }
  }
  return {
    ...common,
    riskConclusion: `已根据${context.region}、${context.quarter}和${decisionScopeLabels[context.scope]}整理一份演示决策摘要。`,
  }
}

function createEvidence(
  context: DecisionContext,
  areas: DecisionPriorityRegion[],
  seed: number,
): EvidenceItem[] {
  const topArea = areas[0]
  return [
    {
      id: `E-RISK-${seed}`,
      type: 'risk',
      title: '风险预测结果',
      value: `平均 Rmax ${(2.72 + (seed % 26) / 100).toFixed(2)}，最高值 ${topArea?.riskValue.toFixed(2) ?? '4.60'}`,
      source: 'Tweedie-OptGES-SC 演示结果',
      updatedAt: context.quarter,
    },
    {
      id: `E-HOTSPOT-${seed}`,
      type: 'hotspot',
      title: '热点分析结果',
      value: `${18 + (seed % 9)} 个显著热点，${8 + (seed % 5)} 个持续热点`,
      source: 'Getis-Ord Gi* / LISA 演示结果',
      updatedAt: context.quarter,
    },
    {
      id: `E-SHAP-${seed}`,
      type: 'shap',
      title: 'SHAP 局部解释',
      value: '温度×降水、人口密度和轻型设施为主要增风险项',
      source: '局部 SHAP 前端 mock',
      updatedAt: context.quarter,
    },
    {
      id: `E-EXPOSURE-${seed}`,
      type: 'exposure',
      title: '人口与重点 POI',
      value: `高风险暴露约 ${(18.4 + (seed % 25) / 10).toFixed(1)} 万人，重点 POI ${210 + (seed % 58)} 处`,
      source: '人口与 POI 聚合演示数据',
      updatedAt: context.quarter,
    },
    {
      id: `E-CONTEXT-${seed}`,
      type: 'context',
      title: '数据季度和模型版本',
      value: `${context.region} · ${context.quarter} · ${decisionScopeLabels[context.scope]}`,
      source: '模型版本 Tweedie-OptGES-SC v3.2',
      updatedAt: '前端演示上下文',
    },
  ]
}

function createToolRecords(
  context: DecisionContext,
  selectedAreaId: string | null,
  seed: number,
): ToolCallRecord[] {
  return toolNames.map((name, index) => ({
    id: `TOOL-${seed}-${index}`,
    name,
    status: 'success',
    durationMs: 82 + ((seed + index * 47) % 190),
    parameters: selectedAreaId
      ? `${context.region}, ${context.quarter}, ${selectedAreaId}`
      : `${context.region}, ${context.quarter}`,
    resultSummary: [
      '返回区域风险摘要',
      '返回重点网格属性',
      '返回局部变量贡献',
      '返回热点迁移摘要',
      '返回人口与 POI 暴露统计',
    ][index] ?? '返回演示结果',
  }))
}

function createRecommendations(
  context: DecisionContext,
  areas: DecisionPriorityRegion[],
): ControlRecommendation[] {
  return [
    {
      id: 'REC-1',
      priority: 'high',
      title: '重点网格快速处置',
      target: areas.slice(0, 2).map((area) => area.name).join('、'),
      action: '48 小时内完成积水排查、孳生地清理与现场复核。',
    },
    {
      id: 'REC-2',
      priority: 'medium',
      title: '重点场所加密巡查',
      target: '学校、市场、公园及高密度社区',
      action: `围绕${context.quarter}风险窗口加密监测，形成重点 POI 清单。`,
    },
    {
      id: 'REC-3',
      priority: 'routine',
      title: '一般区域常态维护',
      target: `${context.region}非热点网格`,
      action: '保持周巡查和雨后清积水，发现异常后升级处置级别。',
    },
  ]
}

export function createWelcomeMessage(context: DecisionContext): DecisionMessage {
  return {
    id: `WELCOME-${context.region}-${context.quarter}`,
    role: 'assistant',
    createdAt: '现在',
    content: `你好，我是 MosquitoAI 决策助手。当前已切换到${context.region}、${context.quarter}、${decisionScopeLabels[context.scope]}的前端演示上下文。你可以直接提问风险原因、热点变化、暴露对象或防控优先级。`,
  }
}

export function createDecisionResponse(
  question: string,
  context: DecisionContext,
  selectedAreaId: string | null,
  revision = 0,
): DecisionResponseBundle {
  const seed = createSeed(context, question, revision)
  const intent = getIntent(question)
  const priorityRegions = createPriorityRegions(context, seed)
  return {
    answer: createAnswer(intent, context, priorityRegions, seed),
    evidence: createEvidence(context, priorityRegions, seed),
    toolRecords: createToolRecords(context, selectedAreaId, seed),
    priorityRegions,
    recommendations: createRecommendations(context, priorityRegions),
  }
}

export function formatDecisionAnswer(answer: StructuredDecisionAnswer) {
  return [
    `风险结论：${answer.riskConclusion}`,
    `重点区域：${answer.keyAreas.join('、')}`,
    `主要驱动因素：${answer.drivers.join('、')}`,
    `暴露对象：${answer.exposures.join('、')}`,
    `建议措施：${answer.measures.join('；')}`,
    `不确定性提示：${answer.uncertainty}`,
  ].join('\n')
}
