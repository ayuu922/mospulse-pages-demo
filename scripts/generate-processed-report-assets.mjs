import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const decisionRoot = resolve(frontendRoot, 'public', 'processed-data', 'decision')
const outputRoot = resolve(frontendRoot, 'public', 'processed-data', 'report')
const generatedRoot = resolve(frontendRoot, 'src', 'generated')
const gridColumns = [
  'year', 'quarter', 'grid_id', 'district_code', 'district', 'risk_value', 'risk_level', 'risk_source', 'value_source',
  'hotspot_class', 'is_formal_hotspot', 'lisa_cluster', 'persistence_status', 'population_count', 'poi_school_count',
  'poi_hospital_count', 'poi_market_count', 'poi_total_count', 'decision_priority', 'actions', 'limitations', 'provenance',
  'microhabitat', 'attribution',
]

async function json(path) { return JSON.parse(await readFile(path, 'utf8')) }
function decode(table) {
  return table.rows.map((row) => Object.fromEntries(table.columns.map((column, index) => [column, row[index]])))
}
function compact(records, columns) { return { columns, rows: records.map((record) => columns.map((column) => record[column] ?? null)) } }
async function output(path, value) { await mkdir(dirname(path), { recursive: true }); await writeFile(path, `${JSON.stringify(value)}\n`, 'utf8') }

async function generate() {
  const manifest = await json(resolve(decisionRoot, 'manifest.json'))
  if (manifest.schemaVersion !== 'mosquitoai_processed_decision_v1') throw new Error('M8.2 仅接受正式 M5 决策资产')
  await rm(outputRoot, { recursive: true, force: true })
  const microhabitat = new Map(decode(await json(resolve(decisionRoot, manifest.microhabitatFile))).map((row) => [row.grid_id, row.profile]))
  const attribution = new Map()
  for (const quarter of manifest.availableQuarters) {
    attribution.set(Number(quarter), new Map(decode(await json(resolve(decisionRoot, manifest.attributionFiles[String(quarter)]))).map((row) => [row.grid_id, row.top_contributions])))
  }
  const regionFiles = {}
  const gridFiles = {}
  const gridIndex = {}
  let total = 0
  for (const year of manifest.availableYears) {
    for (const quarter of manifest.availableQuarters) {
      const period = `${year}-Q${quarter}`
      const regionFile = `region/${year}-q${quarter}.json`
      const regionTable = await json(resolve(decisionRoot, manifest.districtFiles[period]))
      await output(resolve(outputRoot, regionFile), regionTable)
      regionFiles[period] = regionFile

      const records = decode(await json(resolve(decisionRoot, manifest.gridFiles[period])))
      const grouped = new Map()
      for (const row of records) {
        const recommendation = row.recommendation
        const record = {
          ...Object.fromEntries(gridColumns.slice(0, 19).map((column) => [column, row[column]])),
          decision_priority: recommendation.decision_priority,
          actions: recommendation.recommended_actions.map((action) => ({ action_id: action.action_id, title: action.title, description: action.description })),
          limitations: recommendation.limitations,
          provenance: recommendation.provenance,
          microhabitat: microhabitat.get(row.grid_id) ?? null,
          attribution: year <= 2025
            ? (attribution.get(Number(quarter)).get(row.grid_id) ?? []).map((item) => ({ label: item.feature_name, strength: item.contribution_strength, direction: item.direction }))
            : null,
        }
        const rows = grouped.get(row.district_code) ?? []
        rows.push(record)
        grouped.set(row.district_code, rows)
        if (year === manifest.availableYears[0] && quarter === manifest.availableQuarters[0]) gridIndex[row.grid_id] = { district_code: row.district_code, district: row.district }
      }
      const periodFiles = {}
      for (const [districtCode, districtRows] of grouped) {
        const file = `grid/${year}-q${quarter}/${districtCode}.json`
        await output(resolve(outputRoot, file), compact(districtRows, gridColumns))
        periodFiles[districtCode] = file
        total += districtRows.length
      }
      if (Object.keys(periodFiles).length !== 11 || records.length !== 7866) throw new Error(`${period} 报告分片数量不正确`)
      gridFiles[period] = periodFiles
    }
  }
  await output(resolve(outputRoot, 'grid-index.json'), gridIndex)
  const reportManifest = {
    schemaVersion: 'mosquitoai_processed_report_v1', periodCount: 20, gridCount: 7866, districtCount: 11,
    availableYears: manifest.availableYears, availableQuarters: manifest.availableQuarters,
    regionFiles, gridFiles, gridIndexFile: 'grid-index.json', generatedFrom: 'public/processed-data/decision',
  }
  await output(resolve(outputRoot, 'manifest.json'), reportManifest)
  await mkdir(generatedRoot, { recursive: true })
  await writeFile(resolve(generatedRoot, 'processedReportManifest.ts'), "/** 由正式 processed 决策资产生成；页面不硬编码路径。 */\nexport const processedReportAssetManifestUrl = '/processed-data/report/manifest.json'\n", 'utf8')
  console.log(JSON.stringify({ periodCount: 20, gridRows: total, districtShards: 220, gridIndex: Object.keys(gridIndex).length }, null, 2))
}

generate().catch((error) => { console.error(error instanceof Error ? error.stack : error); process.exitCode = 1 })
