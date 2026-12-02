import {
  Aim,
  DataAnalysis,
  Files,
  Histogram,
  HomeFilled,
  MagicStick,
  OfficeBuilding,
} from '@element-plus/icons-vue'
import type { NavigationItem, PlaceholderPageContent } from '@/types/navigation'

const allNavigationItems: NavigationItem[] = [
  {
    label: '首页态势',
    description: '全市风险总览',
    path: '/',
    routeName: 'home',
    icon: HomeFilled,
  },
  { label: '数据管理', description: '多源数据底座', path: '/data', routeName: 'data', icon: Files },
  {
    label: '风险分析',
    description: '监测、重建与展望',
    path: '/risk',
    routeName: 'risk',
    icon: DataAnalysis,
  },
  {
    label: '热点分析',
    description: '空间聚集与暴露',
    path: '/hotspot',
    routeName: 'hotspot',
    icon: Histogram,
  },
  {
    label: '微生境解释',
    description: '街景与 SHAP',
    path: '/microhabitat',
    routeName: 'microhabitat',
    icon: Aim,
  },
  {
    label: 'AI 决策',
    description: '问答与防控方案',
    path: '/ai',
    routeName: 'ai',
    icon: MagicStick,
  },
  {
    label: '三维风险',
    description: '风险值立体展示',
    path: '/scene',
    routeName: 'scene',
    icon: OfficeBuilding,
  },
]

/** Pages 展示版只开放已经接入精选静态数据的首页，避免导航进入需要后端的页面。 */
export const navigationItems: NavigationItem[] = import.meta.env.MODE === 'pages-demo'
  ? allNavigationItems.filter((item) => item.routeName === 'home')
  : allNavigationItems

export const placeholderPages: Record<string, PlaceholderPageContent> = {
  data: {
    title: '时空数据管理中心',
    eyebrow: 'DATA MANAGEMENT',
    description: '统一管理多源数据、处理任务与 MapGIS 服务目录。',
    features: ['数据上传与字段映射', '处理状态与质量检查', 'MapGIS 服务目录与健康状态'],
    icon: Files,
  },
  risk: {
    title: '蚊媒风险分析',
    eyebrow: '风险分析',
    description: '统一查看监测风险、历史重建与风险展望。',
    features: ['Rmax 与风险等级专题图', '季度时间轴与趋势播放', '模型指标与网格详情'],
    icon: DataAnalysis,
  },
  hotspot: {
    title: '风险热点分析中心',
    eyebrow: 'HOTSPOT ANALYSIS',
    description: '识别风险聚集、热点迁移及重点公共设施暴露情况。',
    features: ['Gi* 热点与 LISA 聚类', '新增、持续与消失热点', '暴露对象统计与重点区域排名'],
    icon: Histogram,
  },
  microhabitat: {
    title: '微生境解释中心',
    eyebrow: 'MICROHABITAT EXPLANATION',
    description: '关联街景语义分割与 SHAP 贡献，解释网格风险成因。',
    features: ['街景原图与分割结果对比', 'SHAP 变量贡献', '单网格风险原因说明'],
    icon: Aim,
  },
  ai: {
    title: 'AI 决策中心',
    eyebrow: 'AI DECISION SUPPORT',
    description: '以结构化证据支持风险问答、防控建议和分析报告生成。',
    features: ['风险问答与依据引用', '分级防控建议', '季度分析报告生成'],
    icon: MagicStick,
  },
  scene: {
    title: '三维风险可视化',
    eyebrow: '风险值立体展示',
    description: '以颜色和柱体高度展示网格风险值，支持二维网格与三维柱体切换。',
    features: ['风险值立体表达', '风险网格颜色分级', '二维网格与三维柱体切换'],
    icon: OfficeBuilding,
  },
}
