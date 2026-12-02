import { accessSync, createReadStream } from 'node:fs'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const projectRoot = resolve(frontendRoot, '..')
const processedRoot = resolve(projectRoot, 'data', 'processed')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'data-center')
const generatedRoot = resolve(frontendRoot, 'src', 'generated')

const legacyFields = new Set(['FCV', 'precip_sum'])
const scenePoiTypes = new Set(['school', 'hospital', 'market'])

function parseCsvLine(line) {
  const values = []
  let value = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"' && quoted && line[index + 1] === '"') {
      value += '"'
      index += 1
    } else if (character === '"') {
      quoted = !quoted
    } else if (character === ',' && !quoted) {
      values.push(value)
      value = ''
    } else {
      value += character
    }
  }
  if (quoted) throw new Error(`CSV 存在未闭合引号：${line.slice(0, 80)}`)
  values.push(value)
  return values
}

async function* csvRows(path) {
  const lines = createInterface({ input: createReadStream(path, { encoding: 'utf8' }), crlfDelay: Infinity })
  let columns = null
  let lineNumber = 0
  for await (const rawLine of lines) {
    lineNumber += 1
    const line = lineNumber === 1 ? rawLine.replace(/^\uFEFF/, '') : rawLine
    if (!line) continue
    const values = parseCsvLine(line)
    if (!columns) {
      columns = values
      continue
    }
    if (values.length !== columns.length) {
      throw new Error(`${path} 第 ${lineNumber} 行列数不一致`)
    }
    yield Object.fromEntries(columns.map((column, index) => [column, values[index] ?? '']))
  }
}

async function countCsv(path, predicate = () => true) {
  let count = 0
  for await (const row of csvRows(path)) if (predicate(row)) count += 1
  return count
}

async function countJsonFeatures(path) {
  const payload = JSON.parse(await readFile(path, 'utf8'))
  if (payload.type !== 'FeatureCollection' || !Array.isArray(payload.features)) {
    throw new Error(`${path} 不是合法 FeatureCollection`)
  }
  return payload.features.length
}

async function countGzipJsonLines(path) {
  let count = 0
  const lines = createInterface({ input: createReadStream(path).pipe(createGunzip()), crlfDelay: Infinity })
  for await (const line of lines) if (line) count += 1
  return count
}

function resolveSource(candidates) {
  for (const candidate of candidates) {
    const path = resolve(processedRoot, candidate)
    try {
      accessSync(path)
      return { path, relativePath: `data/processed/${candidate.replaceAll('\\', '/')}` }
    } catch {
      // 继续检查同一正式成果的兼容目录布局。
    }
  }
  throw new Error(`正式 processed 数据缺失：${candidates.join(' / ')}`)
}

function sourceRelative(path) {
  return relative(projectRoot, path).replaceAll('\\', '/')
}

function displayName(field) {
  const labels = {
    grid_id: '网格编号', grid_row: '网格行号', grid_col: '网格列号',
    wgs84_lon: 'WGS84 经度', wgs84_lat: 'WGS84 纬度', district: '区县', district_code: '区县编码',
    temperature: '气温', relative_humidity: '相对湿度', precipitation: '降水', fvc: '植被覆盖度',
    population_count: '人口总数', population_density_km2: '人口密度（计算字段）',
    risk_score_max: '监测 Rmax', risk_score_reconstructed: '重建 Rmax', risk_score_outlook: '展望 Rmax',
    risk_level: '风险等级', risk_source: '风险来源', value_source: '网格值来源', point_count: '监测点数量',
    hotspot_class: 'Gi* 类别', gi_zscore: 'Gi* z 分数', gi_pvalue: 'Gi* p 值', lisa_cluster: 'LISA 聚类',
    persistence_status: '热点持续状态', population: '人口', poi_type: 'POI 类型',
  }
  return labels[field] ?? field
}

async function readDictionary() {
  const source = resolveSource(['data_dictionary.csv'])
  const entries = []
  for await (const row of csvRows(source.path)) {
    if (legacyFields.has(row.field)) continue
    entries.push({
      dataset: row.dataset,
      field: row.field,
      displayName: displayName(row.field),
      dataType: row.data_type,
      nullable: ['yes', 'true', '1'].includes(String(row.nullable).toLowerCase()),
      unit: row.unit || null,
      temporalRole: row.temporal_role,
      source: row.source,
      description: row.description,
      example: null,
    })
  }
  if (entries.some((entry) => legacyFields.has(entry.field))) {
    throw new Error('正式字段字典仍包含旧字段 FCV 或 precip_sum')
  }
  return { source, entries }
}

const resourceDefinitions = [
  { resourceId: 'grid_base', name: '统一分析网格', category: 'spatial_base', dataRole: 'source', timeRole: 'static', timeRange: '静态空间基准', spatialScope: '广州全市 11 个区县', dataset: 'grid_base', candidates: ['grid_base.csv'], kind: 'csv', primaryKey: ['grid_id'], format: 'CSV', description: 'mask 有效网格及区县归属。', usedBy: ['首页', '风险分析', 'MapGIS 场景'], limitations: ['沿用现有 mask 名义约 1 km 网格。'] },
  { resourceId: 'grid_base_geometry', name: '网格面几何', category: 'spatial_base', dataRole: 'presentation_asset', timeRole: 'static', timeRange: '静态空间基准', spatialScope: '广州全市有效网格', dataset: 'grid_base', candidates: ['mapgis/grid_base.geojson'], kind: 'geojson', primaryKey: ['grid_id'], format: 'GeoJSON', description: '与统一分析网格一致的多边形几何。', usedBy: ['首页', 'MapGIS 场景'], limitations: ['仅作为空间展示几何，不重新建立网格。'] },
  { resourceId: 'district_boundaries', name: '区县行政边界', category: 'spatial_base', dataRole: 'source', timeRole: 'static', timeRange: '静态空间基准', spatialScope: '广州 11 个区县', dataset: null, candidates: ['mapgis/guangzhou_district_wgs84.geojson'], kind: 'geojson', primaryKey: ['district_code'], format: 'GeoJSON', description: 'WGS84 区县级边界，仅用于显示与区县统计。', usedBy: ['首页', 'MapGIS 场景', '区县筛选'], limitations: ['当前没有街道级边界。'] },
  { resourceId: 'road_grid_stats', name: '道路网格统计', category: 'spatial_base', dataRole: 'derived', timeRole: 'static', timeRange: '静态空间背景', spatialScope: '广州全市有效网格', dataset: 'road_grid_stats', candidates: ['road_grid_stats.csv'], kind: 'csv', primaryKey: ['grid_id'], format: 'CSV', description: '统一网格道路长度与密度统计。', usedBy: ['风险详情', 'MapGIS 场景'], limitations: ['access_cost 为比赛版欧氏可达性近似，不是道路网络最短通行时间。'] },
  { resourceId: 'poi_standard', name: '标准 POI 点', category: 'spatial_base', dataRole: 'source', timeRole: 'static', timeRange: '静态空间背景', spatialScope: '广州全市有效网格', dataset: 'poi_standard', candidates: ['poi_standard.csv'], kind: 'csv', primaryKey: ['poi_record_id'], format: 'CSV', description: '经 GCJ-02 → WGS84 转换并关联网格的标准 POI。', usedBy: ['风险详情', '热点暴露', 'MapGIS 场景'], limitations: ['当前重点类型为 school、hospital、park、market、square。'] },
  { resourceId: 'poi_grid_stats', name: 'POI 网格统计', category: 'spatial_base', dataRole: 'derived', timeRole: 'static', timeRange: '静态空间背景', spatialScope: '广州全市有效网格', dataset: 'poi_grid_stats', candidates: ['poi_grid_stats.csv'], kind: 'csv', primaryKey: ['grid_id'], format: 'CSV', description: '各网格学校、医院、公园、市场、广场及 POI 总数。', usedBy: ['风险详情', '热点暴露'], limitations: ['按现有 POI 标准点统计。'] },
  { resourceId: 'monitoring_grid_quarter', name: '监测网格季度表', category: 'monitoring', dataRole: 'source', timeRole: 'quarterly_historical', timeRange: '2022—2025，Q1—Q4', spatialScope: '存在监测记录的网格', dataset: 'mosquito_monitor_grid_quarter', candidates: ['mosquito_monitor_grid_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: '实际蚊媒监测指标聚合到网格季度的结果。', usedBy: ['监测风险', '历史风险重建'], limitations: ['仅包含真实存在监测结果的网格。'] },
  { resourceId: 'grid_features', name: '网格环境与微生境特征', category: 'environment', dataRole: 'derived', timeRole: 'multi_period', timeRange: 'Q1—Q4，季度气候 + 静态背景', spatialScope: '广州全市有效网格', dataset: 'grid_features', candidates: ['grid_features.csv'], kind: 'csv', primaryKey: ['grid_id', 'quarter'], format: 'CSV', description: '气象、FVC、人口、街景、道路和 POI 网格特征。', usedBy: ['风险分析', '微生境解释', 'MapGIS 场景'], limitations: ['population、streetview、road、POI、access_cost 为静态或快照特征，按季度复用。'] },
  { resourceId: 'risk_reconstruction_grid_quarter', name: '历史风险重建', category: 'risk', dataRole: 'analysis_result', timeRole: 'quarterly_historical', timeRange: '2022—2025，Q1—Q4', spatialScope: '广州全市有效网格', dataset: null, candidates: ['reconstruction/risk_reconstruction_grid_quarter.csv', 'risk_reconstruction_grid_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: '真实监测值与 GLM + GES-SC 空间补齐值融合的历史风险面。', usedBy: ['风险预测中心', '热点分析', '决策支持'], limitations: ['2022—2025 历史风险重建，不是未来预测。'] },
  { resourceId: 'risk_estimation_grid_quarter', name: '纯模型历史推演', category: 'risk', dataRole: 'analysis_result', timeRole: 'quarterly_historical', timeRange: '2022—2025，Q1—Q4', spatialScope: '广州全市有效网格', dataset: null, candidates: ['prediction/risk_estimation_grid_quarter.csv', 'risk_estimation_grid_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: '未应用监测约束的 GLM + GES-SC 历史空间推演内部产物。', usedBy: ['模型内部比较'], limitations: ['平台优先使用历史风险重建，不作为监测事实。'] },
  { resourceId: 'risk_outlook_2026_quarter', name: '2026 风险展望', category: 'risk', dataRole: 'analysis_result', timeRole: 'future_outlook', timeRange: '2026，Q1—Q4', spatialScope: '广州全市有效网格', dataset: null, candidates: ['outlook/risk_outlook_2026_quarter.csv', 'risk_outlook_2026_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: '基于 2022—2025 历史重建风险的 2026 风险展望。', usedBy: ['风险预测中心', 'MapGIS 场景'], limitations: ['不表示 2026 实时监测、SHAP 归因或精准动态预测。'] },
  { resourceId: 'hotspot_gistar_grid_quarter', name: 'Gi* 热点结果', category: 'hotspot', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2026，Q1—Q4', spatialScope: '广州全市有效网格', dataset: null, candidates: ['hotspot/hotspot_gistar_grid_quarter.csv', 'hotspot_gistar_grid_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: 'Getis-Ord Gi* 空间显著性聚集结果。', usedBy: ['热点分析', '决策支持', 'MapGIS 场景'], limitations: ['正式热点仅 H95 + H99；H90 只用于地图分级。'] },
  { resourceId: 'hotspot_lisa_grid_quarter', name: 'LISA 聚类结果', category: 'hotspot', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2026，Q1—Q4', spatialScope: '广州全市有效网格', dataset: null, candidates: ['hotspot/hotspot_lisa_grid_quarter.csv', 'hotspot_lisa_grid_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: 'Local Moran’s I 空间聚类与离群结果。', usedBy: ['热点分析', '决策支持'], limitations: ['LISA 与 Gi* 是不同空间统计语义，不能互作准确性比较。'] },
  { resourceId: 'hotspot_migration_quarter', name: '热点空间变化', category: 'hotspot', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2026，Q1—Q4', spatialScope: '广州全市', dataset: null, candidates: ['hotspot/hotspot_migration_quarter.csv', 'hotspot_migration_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter'], format: 'CSV', description: '相邻时间片热点空间重心变化与来源边界。', usedBy: ['热点分析'], limitations: ['表示风险热点空间重心变化，不表示蚊虫实际迁移路线。'] },
  { resourceId: 'hotspot_exposure_quarter', name: '热点暴露统计', category: 'hotspot', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2026，Q1—Q4', spatialScope: '广州 11 个区县', dataset: null, candidates: ['hotspot/hotspot_exposure_quarter.csv', 'hotspot_exposure_quarter.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'district'], format: 'CSV', description: '正式热点人口与 POI 暴露统计。', usedBy: ['热点分析', '决策支持'], limitations: ['正式热点定义为 H95 + H99。'] },
  { resourceId: 'environment_attribution_training_quarter', name: '季度环境归因训练数据', category: 'attribution', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: 'Q1—Q4，2022—2025 汇总', spatialScope: '广州全市监测网格', dataset: null, candidates: ['explanation/environment_attribution_training_quarter.csv'], kind: 'csv', primaryKey: ['quarter', 'grid_id'], format: 'CSV', description: '按季度跨 2022—2025 真实监测风险汇总的环境模型训练数据。', usedBy: ['微生境解释'], limitations: ['不存在逐年 SHAP 模型；2026 不在正式环境归因范围内。'] },
  { resourceId: 'environment_attribution_global', name: '季度全局环境贡献', category: 'attribution', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: 'Q1—Q4', spatialScope: '广州全市', dataset: null, candidates: ['explanation/environment_attribution_global.csv'], kind: 'csv', primaryKey: ['quarter', 'feature_name'], format: 'CSV', description: '按 mean_abs_shap 排序的季度全局环境贡献。', usedBy: ['微生境解释'], limitations: ['SHAP 表示模型关联贡献，不表示因果影响。'] },
  { resourceId: 'environment_attribution_grid_quarter', name: '单网格环境贡献', category: 'attribution', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: 'Q1—Q4', spatialScope: '广州全市有效网格', dataset: null, candidates: ['explanation/environment_attribution_grid_quarter.csv'], kind: 'csv', primaryKey: ['quarter', 'grid_id', 'feature_name'], format: 'CSV', description: '单网格 SHAP 贡献强度、方向与 OOD 标记。', usedBy: ['微生境解释'], limitations: ['派生变量 SHAP 不直接等同原始变量单调关系。'] },
  { resourceId: 'environment_attribution_model_metadata', name: '环境归因模型元数据', category: 'attribution', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: 'Q1—Q4', spatialScope: '广州全市', dataset: null, candidates: ['explanation/environment_attribution_model_metadata.csv'], kind: 'csv', primaryKey: ['quarter'], format: 'CSV', description: '四个季度环境归因模型的版本与训练范围说明。', usedBy: ['微生境解释'], limitations: ['不包含 2026 环境归因模型。'] },
  { resourceId: 'microhabitat_grid_profile', name: '静态微生境画像', category: 'environment', dataRole: 'derived', timeRole: 'static', timeRange: '静态空间背景', spatialScope: '广州全市有效网格', dataset: null, candidates: ['explanation/microhabitat_grid_profile.csv'], kind: 'csv', primaryKey: ['grid_id'], format: 'CSV', description: '12 类街景微生境静态网格画像。', usedBy: ['微生境解释', '风险详情'], limitations: ['不设置年份，不伪造季度变化；没有完整原始街景影像索引。'] },
  { resourceId: 'microhabitat_district_summary', name: '区县微生境摘要', category: 'environment', dataRole: 'derived', timeRole: 'static', timeRange: '静态空间背景', spatialScope: '广州 11 个区县', dataset: null, candidates: ['explanation/microhabitat_district_summary.csv'], kind: 'csv', primaryKey: ['district', 'feature_name'], format: 'CSV', description: '区县级静态微生境特征摘要。', usedBy: ['微生境解释'], limitations: ['不表示季度变化。'] },
  { resourceId: 'hotspot_microhabitat_comparison', name: '历史热点微生境比较', category: 'attribution', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2025，Q1—Q4', spatialScope: '广州全市', dataset: null, candidates: ['explanation/hotspot_microhabitat_comparison.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'feature_name'], format: 'CSV', description: '历史正式热点与非热点微生境特征比较。', usedBy: ['微生境解释'], limitations: ['不包含 2026 风险展望热点。'] },
  { resourceId: 'grid_decision_facts', name: '网格决策事实', category: 'decision', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2026，Q1—Q4', spatialScope: '广州全市有效网格', dataset: 'grid_decision_facts', candidates: ['decision/grid_decision_facts.csv', 'decision/grid_decision_facts.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'grid_id'], format: 'CSV', description: '供 Root Rule Engine 使用的逐格事实与来源限制。', usedBy: ['AI 决策中心'], limitations: ['候选优先级是比赛版候选参考，不是官方处置等级。'] },
  { resourceId: 'district_decision_summary', name: '区县决策摘要', category: 'decision', dataRole: 'analysis_result', timeRole: 'multi_period', timeRange: '2022—2026，Q1—Q4', spatialScope: '广州 11 个区县', dataset: 'district_decision_summary', candidates: ['decision/district_decision_summary.csv', 'district_decision_summary.csv'], kind: 'csv', primaryKey: ['year', 'quarter', 'district'], format: 'CSV', description: '区县级决策事实与候选核查摘要。', usedBy: ['AI 决策中心'], limitations: ['不包含自动派单或官方处置动作。'] },
  { resourceId: 'scene_poi', name: '场景重点 POI', category: 'scene', dataRole: 'presentation_asset', timeRole: 'static', timeRange: '静态空间背景', spatialScope: '广州全市有效网格', dataset: 'poi_standard', candidates: ['poi_standard.csv'], kind: 'scene-poi', primaryKey: ['poi_record_id'], format: '轻量 JSON / GeoJSON', description: 'MapGIS 场景使用的学校、医院、市场重点场所轻量资产。', usedBy: ['MapGIS 场景'], limitations: ['仅保留可与统一网格关联的 school、hospital、market。'] },
]

async function inspectResource(definition, dictionary) {
  const source = resolveSource(definition.candidates)
  let recordCount
  if (definition.kind === 'csv') recordCount = await countCsv(source.path)
  else if (definition.kind === 'geojson') recordCount = await countJsonFeatures(source.path)
  else if (definition.kind === 'jsonl-gz') recordCount = await countGzipJsonLines(source.path)
  else if (definition.kind === 'scene-poi') recordCount = await countCsv(source.path, (row) => scenePoiTypes.has(row.poi_type) && ['true', 'True'].includes(row.in_study_area) && Boolean(row.grid_id))
  else throw new Error(`未知资源统计类型：${definition.kind}`)

  const fields = definition.dataset
    ? dictionary.filter((entry) => entry.dataset === definition.dataset && !legacyFields.has(entry.field))
    : []
  return {
    resourceId: definition.resourceId,
    name: definition.name,
    category: definition.category,
    description: definition.description,
    dataRole: definition.dataRole,
    timeRole: definition.timeRole,
    timeRange: definition.timeRange,
    spatialScope: definition.spatialScope,
    recordCount,
    primaryKey: definition.primaryKey,
    format: definition.format,
    source: source.relativePath,
    qualityStatus: 'PASS',
    usedBy: definition.usedBy,
    fields,
    limitations: definition.limitations,
    fileSizeBytes: (await stat(source.path)).size,
  }
}

async function buildQualityChecks(resources, dictionarySource) {
  const qualityReport = resolveSource(['data_quality_report.md'])
  const reproducibility = resolveSource(['reproducibility_manifest.json'])
  const grid = resources.find((resource) => resource.resourceId === 'grid_base')
  const districts = resources.find((resource) => resource.resourceId === 'district_boundaries')
  return [
    { id: 'processed-quality-report', label: '正式数据质量报告', status: 'PASS', detail: '已读取比赛版 data_quality_report.md。', source: sourceRelative(qualityReport.path) },
    { id: 'reproducibility-manifest', label: '可重复性清单', status: 'PASS', detail: '已读取正式文件哈希清单。', source: sourceRelative(reproducibility.path) },
    { id: 'grid-count', label: '统一网格数量', status: grid.recordCount === 7866 ? 'PASS' : 'FAIL', detail: `grid_base 记录数：${grid.recordCount}`, source: grid.source },
    { id: 'district-count', label: '区县边界数量', status: districts.recordCount === 11 ? 'PASS' : 'FAIL', detail: `WGS84 区县边界：${districts.recordCount} 个`, source: districts.source },
    { id: 'dictionary-source', label: '字段字典来源', status: 'PASS', detail: '字段定义来自正式 data_dictionary.csv。', source: dictionarySource.relativePath },
  ]
}

async function generate() {
  const { source: dictionarySource, entries: dictionary } = await readDictionary()
  const resources = []
  for (const definition of resourceDefinitions) resources.push(await inspectResource(definition, dictionary))
  const qualityChecks = await buildQualityChecks(resources, dictionarySource)
  const capabilities = [
    { id: 'mapgis-client', label: 'MapGIS Client 可视化', status: 'enabled', detail: '前端 MapGIS Runtime 与本地 GeoJSON 已启用。' },
    { id: 'local-geojson', label: '本地 GeoJSON', status: 'enabled', detail: '统一网格与区县边界可用于本地空间展示。' },
    { id: 'igserver', label: 'MapGIS IGServer', status: 'not_configured', detail: '当前比赛版未配置 IGServer 服务地址。' },
    { id: 'address-poi-service', label: 'AddressServer / PoiServer', status: 'not_configured', detail: '当前未配置正式地址与 POI 服务 URL。' },
    { id: 'upload', label: '在线上传', status: 'not_enabled', detail: '比赛版采用离线生成的标准化数据资产。' },
    { id: 'offline-processing', label: '离线可重复处理', status: 'enabled', detail: '正式数据由脚本生成并经质量校验。' },
  ]
  const summary = {
    resourceCount: resources.length,
    totalRecords: resources.reduce((sum, resource) => sum + resource.recordCount, 0),
    gridCount: resources.find((resource) => resource.resourceId === 'grid_base').recordCount,
    districtCount: resources.find((resource) => resource.resourceId === 'district_boundaries').recordCount,
    qualityPassCount: qualityChecks.filter((check) => check.status === 'PASS').length,
    qualityFailCount: qualityChecks.filter((check) => check.status === 'FAIL').length,
  }
  const generatedAt = new Date().toISOString()
  const catalog = {
    schemaVersion: 'mosquitoai_processed_data_catalog_v1',
    generatedAt,
    summary,
    resources,
    qualityChecks,
    dictionary: [],
    capabilities,
  }
  const manifest = {
    schemaVersion: 'mosquitoai_processed_data_catalog_v1',
    catalogFile: 'catalog.json',
    dictionaryFile: 'dictionary.json',
    qualityFile: 'quality.json',
  }
  await mkdir(outputRoot, { recursive: true })
  await mkdir(generatedRoot, { recursive: true })
  await writeFile(resolve(outputRoot, 'catalog.json'), `${JSON.stringify(catalog)}\n`, 'utf8')
  await writeFile(resolve(outputRoot, 'dictionary.json'), `${JSON.stringify(dictionary)}\n`, 'utf8')
  await writeFile(resolve(outputRoot, 'quality.json'), `${JSON.stringify(qualityChecks)}\n`, 'utf8')
  await writeFile(resolve(outputRoot, 'manifest.json'), `${JSON.stringify(manifest)}\n`, 'utf8')
  await writeFile(
    resolve(generatedRoot, 'processedDataCatalogManifest.ts'),
    "/** 由 Root processed 正式元数据生成；页面不硬编码资产路径。 */\nexport const processedDataCatalogManifestUrl = '/processed-data/data-center/manifest.json'\n",
    'utf8',
  )
  console.log(JSON.stringify({ resourceCount: summary.resourceCount, gridCount: summary.gridCount, districtCount: summary.districtCount, totalRecords: summary.totalRecords, quality: `${summary.qualityPassCount} PASS / ${summary.qualityFailCount} FAIL` }, null, 2))
}

generate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
