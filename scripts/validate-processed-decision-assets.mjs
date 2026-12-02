import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..', 'public', 'processed-data', 'decision')
const expectedPriorities = { routine_attention: 89232, focused_attention: 61836, priority_inspection: 5261, high_priority_inspection: 991 }

function assert(condition, message) { if (!condition) throw new Error(message) }
async function readJson(path) { return JSON.parse(await readFile(path, 'utf8')) }
function indexes(table) { return Object.fromEntries(table.columns.map((column, index) => [column, index])) }
function sameCounts(actual, expected) { return Object.keys(expected).every((key) => actual[key] === expected[key]) }

async function validate() {
  const manifest = await readJson(resolve(root, 'manifest.json'))
  assert(manifest.schemaVersion === 'mosquitoai_processed_decision_v1', 'M5 schemaVersion错误')
  assert(manifest.rulesetVersion === 'competition_mvp_candidate_v1', 'M5 rulesetVersion错误')
  assert(manifest.periodCount === 20 && Object.keys(manifest.gridFiles).length === 20, 'M5应有20个网格分片')
  assert(sameCounts(manifest.priorityCounts, expectedPriorities), 'M5 priority总量错误')
  const accumulatedPriorities = { routine_attention: 0, focused_attention: 0, priority_inspection: 0, high_priority_inspection: 0 }
  let total = 0
  let districtTotal = 0
  const selectedChecks = new Map([
    ['2025-Q2:R061_C026', ['observed', 'high_priority_inspection']],
    ['2025-Q2:R128_C051', ['spatial_estimation', 'high_priority_inspection']],
    ['2025-Q4:R145_C075', ['spatial_estimation', 'focused_attention']],
    ['2026-Q2:R087_C036', [null, 'high_priority_inspection']],
    ['2026-Q2:R111_C045', [null, 'high_priority_inspection']],
    ['2026-Q3:R085_C062', [null, 'focused_attention']],
  ])
  for (const year of manifest.availableYears) {
    for (const quarter of manifest.availableQuarters) {
      const key = `${year}-Q${quarter}`
      const [grid, districts] = await Promise.all([
        readJson(resolve(root, manifest.gridFiles[key])),
        readJson(resolve(root, manifest.districtFiles[key])),
      ])
      const index = indexes(grid)
      assert(grid.rows.length === 7866, `${key}不是7866格`)
      assert(districts.rows.length === 11, `${key}不是11区`)
      const ids = new Set()
      grid.rows.forEach((row) => {
        const gridId = row[index.grid_id]
        assert(!ids.has(gridId), `${key} grid_id重复 ${gridId}`)
        ids.add(gridId)
        const recommendation = row[index.recommendation]
        const priority = recommendation.decision_priority.key
        accumulatedPriorities[priority] += 1
        assert(recommendation.recommendation_id === `GRID:${year}:Q${quarter}:${gridId}`, `${key}建议主键错位`)
        assert(recommendation.recommended_actions.every((action) => ['inspect', 'monitor', 'prepare', 'verify'].includes(action.action_mode)), `${key}包含越界行动`)
        if (year === 2026) {
          assert(row[index.risk_source] === 'future_outlook', `${key}风险来源错误`)
          assert(row[index.attribution_availability] === 'not_available_for_2026', `${key}不应有SHAP`)
        }
        const check = selectedChecks.get(`${key}:${gridId}`)
        if (check) {
          assert(row[index.value_source] === check[0], `${gridId} value_source错误`)
          assert(priority === check[1], `${gridId} priority错误`)
          selectedChecks.delete(`${key}:${gridId}`)
        }
      })
      total += grid.rows.length
      districtTotal += districts.rows.length
    }
  }
  assert(total === 157320 && districtTotal === 220, 'M5累计行数错误')
  assert(selectedChecks.size === 0, `典型网格未核验：${[...selectedChecks.keys()].join(',')}`)
  assert(sameCounts(accumulatedPriorities, expectedPriorities), 'M5分片priority累计错误')
  for (const quarter of manifest.availableQuarters) {
    const attribution = await readJson(resolve(root, manifest.attributionFiles[String(quarter)]))
    assert(attribution.rows.length === 7866, `Q${quarter} attribution不是7866格`)
  }
  const micro = await readJson(resolve(root, manifest.microhabitatFile))
  assert(micro.rows.length === 7866, '静态microhabitat不是7866格')
  console.log(JSON.stringify({ periodCount: 20, gridRows: total, districtRows: districtTotal, attributionRows: 31464, microhabitatRows: 7866, priorityCounts: accumulatedPriorities, typicalGridChecks: 6 }, null, 2))
}

validate().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1 })
