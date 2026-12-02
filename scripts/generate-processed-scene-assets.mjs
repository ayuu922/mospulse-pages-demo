import { createReadStream } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const projectRoot = resolve(frontendRoot, '..')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'scene')
const generatedRoot = resolve(frontendRoot, 'src', 'generated')
const decisionRoot = resolve(projectRoot, 'data', 'processed', 'decision')

const sources = {
  facts: resolve(decisionRoot, 'grid_decision_facts.csv'),
  recommendations: resolve(decisionRoot, 'grid_structured_recommendations.jsonl.gz'),
  poi: resolve(projectRoot, 'data', 'processed', 'poi_standard.csv'),
  districtBoundaries: resolve(projectRoot, 'data', 'processed', 'mapgis', 'guangzhou_district_wgs84.geojson'),
  geometry: resolve(projectRoot, 'data', 'processed', 'mapgis', 'grid_base.geojson'),
}

const years = [2022, 2023, 2024, 2025, 2026]
const quarters = [1, 2, 3, 4]
const formalHotspotClasses = new Set(['hotspot_99', 'hotspot_95'])
const poiTypes = new Set(['school', 'hospital', 'market'])
const priorityKeys = new Set([
  'routine_attention', 'focused_attention', 'priority_inspection', 'high_priority_inspection',
])
const periodColumns = [
  'year', 'quarter', 'grid_row', 'grid_col', 'grid_id', 'wgs84_lon', 'wgs84_lat',
  'district', 'district_code', 'risk_value', 'risk_level_code', 'risk_source',
  'hotspot_class', 'is_formal_hotspot', 'lisa_cluster', 'population_count',
  'candidate_priority_key', 'candidate_priority_label',
]
const poiColumns = [
  'poi_id', 'poi_type', 'name', 'wgs84_lon', 'wgs84_lat', 'district_code', 'grid_id',
]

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
  if (quoted) throw new Error('Scene CSV存在未闭合引号')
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

function numberField(record, field) {
  const value = Number(record[field])
  if (!Number.isFinite(value)) throw new Error(`${field}包含非有限值：${record[field]}`)
  return value
}

function booleanField(record, field) {
  if (record[field] === 'True' || record[field] === 'true') return true
  if (record[field] === 'False' || record[field] === 'false') return false
  throw new Error(`${field}包含无效布尔值：${record[field]}`)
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

async function generatePeriodAssets() {
  const factIterator = csvRows(sources.facts)[Symbol.asyncIterator]()
  const recommendationIterator = gzipJsonLines(sources.recommendations)[Symbol.asyncIterator]()
  const periodFiles = {}
  const gridIds = new Set()
  const districts = new Map()
  let currentPeriod = null
  let currentRows = []
  let total = 0

  async function flush() {
    if (!currentPeriod) return
    if (currentRows.length !== 7_866) {
      throw new Error(`${currentPeriod} Scene分片应为7866行，实际${currentRows.length}`)
    }
    const ids = new Set(currentRows.map((record) => record.grid_id))
    if (ids.size !== 7_866) throw new Error(`${currentPeriod} grid_id不唯一`)
    const [yearText, quarterText] = currentPeriod.split('-Q')
    const filename = `period/${yearText}-q${quarterText}.json`
    await writeJson(resolve(outputRoot, filename), compact(currentRows, periodColumns))
    periodFiles[currentPeriod] = filename
    currentRows = []
  }

  while (true) {
    const [factStep, recommendationStep] = await Promise.all([
      factIterator.next(), recommendationIterator.next(),
    ])
    if (factStep.done || recommendationStep.done) {
      if (factStep.done !== recommendationStep.done) throw new Error('Decision Facts与Recommendation行数不一致')
      break
    }
    const fact = factStep.value
    const recommendation = recommendationStep.value
    const year = numberField(fact, 'year')
    const quarter = numberField(fact, 'quarter')
    const gridId = fact.grid_id
    const expectedRecommendationId = `GRID:${year}:Q${quarter}:${gridId}`
    if (recommendation.recommendation_id !== expectedRecommendationId) {
      throw new Error(`Scene事实与候选优先级错位：${expectedRecommendationId}`)
    }
    const priorityKey = recommendation.decision_priority?.key
    const priorityLabel = recommendation.decision_priority?.label
    if (!priorityKeys.has(priorityKey) || typeof priorityLabel !== 'string') {
      throw new Error(`${expectedRecommendationId}缺少合法候选优先级`)
    }
    const riskValue = numberField(fact, 'risk_value')
    const riskLevelCode = numberField(fact, 'risk_level_code')
    const formalHotspot = booleanField(fact, 'is_formal_hotspot')
    if (riskValue < 0 || ![1, 2, 3, 4].includes(riskLevelCode)) {
      throw new Error(`${expectedRecommendationId}风险值或等级不合法`)
    }
    if (formalHotspot !== formalHotspotClasses.has(fact.hotspot_class)) {
      throw new Error(`${expectedRecommendationId}正式热点与Gi*类别不一致`)
    }
    const expectedSource = year === 2026 ? 'future_outlook' : 'historical_reconstruction'
    if (fact.risk_source !== expectedSource) throw new Error(`${expectedRecommendationId}风险来源不正确`)
    const period = `${year}-Q${quarter}`
    if (currentPeriod && currentPeriod !== period) await flush()
    currentPeriod = period
    gridIds.add(gridId)
    districts.set(fact.district_code, fact.district)
    currentRows.push({
      year,
      quarter,
      grid_row: numberField(fact, 'grid_row'),
      grid_col: numberField(fact, 'grid_col'),
      grid_id: gridId,
      wgs84_lon: numberField(fact, 'wgs84_lon'),
      wgs84_lat: numberField(fact, 'wgs84_lat'),
      district: fact.district,
      district_code: fact.district_code,
      risk_value: riskValue,
      risk_level_code: riskLevelCode,
      risk_source: fact.risk_source,
      hotspot_class: fact.hotspot_class,
      is_formal_hotspot: formalHotspot,
      lisa_cluster: fact.lisa_cluster,
      population_count: numberField(fact, 'population_count'),
      candidate_priority_key: priorityKey,
      candidate_priority_label: priorityLabel,
    })
    total += 1
  }
  await flush()
  if (total !== 157_320 || Object.keys(periodFiles).length !== 20 || gridIds.size !== 7_866) {
    throw new Error('Scene period总量、时间片或grid_id集合不正确')
  }
  return { periodFiles, gridIds, districts }
}

async function generatePoiAsset(gridIds, districts) {
  const records = []
  const typeCounts = { school: 0, hospital: 0, market: 0 }
  const formalDistrictCodes = new Set(districts.keys())
  for await (const record of csvRows(sources.poi)) {
    if (!poiTypes.has(record.poi_type)) continue
    if (record.in_study_area !== 'True' && record.in_study_area !== 'true') continue
    const longitude = numberField(record, 'wgs84_lon')
    const latitude = numberField(record, 'wgs84_lat')
    if (longitude < 112 || longitude > 115 || latitude < 21 || latitude > 25) {
      throw new Error(`${record.poi_record_id} WGS84坐标超出广州合理范围`)
    }
    if (!gridIds.has(record.grid_id)) throw new Error(`${record.poi_record_id}无法关联正式grid_id`)
    const districtCode = String(record.district_code ?? '').trim()
    if (!formalDistrictCodes.has(districtCode)) {
      throw new Error(`${record.poi_record_id} 缂哄皯鎴栦笉灞炰簬姝ｅ紡11涓尯鍘跨殑 district_code`)
    }
    typeCounts[record.poi_type] += 1
    records.push({
      poi_id: record.poi_record_id,
      poi_type: record.poi_type,
      name: record.name || null,
      wgs84_lon: longitude,
      wgs84_lat: latitude,
      district_code: districtCode,
      grid_id: record.grid_id,
    })
  }
  // 三类原始 POI 共 11,822 条，其中 2 条学校点明确位于研究区外且没有 grid_id，
  // 正式 Scene 资产只保留能够与统一网格建立空间关联的 11,820 条记录。
  if (records.length !== 11_820) throw new Error(`Scene重点POI应为11820条，实际${records.length}`)
  await writeJson(resolve(outputRoot, 'poi.json'), compact(records, poiColumns))
  return { count: records.length, typeCounts }
}

async function generateDistrictBoundaryAsset(districts) {
  const source = JSON.parse(await readFile(sources.districtBoundaries, 'utf8'))
  if (source.type !== 'FeatureCollection' || !Array.isArray(source.features)) {
    throw new Error('正式区县边界不是FeatureCollection')
  }
  const features = source.features.map((feature) => {
    const districtCode = String(feature.properties?.district_code ?? '')
    const districtName = String(feature.properties?.district ?? '')
    if (!districts.has(districtCode) || districts.get(districtCode) !== districtName) {
      throw new Error(`区县边界与grid归属不一致：${districtCode}/${districtName}`)
    }
    if (!['Polygon', 'MultiPolygon'].includes(feature.geometry?.type)) {
      throw new Error(`${districtName}边界不是Polygon/MultiPolygon`)
    }
    return {
      type: 'Feature',
      properties: { districtId: `district-${districtCode}`, districtName },
      geometry: feature.geometry,
    }
  })
  if (features.length !== 11 || new Set(features.map((feature) => feature.properties.districtId)).size !== 11) {
    throw new Error('Scene区县边界应包含11个唯一区县')
  }
  await writeJson(resolve(outputRoot, 'district-boundaries.geojson'), {
    type: 'FeatureCollection',
    features,
  })
  return features.length
}

async function generate() {
  // 只清理可重建Scene前端派生资产；Root processed始终只读。
  await rm(outputRoot, { recursive: true, force: true })
  await mkdir(generatedRoot, { recursive: true })
  const { periodFiles, gridIds, districts } = await generatePeriodAssets()
  const [poi, districtCount] = await Promise.all([
    generatePoiAsset(gridIds, districts),
    generateDistrictBoundaryAsset(districts),
  ])
  const regions = [
    { id: 'guangzhou', label: '广州市', districtCode: null },
    ...[...districts.entries()]
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([districtCode, label]) => ({ id: `district-${districtCode}`, label, districtCode })),
  ]
  const manifest = {
    schemaVersion: 'mosquitoai_processed_scene_v1',
    gridCount: 7_866,
    periodCount: 20,
    districtCount,
    poiCount: poi.count,
    poiTypeCounts: poi.typeCounts,
    availableYears: years,
    availableQuarters: quarters,
    regions,
    // 复用M2唯一geometry；Scene目录不复制第二份7,866格GeoJSON。
    geometryFile: '/processed-data/risk/grid-base.geojson',
    periodFiles,
    poiFile: 'poi.json',
    districtBoundaryFile: 'district-boundaries.geojson',
    generatedFrom: Object.fromEntries(
      Object.entries(sources).map(([key, path]) => [key, sourceRelative(path)]),
    ),
  }
  await writeJson(resolve(outputRoot, 'manifest.json'), manifest)
  await writeFile(
    resolve(generatedRoot, 'processedSceneManifest.ts'),
    "/** 由Root正式M2/M3/M5事实生成；页面不硬编码Scene分片路径。 */\nexport const processedSceneAssetManifestUrl = '/processed-data/scene/manifest.json'\n",
    'utf8',
  )
  console.log(JSON.stringify({
    periodCount: 20,
    gridCountPerPeriod: 7_866,
    totalGridRows: 157_320,
    poiCount: poi.count,
    poiTypeCounts: poi.typeCounts,
    districtCount,
  }, null, 2))
}

generate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
