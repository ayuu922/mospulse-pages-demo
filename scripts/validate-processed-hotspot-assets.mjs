import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const frontendRoot = resolve(import.meta.dirname, '..')
const hotspotRoot = resolve(frontendRoot, 'public', 'processed-data', 'hotspot')
const riskRoot = resolve(frontendRoot, 'public', 'processed-data', 'risk')

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'))
}

function indexes(table) {
  return Object.fromEntries(table.columns.map((column, index) => [column, index]))
}

function formalHotspotCount(table) {
  const columnIndexes = indexes(table)
  return table.rows.filter((row) => ['hotspot_95', 'hotspot_99'].includes(row[columnIndexes.hotspot_class])).length
}

async function validate() {
  const [manifest, geometry] = await Promise.all([
    readJson(resolve(hotspotRoot, 'manifest.json')),
    readJson(resolve(riskRoot, 'grid-base.geojson')),
  ])
  assert(manifest.schemaVersion === 'mosquitoai_processed_hotspot_v1', '热点 schemaVersion 不正确')
  assert(manifest.gridCount === 7866, '热点 gridCount 不正确')
  assert(manifest.gistarCount === 157320 && manifest.lisaCount === 157320, 'Gi* / LISA 总数不正确')
  assert(manifest.migrationCount === 20 && manifest.exposureCount === 220, 'migration / exposure 总数不正确')
  assert(JSON.stringify(manifest.availableYears) === '[2022,2023,2024,2025,2026]', '热点年份不正确')
  assert(JSON.stringify(manifest.availableQuarters) === '[1,2,3,4]', '热点季度不正确')
  const baseGridIds = new Set(geometry.features.map((feature) => feature.properties?.grid_id))
  assert(baseGridIds.size === 7866, '共享 grid-base 几何不完整')

  let gistarCount = 0
  let lisaCount = 0
  for (const year of manifest.availableYears) {
    for (const quarter of manifest.availableQuarters) {
      const key = `${year}-Q${quarter}`
      const [gistar, lisa] = await Promise.all([
        readJson(resolve(hotspotRoot, manifest.gistarFiles[key])),
        readJson(resolve(hotspotRoot, manifest.lisaFiles[key])),
      ])
      assert(gistar.rows.length === 7866 && lisa.rows.length === 7866, `${key} 分片不是 7,866 格`)
      for (const table of [gistar, lisa]) {
        const columnIndexes = indexes(table)
        const ids = new Set(table.rows.map((row) => row[columnIndexes.grid_id]))
        assert(ids.size === 7866 && [...baseGridIds].every((id) => ids.has(id)), `${key} grid_id 与 grid-base 不一致`)
      }
      gistarCount += gistar.rows.length
      lisaCount += lisa.rows.length
    }
  }
  assert(gistarCount === 157320 && lisaCount === 157320, '热点分片累计行数不正确')

  const hotspotChecks = {
    '2024-Q2': 68,
    '2025-Q2': 35,
    '2025-Q3': 18,
    '2026-Q1': 114,
    '2026-Q2': 43,
    '2026-Q3': 52,
    '2026-Q4': 25,
  }
  const [checkedGistar, migration, exposure] = await Promise.all([
    Promise.all(Object.keys(hotspotChecks).map((key) => readJson(resolve(hotspotRoot, manifest.gistarFiles[key])))),
    readJson(resolve(hotspotRoot, manifest.migrationFile)),
    readJson(resolve(hotspotRoot, manifest.exposureFile)),
  ])
  Object.entries(hotspotChecks).forEach(([key, expected], index) => {
    assert(formalHotspotCount(checkedGistar[index]) === expected, `${key} 正式热点应为 ${expected} 格`)
  })
  assert(migration.rows.length === 20, 'migration 应为 20 行')
  const migrationIndexes = indexes(migration)
  const transition = migration.rows.find((row) => row[migrationIndexes.year] === 2026 && row[migrationIndexes.quarter] === 1)
  assert(transition?.[migrationIndexes.transition_type] === 'historical_to_future', '2025Q4→2026Q1 transition_type 不正确')
  assert(transition?.[migrationIndexes.previous_risk_source] === 'historical_reconstruction', '2025Q4 风险来源不正确')
  assert(transition?.[migrationIndexes.current_risk_source] === 'future_outlook', '2026Q1 风险来源不正确')
  assert(exposure.rows.length === 220, 'exposure 应为 220 行')
  const exposureIndexes = indexes(exposure)
  const perPeriod = new Map()
  exposure.rows.forEach((row) => {
    const key = `${row[exposureIndexes.year]}-Q${row[exposureIndexes.quarter]}`
    perPeriod.set(key, (perPeriod.get(key) ?? 0) + 1)
  })
  assert(perPeriod.size === 20 && [...perPeriod.values()].every((count) => count === 11), 'exposure 每期应为 11 区')
  console.log(JSON.stringify({ gistarCount, lisaCount, migrationCount: 20, exposureCount: 220, periodCount: 20 }, null, 2))
}

validate().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
