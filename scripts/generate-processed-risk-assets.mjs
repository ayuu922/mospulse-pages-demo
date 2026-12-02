import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const projectRoot = resolve(frontendRoot, '..')
const processedRoot = resolve(projectRoot, 'data', 'processed')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'risk')
const reconstructionOutputRoot = resolve(outputRoot, 'historical-reconstruction')
const outlookOutputRoot = resolve(outputRoot, 'future-outlook')
const generatedSourceRoot = resolve(frontendRoot, 'src', 'generated')

const sourcePaths = {
  gridBase: resolve(processedRoot, 'grid_base.csv'),
  gridFeatures: resolve(processedRoot, 'grid_features.csv'),
  observations: resolve(processedRoot, 'mosquito_monitor_grid_quarter.csv'),
  historicalReconstructions: resolve(
    processedRoot,
    'reconstruction',
    'risk_reconstruction_grid_quarter.csv',
  ),
  futureOutlooks: resolve(
    processedRoot,
    'outlook',
    'risk_outlook_2026_quarter.csv',
  ),
  dictionary: resolve(processedRoot, 'data_dictionary.csv'),
  geometry: resolve(processedRoot, 'mapgis', 'grid_base.geojson'),
}

const observationFields = [
  'year',
  'quarter',
  'grid_row',
  'grid_col',
  'grid_id',
  'district',
  'district_code',
  'bi',
  'moi',
  'ssi',
  'adi',
  'risk_score_max',
  'risk_level_code',
  'risk_level',
  'risk_level_name',
  'classification_version',
  'point_count',
]

const historicalReconstructionFields = [
  'year',
  'quarter',
  'grid_row',
  'grid_col',
  'grid_id',
  'wgs84_lon',
  'wgs84_lat',
  'risk_score_reconstructed',
  'risk_level_code',
  'risk_level',
  'risk_level_name',
  'classification_version',
  'risk_source',
  'value_source',
  'reconstruction_version',
]

const futureOutlookFields = [
  'year',
  'quarter',
  'grid_row',
  'grid_col',
  'grid_id',
  'wgs84_lon',
  'wgs84_lat',
  'risk_score_outlook',
  'risk_level_code',
  'risk_level',
  'risk_level_name',
  'risk_source',
  'classification_version',
  'model_version',
]

const stringFields = new Set([
  'grid_id',
  'district',
  'district_code',
  'risk_level',
  'risk_level_name',
  'classification_version',
  'model_version',
  'risk_source',
  'value_source',
  'reconstruction_version',
])

const reconstructionVersion = 'monitoring_constrained_reconstruction_v1'
const outlookModelVersion = 'future_historical_median_v1'
const riskLevelLabels = { 1: 'Ⅰ', 2: 'Ⅱ', 3: 'Ⅲ', 4: 'Ⅳ' }

function classifyRiskScore(value) {
  if (!Number.isFinite(value) || value < 0) throw new Error('风险值必须为非负有限数值')
  if (value <= 1) return 1
  if (value <= 2) return 2
  if (value <= 3) return 3
  return 4
}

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
  if (quoted) throw new Error('CSV 存在未闭合的引号字段')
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
    if (values.length !== columns.length) {
      throw new Error(`${path} 第 ${rowIndex + 2} 行列数不一致`)
    }
    return Object.fromEntries(columns.map((column, index) => [column, values[index] ?? '']))
  })
  return { columns, rows }
}

function toCompactTable(records, columns) {
  return {
    columns,
    rows: records.map((record) =>
      columns.map((column) => {
        const rawValue = record[column] ?? ''
        if (rawValue === '') return null
        if (stringFields.has(column)) return rawValue
        const numberValue = Number(rawValue)
        return Number.isFinite(numberValue) ? numberValue : rawValue
      }),
    ),
  }
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value)}\n`, 'utf8')
}

function relativeSource(path) {
  return relative(projectRoot, path).replaceAll('\\', '/')
}

async function generate() {
  // 整体清理生成目录，避免上一次业务口径的分片被浏览器缓存继续读取。
  await rm(outputRoot, { recursive: true, force: true })
  await mkdir(outputRoot, { recursive: true })
  await mkdir(reconstructionOutputRoot, { recursive: true })
  await mkdir(outlookOutputRoot, { recursive: true })
  await mkdir(generatedSourceRoot, { recursive: true })

  const [
    gridBase,
    gridFeatures,
    observations,
    historicalReconstructions,
    futureOutlooks,
    dictionary,
  ] = await Promise.all([
    readCsv(sourcePaths.gridBase),
    readCsv(sourcePaths.gridFeatures),
    readCsv(sourcePaths.observations),
    readCsv(sourcePaths.historicalReconstructions),
    readCsv(sourcePaths.futureOutlooks),
    readCsv(sourcePaths.dictionary),
  ])

  if (gridBase.rows.length !== 7866) throw new Error('grid_base 有效网格数量不是 7,866')
  if (gridFeatures.rows.length !== 7866 * 4) throw new Error('grid_features 不是完整季度长表')
  if (historicalReconstructions.rows.length !== 7866 * 16) {
    throw new Error('历史重建结果总数不是 125,856')
  }
  if (futureOutlooks.rows.length !== 7866 * 4) {
    throw new Error('2026 风险展望结果总数不是 31,464')
  }
  const gridBaseIds = new Set(gridBase.rows.map((row) => row.grid_id))
  const reconstructionPrimaryKeys = new Set()
  historicalReconstructions.rows.forEach((row) => {
    const year = Number(row.year)
    const quarter = Number(row.quarter)
    const riskScore = Number(row.risk_score_reconstructed)
    const key = `${year}-Q${quarter}-${row.grid_id}`
    if (reconstructionPrimaryKeys.has(key)) throw new Error(`历史重建主键重复：${key}`)
    reconstructionPrimaryKeys.add(key)
    if (!gridBaseIds.has(row.grid_id)) throw new Error(`历史重建包含未知 grid_id：${row.grid_id}`)
    if (row.classification_version !== 'gzcdc_rmax_v1') {
      throw new Error(`${key} classification_version 不正确`)
    }
    if (row.risk_source !== 'historical_reconstruction') throw new Error(`${key} risk_source 不正确`)
    if (!['observed', 'spatial_estimation'].includes(row.value_source)) {
      throw new Error(`${key} value_source 不正确`)
    }
    if (row.reconstruction_version !== reconstructionVersion) {
      throw new Error(`${key} reconstruction_version 不正确`)
    }
    const expectedLevel = classifyRiskScore(riskScore)
    row.risk_level_code = String(expectedLevel)
    row.risk_level_name = ['达标', '低度风险', '中度风险', '高度风险'][expectedLevel - 1]
    if (row.risk_level !== riskLevelLabels[expectedLevel]) {
      throw new Error(`${key} 风险等级与 gzcdc_rmax_v1 不一致`)
    }
  })

  const futureOutlookPrimaryKeys = new Set()
  futureOutlooks.rows.forEach((row) => {
    const year = Number(row.year)
    const quarter = Number(row.quarter)
    const riskScore = Number(row.risk_score_outlook)
    const key = `${year}-Q${quarter}-${row.grid_id}`
    if (futureOutlookPrimaryKeys.has(key)) throw new Error(`2026 风险展望主键重复：${key}`)
    futureOutlookPrimaryKeys.add(key)
    if (year !== 2026) throw new Error(`${key} 年份不是 2026`)
    if (!gridBaseIds.has(row.grid_id)) throw new Error(`2026 风险展望包含未知 grid_id：${row.grid_id}`)
    if (!Number.isFinite(riskScore) || riskScore < 0) throw new Error(`${key} 展望 Rmax 不是非负有限数`)
    if (row.classification_version !== 'gzcdc_rmax_v1') {
      throw new Error(`${key} classification_version 不正确`)
    }
    if (row.risk_source !== 'future_outlook') throw new Error(`${key} risk_source 不正确`)
    if (row.model_version !== outlookModelVersion) {
      throw new Error(`${key} model_version 不正确`)
    }
    const expectedLevel = classifyRiskScore(riskScore)
    row.risk_level_code = String(expectedLevel)
    row.risk_level_name = ['达标', '低度风险', '中度风险', '高度风险'][expectedLevel - 1]
    if (row.risk_level !== riskLevelLabels[expectedLevel]) {
      throw new Error(`${key} 风险等级与 gzcdc_rmax_v1 不一致`)
    }
  })

  const districts = [...new Map(
    gridBase.rows.map((row) => [row.district_code, { code: row.district_code, label: row.district }]),
  ).values()].sort((first, second) => first.code.localeCompare(second.code))
  const regions = [
    { id: 'guangzhou', label: '广州市', districtCode: null },
    ...districts.map((district) => ({
      id: `district-${district.code}`,
      label: district.label,
      districtCode: district.code,
    })),
  ]

  const availableYears = [...new Set(observations.rows.map((row) => Number(row.year)))].sort()
  const availableQuarters = [1, 2, 3, 4]
  const featureFiles = {}
  const observationFiles = {}
  const historicalReconstructionFiles = {}
  const futureOutlookFiles = {}

  for (const quarter of availableQuarters) {
    const records = gridFeatures.rows.filter((row) => Number(row.quarter) === quarter)
    const filename = `grid-features-q${quarter}.json`
    if (records.length !== 7866) throw new Error(`grid_features Q${quarter} 数量不是 7,866`)
    await writeJson(resolve(outputRoot, filename), toCompactTable(records, gridFeatures.columns))
    featureFiles[String(quarter)] = filename
  }

  for (const quarter of availableQuarters) {
    const key = `2026-Q${quarter}`
    const filename = `2026-q${quarter}.json`
    const records = futureOutlooks.rows.filter(
      (row) => Number(row.year) === 2026 && Number(row.quarter) === quarter,
    )
    if (records.length !== 7866) throw new Error(`${key} 风险展望网格数量不是 7,866`)
    const periodGridIds = new Set(records.map((row) => row.grid_id))
    if (periodGridIds.size !== 7866 || [...gridBaseIds].some((gridId) => !periodGridIds.has(gridId))) {
      throw new Error(`${key} 风险展望 grid_id 集合与 grid_base 不一致`)
    }
    await writeJson(
      resolve(outlookOutputRoot, filename),
      toCompactTable(records, futureOutlookFields),
    )
    futureOutlookFiles[key] = `future-outlook/${filename}`
  }

  for (const year of availableYears) {
    for (const quarter of availableQuarters) {
      const key = `${year}-Q${quarter}`
      const filename = `observations-${year}-q${quarter}.json`
      const records = observations.rows.filter(
        (row) => Number(row.year) === year && Number(row.quarter) === quarter,
      )
      await writeJson(resolve(outputRoot, filename), toCompactTable(records, observationFields))
      observationFiles[key] = filename

      const historicalFilename = `${year}-q${quarter}.json`
      const historicalRecords = historicalReconstructions.rows.filter(
        (row) => Number(row.year) === year && Number(row.quarter) === quarter,
      )
      if (historicalRecords.length !== 7866) {
        throw new Error(`${key} 历史重建网格数量不是 7,866`)
      }
      const historicalGridIds = new Set(historicalRecords.map((row) => row.grid_id))
      if (historicalGridIds.size !== 7866 || [...gridBaseIds].some((gridId) => !historicalGridIds.has(gridId))) {
        throw new Error(`${key} 历史重建 grid_id 集合与 grid_base 不一致`)
      }
      await writeJson(
        resolve(reconstructionOutputRoot, historicalFilename),
        toCompactTable(historicalRecords, historicalReconstructionFields),
      )
      historicalReconstructionFiles[key] = `historical-reconstruction/${historicalFilename}`
    }
  }

  // GeoJSON 是 processed 的只读派生副本；路径由清单管理，页面和组件不硬编码。
  const geometry = JSON.parse(await readFile(sourcePaths.geometry, 'utf8'))
  if (geometry.type !== 'FeatureCollection' || geometry.features?.length !== 7866) {
    throw new Error('grid_base.geojson 的网格数量或类型不正确')
  }
  await writeJson(resolve(outputRoot, 'grid-base.geojson'), geometry)

  const relevantDatasets = new Set(['grid_features', 'mosquito_monitor_grid_quarter'])
  const fieldMetadata = dictionary.rows
    .filter((row) => relevantDatasets.has(row.dataset))
    .map((row) => ({
      dataset: row.dataset,
      field: row.field,
      unit: row.unit || null,
      temporalRole: row.temporal_role,
      description: row.description,
      baselineStartYear: row.baseline_start_year ? Number(row.baseline_start_year) : null,
      baselineEndYear: row.baseline_end_year ? Number(row.baseline_end_year) : null,
      referenceYear: row.reference_year ? Number(row.reference_year) : null,
      methodOrVersion: row.method_or_version || null,
      notes: row.notes || null,
    }))

  const reconstructionObservedCount = historicalReconstructions.rows.filter(
    (row) => row.value_source === 'observed',
  ).length
  const reconstructionSpatialEstimationCount = historicalReconstructions.rows.filter(
    (row) => row.value_source === 'spatial_estimation',
  ).length
  const manifest = {
    schemaVersion: 'mosquitoai_processed_risk_v4',
    classificationVersion: 'gzcdc_rmax_v1',
    reconstructionVersion,
    outlookModelVersion,
    gridCount: gridBase.rows.length,
    observationCount: observations.rows.length,
    historicalReconstructionCount: historicalReconstructions.rows.length,
    reconstructionObservedCount,
    reconstructionSpatialEstimationCount,
    futureOutlookCount: futureOutlooks.rows.length,
    availableYears,
    futureOutlookYears: [2026],
    availableQuarters,
    regions,
    geometryFile: 'grid-base.geojson',
    featureFiles,
    observationFiles,
    historicalReconstructionFiles,
    futureOutlookFiles,
    fieldMetadata,
    generatedFrom: Object.fromEntries(
      Object.entries(sourcePaths).map(([key, path]) => [key, relativeSource(path)]),
    ),
  }
  await writeJson(resolve(outputRoot, 'manifest.json'), manifest)

  const generatedRegions = regions.map(({ id, label }) => ({ id, label }))
  const generatedSource = `import type { RegionOptionVM } from '@/types/viewModels/common'\n\n/** 由 grid_base.csv 的实际 district/district_code 生成，请勿手工维护区县列表。 */\nexport const processedRiskRegionOptions = ${JSON.stringify(generatedRegions, null, 2)} as const satisfies readonly RegionOptionVM[]\n\nexport const processedRiskAssetManifestUrl = '/processed-data/risk/manifest.json'\n`
  await writeFile(
    resolve(generatedSourceRoot, 'processedRiskManifest.ts'),
    generatedSource,
    'utf8',
  )

  console.log(JSON.stringify({
    gridCount: gridBase.rows.length,
    featureCount: gridFeatures.rows.length,
    observationCount: observations.rows.length,
    historicalReconstructionCount: historicalReconstructions.rows.length,
    reconstructionObservedCount,
    reconstructionSpatialEstimationCount,
    futureOutlookCount: futureOutlooks.rows.length,
    years: availableYears,
    quarters: availableQuarters,
    districtCount: districts.length,
  }, null, 2))
}

generate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
