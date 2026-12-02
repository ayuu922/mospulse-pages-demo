import { createReadStream } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const projectRoot = resolve(frontendRoot, '..')
const sourceRoot = resolve(projectRoot, 'data', 'processed', 'decision')
const knowledgeRoot = resolve(projectRoot, 'scripts', '10_decision_support', 'knowledge')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'decision')
const generatedRoot = resolve(frontendRoot, 'src', 'generated')

const sources = {
  facts: resolve(sourceRoot, 'grid_decision_facts.csv'),
  recommendations: resolve(sourceRoot, 'grid_structured_recommendations.jsonl.gz'),
  microhabitat: resolve(sourceRoot, 'grid_microhabitat_context.jsonl.gz'),
  attribution: resolve(sourceRoot, 'grid_attribution_context.jsonl.gz'),
  districts: resolve(sourceRoot, 'district_decision_summary.csv'),
  manifest: resolve(sourceRoot, 'decision_manifest.json'),
  rules: resolve(knowledgeRoot, 'decision_rules.json'),
  ruleSources: resolve(knowledgeRoot, 'rule_sources.json'),
  controlKnowledge: resolve(knowledgeRoot, 'control_knowledge.json'),
}

const years = [2022, 2023, 2024, 2025, 2026]
const quarters = [1, 2, 3, 4]
const factFields = [
  'year', 'quarter', 'grid_row', 'grid_col', 'grid_id', 'wgs84_lon', 'wgs84_lat',
  'district', 'district_code', 'period_semantics', 'risk_value', 'risk_level', 'risk_level_code',
  'risk_source', 'value_source', 'hotspot_class', 'gi_zscore', 'gi_pvalue', 'is_formal_hotspot',
  'previous_risk_source', 'persistence_status', 'transition_type', 'local_moran_i', 'lisa_pvalue',
  'lisa_cluster', 'population_count', 'poi_school_count', 'poi_hospital_count', 'poi_park_count',
  'poi_market_count', 'poi_square_count', 'poi_total_count', 'key_poi_count', 'city_population_rank',
  'district_population_rank', 'city_key_poi_rank', 'district_key_poi_rank', 'competition_rank',
  'attribution_availability', 'is_out_of_training_domain', 'limitations_json', 'provenance_json',
  'validation_issues_json',
]
const districtFields = [
  'year', 'quarter', 'district', 'district_code', 'risk_source', 'grid_count', 'risk_mean', 'risk_max',
  'risk_level_1_count', 'risk_level_2_count', 'risk_level_3_count', 'risk_level_4_count',
  'formal_hotspot_count', 'top_priority_grids_json', 'hotspot_area_km2', 'hotspot_population',
  'hotspot_school_count', 'hotspot_hospital_count', 'hotspot_market_count', 'hotspot_park_count',
  'hotspot_square_count', 'hotspot_poi_total',
]
const stringFields = new Set([
  'grid_id', 'district', 'district_code', 'period_semantics', 'risk_level', 'risk_source', 'value_source',
  'hotspot_class', 'previous_risk_source', 'persistence_status', 'transition_type', 'lisa_cluster',
  'attribution_availability',
])
const jsonFields = new Set(['limitations_json', 'provenance_json', 'validation_issues_json', 'top_priority_grids_json'])
const booleanFields = new Set(['is_formal_hotspot', 'is_out_of_training_domain'])

function parseCsvLine(line) {
  const values = []
  let value = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"' && quoted && line[index + 1] === '"') { value += '"'; index += 1 }
    else if (character === '"') quoted = !quoted
    else if (character === ',' && !quoted) { values.push(value); value = '' }
    else value += character
  }
  if (quoted) throw new Error('M5 CSV 存在未闭合引号')
  values.push(value)
  return values
}

async function* csvRows(path) {
  const lines = createInterface({ input: createReadStream(path, { encoding: 'utf8' }), crlfDelay: Infinity })
  let columns
  let lineNumber = 0
  for await (const rawLine of lines) {
    lineNumber += 1
    const line = lineNumber === 1 ? rawLine.replace(/^\uFEFF/, '') : rawLine
    if (!line) continue
    const values = parseCsvLine(line)
    if (!columns) { columns = values; continue }
    if (values.length !== columns.length) throw new Error(`${path} 第${lineNumber}行列数不一致`)
    yield Object.fromEntries(columns.map((column, index) => [column, values[index] ?? '']))
  }
}

async function* gzipJsonLines(path) {
  const lines = createInterface({ input: createReadStream(path).pipe(createGunzip()), crlfDelay: Infinity })
  for await (const line of lines) if (line) yield JSON.parse(line)
}

function convert(column, value) {
  if (value === '') return null
  if (jsonFields.has(column)) return JSON.parse(value)
  if (stringFields.has(column)) return value
  if (booleanFields.has(column)) {
    if (value === 'True' || value === 'true') return true
    if (value === 'False' || value === 'false') return false
    throw new Error(`${column} 包含无效布尔值 ${value}`)
  }
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(`${column} 包含非有限值 ${value}`)
  return number
}

function compact(records, columns) {
  return { columns, rows: records.map((record) => columns.map((column) => record[column] ?? null)) }
}

async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `${JSON.stringify(value)}\n`, 'utf8')
}

function sourceRelative(path) {
  return relative(projectRoot, path).replaceAll('\\', '/')
}

function sameCounts(actual, expected) {
  return Object.keys(actual).every((key) => actual[key] === expected[key])
}

async function generateGridShards() {
  const factIterator = csvRows(sources.facts)[Symbol.asyncIterator]()
  const recommendationIterator = gzipJsonLines(sources.recommendations)[Symbol.asyncIterator]()
  const files = {}
  const priorityCounts = { routine_attention: 0, focused_attention: 0, priority_inspection: 0, high_priority_inspection: 0 }
  let currentPeriod = null
  let currentRows = []
  let total = 0

  async function flush() {
    if (!currentPeriod) return
    if (currentRows.length !== 7866) throw new Error(`${currentPeriod} 决策分片应为7866行，实际${currentRows.length}`)
    const [yearText, quarterText] = currentPeriod.split('-Q')
    const filename = `grid/${yearText}-q${quarterText}.json`
    await writeJson(resolve(outputRoot, filename), compact(currentRows, [...factFields.filter((field) => !field.endsWith('_json')), 'limitations', 'provenance', 'validation_issues', 'recommendation']))
    files[currentPeriod] = filename
    currentRows = []
  }

  while (true) {
    const [factStep, recommendationStep] = await Promise.all([factIterator.next(), recommendationIterator.next()])
    if (factStep.done || recommendationStep.done) {
      if (factStep.done !== recommendationStep.done) throw new Error('事实表与结构化建议行数不一致')
      break
    }
    const raw = factStep.value
    const recommendation = recommendationStep.value
    const record = Object.fromEntries(factFields.map((field) => [field, convert(field, raw[field] ?? '')]))
    const expectedId = `GRID:${record.year}:Q${record.quarter}:${record.grid_id}`
    if (recommendation.recommendation_id !== expectedId) {
      throw new Error(`事实与建议主键错位：${expectedId} / ${recommendation.recommendation_id}`)
    }
    const period = `${record.year}-Q${record.quarter}`
    if (currentPeriod && period !== currentPeriod) await flush()
    currentPeriod = period
    const priorityKey = recommendation.decision_priority?.key
    if (!(priorityKey in priorityCounts)) throw new Error(`未知候选优先级 ${priorityKey}`)
    priorityCounts[priorityKey] += 1
    currentRows.push({
      ...Object.fromEntries(factFields.filter((field) => !field.endsWith('_json')).map((field) => [field, record[field]])),
      limitations: record.limitations_json,
      provenance: record.provenance_json,
      validation_issues: record.validation_issues_json,
      recommendation,
    })
    total += 1
  }
  await flush()
  return { files, priorityCounts, total }
}

async function generateDistrictShards() {
  const grouped = new Map()
  for await (const raw of csvRows(sources.districts)) {
    const record = Object.fromEntries(districtFields.map((field) => [field, convert(field, raw[field] ?? '')]))
    record.top_priority_grids = record.top_priority_grids_json
    delete record.top_priority_grids_json
    const key = `${record.year}-Q${record.quarter}`
    grouped.set(key, [...(grouped.get(key) ?? []), record])
  }
  const files = {}
  const columns = [...districtFields.filter((field) => field !== 'top_priority_grids_json'), 'top_priority_grids']
  for (const [key, records] of grouped) {
    if (records.length !== 11) throw new Error(`${key} 区县摘要应为11行`)
    const [yearText, quarterText] = key.split('-Q')
    const filename = `district/${yearText}-q${quarterText}.json`
    await writeJson(resolve(outputRoot, filename), compact(records, columns))
    files[key] = filename
  }
  return files
}

async function generateContextAssets() {
  const microRecords = []
  for await (const record of gzipJsonLines(sources.microhabitat)) {
    microRecords.push({
      grid_id: record.grid_id, district: record.district, temporal_role: record.temporal_role,
      profile: JSON.parse(record.profile_json), district_comparison: JSON.parse(record.district_comparison_json),
    })
  }
  if (microRecords.length !== 7866) throw new Error('静态微生境画像应为7866行')
  await writeJson(resolve(outputRoot, 'microhabitat-profile.json'), compact(microRecords, ['grid_id', 'district', 'temporal_role', 'profile', 'district_comparison']))

  const attributionByQuarter = new Map(quarters.map((quarter) => [quarter, []]))
  for await (const record of gzipJsonLines(sources.attribution)) {
    attributionByQuarter.get(Number(record.quarter))?.push({
      grid_id: record.grid_id, quarter: Number(record.quarter), scope: record.scope,
      model_version: record.model_version, is_out_of_training_domain: Boolean(record.is_out_of_training_domain),
      top_contributions: JSON.parse(record.top_contributions_json),
    })
  }
  const files = {}
  for (const quarter of quarters) {
    const records = attributionByQuarter.get(quarter)
    if (records.length !== 7866) throw new Error(`Q${quarter} attribution应为7866行`)
    const filename = `attribution/q${quarter}.json`
    await writeJson(resolve(outputRoot, filename), compact(records, ['grid_id', 'quarter', 'scope', 'model_version', 'is_out_of_training_domain', 'top_contributions']))
    files[String(quarter)] = filename
  }
  return files
}

async function generate() {
  // 只清理M5派生缓存；Root processed输出保持只读。
  await rm(outputRoot, { recursive: true, force: true })
  await mkdir(generatedRoot, { recursive: true })
  const rootManifest = JSON.parse(await readFile(sources.manifest, 'utf8'))
  const [{ files: gridFiles, priorityCounts, total }, districtFiles, attributionFiles, rules, ruleSources, controlKnowledge] = await Promise.all([
    generateGridShards(), generateDistrictShards(), generateContextAssets(),
    readFile(sources.rules, 'utf8').then(JSON.parse), readFile(sources.ruleSources, 'utf8').then(JSON.parse),
    readFile(sources.controlKnowledge, 'utf8').then(JSON.parse),
  ])
  if (total !== 157320 || Object.keys(gridFiles).length !== 20 || Object.keys(districtFiles).length !== 20) {
    throw new Error('M5分片数量或总行数不正确')
  }
  if (!sameCounts(priorityCounts, rootManifest.summary.priority_counts)) {
    throw new Error('候选优先级分布与Root manifest不一致')
  }
  await Promise.all([
    writeJson(resolve(outputRoot, 'rules.json'), rules),
    writeJson(resolve(outputRoot, 'knowledge.json'), { rule_sources: ruleSources, control_knowledge: controlKnowledge }),
  ])
  const manifest = {
    schemaVersion: 'mosquitoai_processed_decision_v1',
    rulesetVersion: rootManifest.ruleset_version,
    gridCount: 7866,
    districtCount: 11,
    periodCount: 20,
    availableYears: years,
    availableQuarters: quarters,
    gridFiles,
    districtFiles,
    attributionFiles,
    microhabitatFile: 'microhabitat-profile.json',
    rulesFile: 'rules.json',
    knowledgeFile: 'knowledge.json',
    priorityCounts,
    generatedFrom: Object.fromEntries(Object.entries(sources).map(([key, path]) => [key, sourceRelative(path)])),
  }
  await writeJson(resolve(outputRoot, 'manifest.json'), manifest)
  await writeFile(
    resolve(generatedRoot, 'processedDecisionManifest.ts'),
    "/** 由Root正式Decision Support输出生成；页面不硬编码分片路径。 */\nexport const processedDecisionAssetManifestUrl = '/processed-data/decision/manifest.json'\n",
    'utf8',
  )
  console.log(JSON.stringify({ periodCount: 20, gridCountPerPeriod: 7866, total, districtRows: 220, attributionRows: 31464, priorityCounts }, null, 2))
}

generate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
