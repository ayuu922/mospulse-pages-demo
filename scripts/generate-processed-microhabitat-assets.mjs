import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const projectRoot = resolve(frontendRoot, '..')
const sourceRoot = resolve(projectRoot, 'data', 'processed', 'explanation')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'microhabitat')
const globalOutputRoot = resolve(outputRoot, 'global-attribution')
const localOutputRoot = resolve(outputRoot, 'grid-attribution')
const hotspotOutputRoot = resolve(outputRoot, 'hotspot-comparison')
const generatedSourceRoot = resolve(frontendRoot, 'src', 'generated')

const sourcePaths = {
  gridBase: resolve(projectRoot, 'data', 'processed', 'grid_base.csv'),
  annualDominantDriver: resolve(scriptDirectory, 'source-data', 'SHAP_Values_Rmax_全年.csv'),
  globalAttribution: resolve(sourceRoot, 'environment_attribution_global.csv'),
  gridAttribution: resolve(sourceRoot, 'environment_attribution_grid_quarter.csv'),
  modelMetadata: resolve(sourceRoot, 'environment_attribution_model_metadata.csv'),
  profile: resolve(sourceRoot, 'microhabitat_grid_profile.csv'),
  districtSummary: resolve(sourceRoot, 'microhabitat_district_summary.csv'),
  hotspotComparison: resolve(sourceRoot, 'hotspot_microhabitat_comparison.csv'),
}

const quarters = [1, 2, 3, 4]
const hotspotYears = [2022, 2023, 2024, 2025]
const stringFields = new Set([
  'grid_id', 'district', 'feature_name', 'feature_group', 'model_version', 'output_scale',
  'target_definition', 'risk_source', 'comparison_definition', 'interpretation_scope',
  'analysis_scope', 'time_scope', 'importance_definition', 'contribution_strength_definition',
  'direction_definition', 'derived_feature_interpretation', 'driver',
])
const booleanFields = new Set(['is_out_of_training_domain'])
const profileFields = [
  'grid_id', 'district', 'ground_impervious', 'ground_permeable', 'infrastructure_light',
  'shelters', 'structure_general', 'structure_high_risk', 'vegetation_high', 'vegetation_low',
  'waste_containers', 'water_accumulated', 'water_artificial', 'water_natural',
]
const metadataFields = [
  'quarter', 'model_version', 'target_definition', 'output_scale', 'analysis_scope', 'time_scope',
  'importance_definition', 'contribution_strength_definition', 'direction_definition',
  'derived_feature_interpretation',
]
const annualDominantDriverFields = [
  'grid_id', 'driver', 'shap_value', 'strength', 'wgs84_lon', 'wgs84_lat',
]
const annualDriverColumns = [
  ['SHAP_温度×降水量', 'temperature_precipitation'],
  ['SHAP_人口密度', 'population_density'],
  ['SHAP_轻型基础设施', 'infrastructure_light'],
  ['SHAP_一般建筑结构', 'structure_general'],
  ['SHAP_植被覆盖度', 'vegetation_cover'],
  ['SHAP_透水地面', 'permeable_ground'],
]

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
  if (quoted) throw new Error('M4 CSV 存在未闭合的引号字段')
  values.push(value)
  return values
}

async function readCsv(path) {
  const text = (await readFile(path, 'utf8')).replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/).filter((line) => line.length > 0)
  if (lines.length < 2) throw new Error(`${path} 没有数据记录`)
  const columns = parseCsvLine(lines[0])
  const rows = lines.slice(1).map((line, rowIndex) => {
    const values = parseCsvLine(line)
    if (values.length !== columns.length) throw new Error(`${path} 第 ${rowIndex + 2} 行列数不一致`)
    return Object.fromEntries(columns.map((column, index) => [column, values[index] ?? '']))
  })
  return { columns, rows }
}

function convertValue(column, rawValue) {
  if (rawValue === '') return null
  if (stringFields.has(column)) return rawValue
  if (booleanFields.has(column)) {
    if (rawValue === 'True' || rawValue === 'true') return true
    if (rawValue === 'False' || rawValue === 'false') return false
    throw new Error(`${column} 包含无效布尔值：${rawValue}`)
  }
  const numericValue = Number(rawValue)
  if (!Number.isFinite(numericValue)) throw new Error(`${column} 包含非有限数值：${rawValue}`)
  return numericValue
}

function toCompactTable(records, columns) {
  return {
    columns,
    rows: records.map((record) => columns.map((column) => convertValue(column, record[column] ?? ''))),
  }
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value)}\n`, 'utf8')
}

function relativeSource(path) {
  return relative(projectRoot, path).replaceAll('\\', '/')
}

function assertUnique(records, keyOf, label) {
  const keys = new Set()
  records.forEach((record) => {
    const key = keyOf(record)
    if (keys.has(key)) throw new Error(`${label} 主键重复：${key}`)
    keys.add(key)
  })
  return keys
}

function coordinateKey(longitude, latitude) {
  return `${Number(longitude).toFixed(8)},${Number(latitude).toFixed(8)}`
}

function deriveAnnualDominantDrivers(annualTable, gridBaseTable) {
  const gridByCoordinate = new Map(
    gridBaseTable.rows.map((row) => [
      coordinateKey(row.wgs84_lon, row.wgs84_lat),
      row,
    ]),
  )
  const annualDrivers = annualTable.rows.map((row, rowIndex) => {
    const longitude = Number(row.wgs84_lon)
    const latitude = Number(row.wgs84_lat)
    const grid = gridByCoordinate.get(coordinateKey(longitude, latitude))
    if (!grid) throw new Error(`全年主导因素第 ${rowIndex + 2} 行找不到正式 grid_id`)
    let winner = null
    annualDriverColumns.forEach(([column, driver]) => {
      const shapValue = Number(row[column])
      if (!Number.isFinite(shapValue)) throw new Error(`${column} 包含非有限 SHAP 值`)
      if (!winner || Math.abs(shapValue) > winner.strength) {
        winner = { driver, shap_value: shapValue, strength: Math.abs(shapValue) }
      }
    })
    if (!winner) throw new Error(`全年主导因素第 ${rowIndex + 2} 行没有可用 SHAP 列`)
    return {
      grid_id: grid.grid_id,
      ...winner,
      wgs84_lon: longitude,
      wgs84_lat: latitude,
    }
  })
  assertUnique(annualDrivers, (row) => row.grid_id, '全年主导驱动因素')
  return annualDrivers
}

async function generate() {
  // 只清理 M4 派生资产，保留源码 mock 作为显式 VITE_DATA_SOURCE=mock 的离线备用。
  await rm(outputRoot, { recursive: true, force: true })
  await Promise.all([
    mkdir(globalOutputRoot, { recursive: true }),
    mkdir(localOutputRoot, { recursive: true }),
    mkdir(hotspotOutputRoot, { recursive: true }),
    mkdir(generatedSourceRoot, { recursive: true }),
  ])
  const [gridBase, annualDominantDriver, globalAttribution, gridAttribution, modelMetadata, profile, districtSummary, hotspotComparison] = await Promise.all([
    readCsv(sourcePaths.gridBase), readCsv(sourcePaths.annualDominantDriver),
    readCsv(sourcePaths.globalAttribution), readCsv(sourcePaths.gridAttribution),
    readCsv(sourcePaths.modelMetadata), readCsv(sourcePaths.profile),
    readCsv(sourcePaths.districtSummary), readCsv(sourcePaths.hotspotComparison),
  ])
  if (globalAttribution.rows.length !== 87) throw new Error('global attribution 源表应为 87 行')
  if (gridAttribution.rows.length !== 534888) throw new Error('grid attribution 应为 534,888 行')
  if (modelMetadata.rows.length !== 4) throw new Error('model metadata 应为 4 行')
  if (profile.rows.length !== 7866) throw new Error('microhabitat profile 应为 7,866 行')
  if (districtSummary.rows.length !== 132) throw new Error('district summary 应为 132 行')
  if (hotspotComparison.rows.length !== 192) throw new Error('hotspot comparison 应为 192 行')
  if (annualDominantDriver.rows.length !== 2243) throw new Error('全年主导驱动因素源表应为 2,243 行')

  const profileIds = assertUnique(profile.rows, (row) => row.grid_id, 'microhabitat profile')
  if (profileIds.size !== 7866) throw new Error('microhabitat profile grid_id 不完整')
  const annualDominantDrivers = deriveAnnualDominantDrivers(annualDominantDriver, gridBase)
  const globalFiles = {}
  const localFiles = {}
  let generatedGlobalCount = 0
  let generatedLocalCount = 0
  for (const quarter of quarters) {
    const globalRows = globalAttribution.rows
      .filter((row) => Number(row.quarter) === quarter)
      .sort((first, second) => Number(first.rank) - Number(second.rank))
    const localRows = gridAttribution.rows.filter((row) => Number(row.quarter) === quarter)
    if (globalRows.length === 0) throw new Error(`Q${quarter} 缺少全局环境贡献`)
    if (localRows.length !== 133722) throw new Error(`Q${quarter} 局部归因应为 133,722 行`)
    const localIds = new Set(localRows.map((row) => row.grid_id))
    if (localIds.size !== 7866 || [...profileIds].some((id) => !localIds.has(id))) {
      throw new Error(`Q${quarter} 局部归因 grid_id 与 profile 不一致`)
    }
    const filename = `q${quarter}.json`
    await Promise.all([
      writeJson(resolve(globalOutputRoot, filename), toCompactTable(globalRows, globalAttribution.columns)),
      writeJson(resolve(localOutputRoot, filename), toCompactTable(localRows, gridAttribution.columns)),
    ])
    globalFiles[String(quarter)] = `global-attribution/${filename}`
    localFiles[String(quarter)] = `grid-attribution/${filename}`
    generatedGlobalCount += globalRows.length
    generatedLocalCount += localRows.length
  }

  const districtNames = new Set(districtSummary.rows.map((row) => row.district))
  if (districtNames.size !== 11) throw new Error('district summary 必须覆盖广州 11 区')
  const hotspotFiles = {}
  const hotspotKeys = assertUnique(
    hotspotComparison.rows,
    (row) => `${row.year}-Q${row.quarter}-${row.feature_name}`,
    'hotspot comparison',
  )
  if (hotspotKeys.size !== 192 || hotspotComparison.rows.some((row) => Number(row.year) === 2026)) {
    throw new Error('M4 hotspot comparison 必须仅含 2022—2025')
  }
  for (const year of hotspotYears) {
    for (const quarter of quarters) {
      const key = `${year}-Q${quarter}`
      const records = hotspotComparison.rows.filter(
        (row) => Number(row.year) === year && Number(row.quarter) === quarter,
      )
      if (records.length !== 12) throw new Error(`${key} hotspot comparison 应为 12 类`)
      const filename = `${year}-q${quarter}.json`
      await writeJson(resolve(hotspotOutputRoot, filename), toCompactTable(records, hotspotComparison.columns))
      hotspotFiles[key] = `hotspot-comparison/${filename}`
    }
  }

  await Promise.all([
    writeJson(resolve(outputRoot, 'microhabitat-profile.json'), toCompactTable(profile.rows, profileFields)),
    writeJson(resolve(outputRoot, 'district-summary.json'), toCompactTable(districtSummary.rows, districtSummary.columns)),
    writeJson(resolve(outputRoot, 'model-metadata.json'), toCompactTable(modelMetadata.rows, metadataFields)),
    writeJson(resolve(outputRoot, 'dominant-driver-rmax-annual.json'), toCompactTable(annualDominantDrivers, annualDominantDriverFields)),
  ])
  const manifest = {
    schemaVersion: 'mosquitoai_processed_microhabitat_v1',
    gridCount: profile.rows.length,
    globalAttributionCount: generatedGlobalCount,
    gridAttributionCount: generatedLocalCount,
    profileCount: profile.rows.length,
    districtSummaryCount: districtSummary.rows.length,
    hotspotComparisonCount: hotspotComparison.rows.length,
    availableQuarters: quarters,
    hotspotYears,
    globalAttributionFiles: globalFiles,
    gridAttributionFiles: localFiles,
    hotspotComparisonFiles: hotspotFiles,
    profileFile: 'microhabitat-profile.json',
    districtSummaryFile: 'district-summary.json',
    metadataFile: 'model-metadata.json',
    annualDominantDriverCount: annualDominantDrivers.length,
    annualDominantDriverFile: 'dominant-driver-rmax-annual.json',
    generatedFrom: Object.fromEntries(
      Object.entries(sourcePaths).map(([key, path]) => [key, relativeSource(path)]),
    ),
  }
  await writeJson(resolve(outputRoot, 'manifest.json'), manifest)
  await writeFile(
    resolve(generatedSourceRoot, 'processedMicrohabitatManifest.ts'),
    "/** 由正式环境归因 processed CSV 生成；页面不硬编码分片路径。 */\nexport const processedMicrohabitatAssetManifestUrl = '/processed-data/microhabitat/manifest.json'\n",
    'utf8',
  )
  console.log(JSON.stringify({
    gridCount: profile.rows.length,
    globalAttributionCount: generatedGlobalCount,
    gridAttributionCount: generatedLocalCount,
    districtSummaryCount: districtSummary.rows.length,
    hotspotComparisonCount: hotspotComparison.rows.length,
    attributionQuarterCount: quarters.length,
    hotspotPeriodCount: hotspotYears.length * quarters.length,
  }, null, 2))
}

generate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
