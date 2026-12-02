import { describe, expect, it } from 'vitest'
import homeViewSource from './HomeView.vue?raw'
import riskViewSource from './RiskForecastView.vue?raw'
import aiViewSource from './AiDecisionView.vue?raw'
import mapStatusSource from '../components/map/MapStatus.vue?raw'
import dashboardGridSummarySource from '../components/dashboard/DashboardGridSummary.vue?raw'
import hotspotGridDetailSource from '../components/hotspot-analysis/HotspotGridDetail.vue?raw'
import gridDetailPanelSource from '../components/risk-forecast/GridDetailPanel.vue?raw'
import decisionSupportPanelSource from '../components/ai-decision/DecisionSupportPanel.vue?raw'
import appHeaderSource from '../components/layout/AppHeader.vue?raw'
import appSidebarSource from '../components/layout/AppSidebar.vue?raw'
import loginViewSource from './LoginView.vue?raw'
import sceneViewSource from './RiskWebClientSceneView.vue?raw'
import navigationSource from '../config/navigation.ts?raw'
import searchCatalogSource from '../config/globalSearchCatalog.ts?raw'

const presentationSources = [
  homeViewSource,
  riskViewSource,
  aiViewSource,
  mapStatusSource,
  dashboardGridSummarySource,
  hotspotGridDetailSource,
  gridDetailPanelSource,
  decisionSupportPanelSource,
  appHeaderSource,
  appSidebarSource,
  loginViewSource,
  sceneViewSource,
]

function readTemplate(source: string) {
  return source.match(/<template>([\s\S]*?)<\/template>/)?.[1] ?? ''
}

describe('比赛演示文案契约', () => {
  it('正式页面模板不向用户暴露数据层和规则引擎实现词', () => {
    const templates = presentationSources.map(readTemplate).join('\n')

    expect(templates).not.toMatch(
      /processed|Decision Facts|ViewModel|Rule Engine|Structured Recommendation|competition_mvp_candidate_v1/i,
    )
  })

  it('前半段正式入口不再暴露临时品牌和夸大的三维定位', () => {
    const templates = [appHeaderSource, appSidebarSource, loginViewSource, sceneViewSource]
      .map(readTemplate)
      .join('\n')
    const navigationCopy = `${navigationSource}\n${searchCatalogSource}`

    expect(templates).not.toMatch(
      /MosquitoAI|DEMO_ONLY|MAPGIS WEBCLIENT SCENE CANDIDATE|三维风险网格候选场景|SceneView/u,
    )
    expect(navigationCopy).not.toMatch(/数字孪生展示|label:\s*'三维场景'/u)
  })

  it('助手入口不暴露旧品牌或工程化回答状态', () => {
    expect(readTemplate(aiViewSource)).not.toMatch(
      /TRACEABLE DECISION SUPPORT|MosquitoAI 决策助手|规则降级回答|智能解释暂时不可用|智能解释/u,
    )
  })
})
