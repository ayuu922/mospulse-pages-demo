import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const projectRoot = resolve(frontendRoot, '..')
const hotspotSourceRoot = resolve(projectRoot, 'data', 'processed', 'hotspot')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'hotspot')
const gistarOutputRoot = resolve(outputRoot, 'gistar')
const lisaOutputRoot = resolve(outputRoot, 'lisa')
const generatedSourceRoot = resolve(frontendRoot, 'src', 'generated')

const sourcePaths = {
  gridBase: resolve(projectRoot, 'data', 'processed', 'grid_base.csv'),
  gistar: resolve(hotspotSourceRoot, 'hotspot_gistar_grid_quarter.csv'),
  lisa: resolve(hotspotSourceRoot, 'hotspot_lisa_grid_quarter.csv'),
  migration: resolve(hotspotSourceRoot, 'hotspot_migration_quarter.csv'),
  exposure: resolve(hotspotSourceRoot, 'hotspot_exposure_quarter.csv'),
}

const stringFields = new Set([
  'grid_id', 'risk_source', 'hotspot_class', 'gistar_method', 'weights_method',
  'lisa_cluster', 'lisa_method', 'district', 'district_code', 'hotspot_definition',
  'previous_risk_source', 'current_risk_source', 'transition_type', 'centroid_semantics',
])
const validGiClasses = new Set([
  'hotspot_99', 'hotspot_95', 'hotspot_90', 'not_significant',
  'coldspot_90', 'coldspot_95', 'coldspot_99',
])
const validLisaClusters = new Set(['HH', 'LL', 'HL', 'LH', 'NS'])
const years = [2022, 2023, 2024, 2025, 2026]
const quarters = [1, 2, 3, 4]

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
  if (quoted) throw new Error('热点 CSV 存在未闭合的引号字段')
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

function toCompactTable(records, columns) {
  return {
    columns,
    rows: records.map((record) => columns.map((column) => {
      const rawValue = record[column] ?? ''
      if (rawValue === '') return null
      if (stringFields.has(column)) return rawValue
      const numberValue = Number(rawValue)
      return Number.isFinite(numberValue) ? numberValue : rawValue
    })),
  }
}

function expectedRiskSource(year) {
  return year === 2026 ? 'future_outlook' : 'historical_reconstruction'
}

function expectedGiClass(zScore, pValue) {
  if (pValue >= 0.1) return 'not_significant'
  const suffix = pValue < 0.01 ? '99' : pValue < 0.05 ? '95' : '90'
  return zScore > 0 ? `hotspot_${suffix}` : `coldspot_${suffix}`
}

function validatePeriodRecords(records, kind, baseGridIds) {
  const primaryKeys = new Set()
  records.forEach((row) => {
    const year = Number(row.year)
    const quarter = Number(row.quarter)
    const key = `${year}-Q${quarter}-${row.grid_id}`
    if (primaryKeys.has(key)) throw new Error(`${kind} 主键重复：${key}`)
    primaryKeys.add(key)
    if (!years.includes(year) || !quarters.includes(quarter)) throw new Error(`${kind} 时间范围不正确：${key}`)
    if (!baseGridIds.has(row.grid_id)) throw new Error(`${kind} 包含未知 grid_id：${row.grid_id}`)
    if (row.risk_source !== expectedRiskSource(year)) throw new Error(`${kind} risk_source 不正确：${key}`)
    const riskValue = Number(row.risk_value)
    if (!Number.isFinite(riskValue) || riskValue < 0) throw new Error(`${kind} 风险值异常：${key}`)
    if (kind === 'Gi*') {
      const zScore = Number(row.gi_zscore)
      const pValue = Number(row.gi_pvalue)
      if (!Number.isFinite(zScore) || !Number.isFinite(pValue) || pValue < 0 || pValue > 1) {
        throw new Error(`Gi* 统计值异常：${key}`)
      }
      if (!validGiClasses.has(row.hotspot_class) || row.hotspot_class !== expectedGiClass(zScore, pValue)) {
        throw new Error(`Gi* 分类与 z-score/p-value 不一致：${key}`)
      }
    } else {
      const pValue = Number(row.lisa_pvalue)
      if (!Number.isFinite(Number(row.local_moran_i)) || !Number.isFinite(Number(row.lisa_zscore))) {
        throw new Error(`LISA 统计值异常：${key}`)
      }
      if (!Number.isFinite(pValue) || pValue < 0 || pValue > 1 || !validLisaClusters.has(row.lisa_cluster)) {
        throw new Error(`LISA 分类或 p-value 异常：${key}`)
      }
      if ((pValue < 0.05) === (row.lisa_cluster === 'NS')) {
        throw new Error(`LISA 显著性与类别不一致：${key}`)
      }
    }
  })
  return primaryKeys
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value)}\n`, 'utf8')
}

function relativeSource(path) {
  return relative(projectRoot, path).replaceAll('\\', '/')
}

async function generate() {
  // 热点分片与上游风险语义必须成套更新，先清理旧资产可避免浏览器继续命中历史缓存。
  await rm(outputRoot, { recursive: true, force: true })
  await Promise.all([
    mkdir(gistarOutputRoot, { recursive: true }),
    mkdir(lisaOutputRoot, { recursive: true }),
    mkdir(generatedSourceRoot, { recursive: true }),
  ])
  const [gridBase, gistar, lisa, migration, exposure] = await Promise.all([
    readCsv(sourcePaths.gridBase), readCsv(sourcePaths.gistar), readCsv(sourcePaths.lisa),
    readCsv(sourcePaths.migration), readCsv(sourcePaths.exposure),
  ])
  if (gridBase.rows.length !== 7866) throw new Error('grid_base 有效网格数量不是 7,866')
  if (gistar.rows.length !== 157320 || lisa.rows.length !== 157320) {
    throw new Error('Gi* 或 LISA 总行数不是 157,320')
  }
  if (migration.rows.length !== 20) throw new Error('migration 行数不是 20')
  if (exposure.rows.length !== 220) throw new Error('exposure 行数不是 220')
  const baseGridIds = new Set(gridBase.rows.map((row) => row.grid_id))
  validatePeriodRecords(gistar.rows, 'Gi*', baseGridIds)
  validatePeriodRecords(lisa.rows, 'LISA', baseGridIds)

  const gistarFiles = {}
  const lisaFiles = {}
  for (const year of years) {
    for (const quarter of quarters) {
      const key = `${year}-Q${quarter}`
      const gistarRecords = gistar.rows.filter((row) => Number(row.year) === year && Number(row.quarter) === quarter)
      const lisaRecords = lisa.rows.filter((row) => Number(row.year) === year && Number(row.quarter) === quarter)
      if (gistarRecords.length !== 7866 || lisaRecords.length !== 7866) {
        throw new Error(`${key} Gi* 或 LISA 网格数不是 7,866`)
      }
      const giIds = new Set(gistarRecords.map((row) => row.grid_id))
      const lisaIds = new Set(lisaRecords.map((row) => row.grid_id))
      if (giIds.size !== 7866 || lisaIds.size !== 7866 || [...baseGridIds].some((id) => !giIds.has(id) || !lisaIds.has(id))) {
        throw new Error(`${key} Gi* / LISA grid_id 集合与 grid_base 不一致`)
      }
      const filename = `${year}-q${quarter}.json`
      await Promise.all([
        writeJson(resolve(gistarOutputRoot, filename), toCompactTable(gistarRecords, gistar.columns)),
        writeJson(resolve(lisaOutputRoot, filename), toCompactTable(lisaRecords, lisa.columns)),
      ])
      gistarFiles[key] = `gistar/${filename}`
      lisaFiles[key] = `lisa/${filename}`
    }
  }

  const migrationKeys = new Set()
  migration.rows.forEach((row) => {
    const key = `${row.year}-Q${row.quarter}`
    if (migrationKeys.has(key)) throw new Error(`migration 时间片重复：${key}`)
    migrationKeys.add(key)
    if (row.risk_source !== expectedRiskSource(Number(row.year))) throw new Error(`${key} migration risk_source 不正确`)
  })
  const boundary = migration.rows.find((row) => row.year === '2026' && row.quarter === '1')
  if (!boundary || boundary.previous_risk_source !== 'historical_reconstruction' || boundary.current_risk_source !== 'future_outlook' || boundary.transition_type !== 'historical_to_future') {
    throw new Error('2025Q4 → 2026Q1 风险来源边界不正确')
  }

  const exposureKeys = new Set()
  const districtCounts = new Map()
  exposure.rows.forEach((row) => {
    const key = `${row.year}-Q${row.quarter}-${row.district_code}`
    if (exposureKeys.has(key)) throw new Error(`exposure 主键重复：${key}`)
    exposureKeys.add(key)
    const periodKey = `${row.year}-Q${row.quarter}`
    districtCounts.set(periodKey, (districtCounts.get(periodKey) ?? 0) + 1)
    if (row.risk_source !== expectedRiskSource(Number(row.year))) throw new Error(`${key} exposure risk_source 不正确`)
  })
  if ([...districtCounts.values()].some((count) => count !== 11)) throw new Error('exposure 每期必须保留 11 个区')

  await Promise.all([
    writeJson(resolve(outputRoot, 'migration.json'), toCompactTable(migration.rows, migration.columns)),
    writeJson(resolve(outputRoot, 'exposure.json'), toCompactTable(exposure.rows, exposure.columns)),
  ])
  const manifest = {
    schemaVersion: 'mosquitoai_processed_hotspot_v1',
    gridCount: baseGridIds.size,
    gistarCount: gistar.rows.length,
    lisaCount: lisa.rows.length,
    migrationCount: migration.rows.length,
    exposureCount: exposure.rows.length,
    availableYears: years,
    availableQuarters: quarters,
    gistarFiles,
    lisaFiles,
    migrationFile: 'migration.json',
    exposureFile: 'exposure.json',
    generatedFrom: Object.fromEntries(Object.entries(sourcePaths).map(([key, path]) => [key, relativeSource(path)])),
  }
  await writeJson(resolve(outputRoot, 'manifest.json'), manifest)
  await writeFile(
    resolve(generatedSourceRoot, 'processedHotspotManifest.ts'),
    "/** 由正式热点 processed CSV 生成；页面不硬编码分片路径。 */\nexport const processedHotspotAssetManifestUrl = '/processed-data/hotspot/manifest.json'\n",
    'utf8',
  )
  console.log(JSON.stringify({
    gridCount: baseGridIds.size, gistarCount: gistar.rows.length, lisaCount: lisa.rows.length,
    migrationCount: migration.rows.length, exposureCount: exposure.rows.length, periodCount: 20,
  }, null, 2))
}

generate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
