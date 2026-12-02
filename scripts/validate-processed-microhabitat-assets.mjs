import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const frontendRoot = resolve(import.meta.dirname, '..')
const root = resolve(frontendRoot, 'public', 'processed-data', 'microhabitat')
const riskRoot = resolve(frontendRoot, 'public', 'processed-data', 'risk')
const microhabitatKeys = [
  'ground_impervious', 'ground_permeable', 'infrastructure_light', 'shelters',
  'structure_general', 'structure_high_risk', 'vegetation_high', 'vegetation_low',
  'waste_containers', 'water_accumulated', 'water_artificial', 'water_natural',
]

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'))
}

function indexes(table) {
  return Object.fromEntries(table.columns.map((column, index) => [column, index]))
}

async function validate() {
  const [manifest, geometry, profile, districtSummary, metadata] = await Promise.all([
    readJson(resolve(root, 'manifest.json')),
    readJson(resolve(riskRoot, 'grid-base.geojson')),
    readJson(resolve(root, 'microhabitat-profile.json')),
    readJson(resolve(root, 'district-summary.json')),
    readJson(resolve(root, 'model-metadata.json')),
  ])
  const annualDominantDriver = await readJson(
    resolve(root, manifest.annualDominantDriverFile),
  )
  assert(manifest.schemaVersion === 'mosquitoai_processed_microhabitat_v1', 'M4 schemaVersion 不正确')
  assert(manifest.gridCount === 7866 && profile.rows.length === 7866, 'M4 profile 不是 7,866 格')
  assert(manifest.gridAttributionCount === 534888, 'M4 局部归因总数不正确')
  assert(manifest.districtSummaryCount === 132 && districtSummary.rows.length === 132, 'M4 区汇总应为 132 行')
  assert(manifest.hotspotComparisonCount === 192, 'M4 hotspot comparison 应为 192 行')
  assert(JSON.stringify(manifest.availableQuarters) === '[1,2,3,4]', 'M4 SHAP 必须只有 Q1—Q4')
  assert(JSON.stringify(manifest.hotspotYears) === '[2022,2023,2024,2025]', 'M4 热点比较年份不正确')
  assert(metadata.rows.length === 4, 'M4 metadata 应为四个季度模型')
  assert(manifest.annualDominantDriverCount === 2243, '全年主导驱动因素应为 2,243 行')
  assert(annualDominantDriver.rows.length === manifest.annualDominantDriverCount, '全年主导驱动因素数量不一致')
  const geometryIds = new Set(geometry.features.map((feature) => feature.properties?.grid_id))
  const profileIndexes = indexes(profile)
  const profileIds = new Set(profile.rows.map((row) => row[profileIndexes.grid_id]))
  assert(geometryIds.size === 7866 && profileIds.size === 7866, 'M4 网格或共享 geometry 不完整')
  assert([...geometryIds].every((gridId) => profileIds.has(gridId)), 'M4 profile 与共享 geometry 错位')
  const annualIndexes = indexes(annualDominantDriver)
  const annualDriverKeys = new Set([
    'temperature_precipitation', 'population_density', 'infrastructure_light',
    'structure_general', 'vegetation_cover', 'permeable_ground',
  ])
  const annualIds = new Set(annualDominantDriver.rows.map((row) => row[annualIndexes.grid_id]))
  assert(annualIds.size === annualDominantDriver.rows.length, '全年主导驱动因素 grid_id 重复')
  assert([...annualIds].every((gridId) => geometryIds.has(gridId)), '全年主导驱动因素与正式 geometry 错位')
  assert(annualDominantDriver.rows.every((row) => annualDriverKeys.has(row[annualIndexes.driver])), '全年主导驱动因素包含未知类别')
  assert(annualDominantDriver.rows.every((row) => Number.isFinite(row[annualIndexes.shap_value]) && Number.isFinite(row[annualIndexes.strength])), '全年主导驱动因素 SHAP 数值异常')
  microhabitatKeys.forEach((key) => assert(key in profileIndexes, `profile 缺少 ${key}`))
  profile.rows.forEach((row) => microhabitatKeys.forEach((key) => {
    const value = row[profileIndexes[key]]
    assert(Number.isFinite(value) && value >= 0, `${row[profileIndexes.grid_id]} ${key} 数值异常`)
  }))

  let globalCount = 0
  let localCount = 0
  for (const quarter of manifest.availableQuarters) {
    const [global, local] = await Promise.all([
      readJson(resolve(root, manifest.globalAttributionFiles[String(quarter)])),
      readJson(resolve(root, manifest.gridAttributionFiles[String(quarter)])),
    ])
    const globalIndexes = indexes(global)
    const localIndexes = indexes(local)
    assert(global.rows.length > 0 && global.rows.every((row) => row[globalIndexes.quarter] === quarter), `Q${quarter} global 分片错误`)
    assert(global.rows.every((row, index) => row[globalIndexes.rank] === index + 1), `Q${quarter} global 未按 rank 排序`)
    assert(local.rows.length === 133722, `Q${quarter} local 应为 133,722 行`)
    const localIds = new Set(local.rows.map((row) => row[localIndexes.grid_id]))
    assert(localIds.size === 7866 && [...profileIds].every((id) => localIds.has(id)), `Q${quarter} local grid_id 不完整`)
    assert(local.rows.every((row) => Number.isFinite(row[localIndexes.shap_value])), `Q${quarter} SHAP 包含非有限值`)
    assert(local.rows.every((row) => typeof row[localIndexes.is_out_of_training_domain] === 'boolean'), `Q${quarter} OOD 不是布尔值`)
    globalCount += global.rows.length
    localCount += local.rows.length
  }
  assert(globalCount === manifest.globalAttributionCount, 'global 分片累计数量不正确')
  assert(localCount === 534888, 'local 分片累计数量不正确')

  let hotspotCount = 0
  for (const year of manifest.hotspotYears) {
    for (const quarter of manifest.availableQuarters) {
      const table = await readJson(resolve(root, manifest.hotspotComparisonFiles[`${year}-Q${quarter}`]))
      const columnIndexes = indexes(table)
      assert(table.rows.length === 12, `${year} Q${quarter} hotspot comparison 不是 12 类`)
      assert(table.rows.every((row) => row[columnIndexes.year] === year && row[columnIndexes.quarter] === quarter), `${year} Q${quarter} hotspot comparison 时间错位`)
      assert(table.rows.every((row) => row[columnIndexes.risk_source] === 'historical_reconstruction'), `${year} Q${quarter} risk_source 不正确`)
      hotspotCount += table.rows.length
    }
  }
  assert(hotspotCount === 192, 'hotspot comparison 分片累计数量不正确')
  console.log(JSON.stringify({
    gridCount: profile.rows.length,
    globalAttributionCount: globalCount,
    gridAttributionCount: localCount,
    districtSummaryCount: districtSummary.rows.length,
    hotspotComparisonCount: hotspotCount,
    has2026: false,
  }, null, 2))
}

validate().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
