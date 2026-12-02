import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const frontendRoot = resolve(import.meta.dirname, '..')
const assetRoot = resolve(frontendRoot, 'public', 'processed-data', 'risk')
const manifestPath = resolve(assetRoot, 'manifest.json')

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function classifyRiskScore(value) {
  if (value <= 1) return 1
  if (value <= 2) return 2
  if (value <= 3) return 3
  return 4
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'))
}

async function validate() {
  await access(manifestPath)
  const manifest = await readJson(manifestPath)

  assert(manifest.schemaVersion === 'mosquitoai_processed_risk_v4', 'schemaVersion 不正确')
  assert(manifest.gridCount === 7866, `gridCount 应为 7866，实际为 ${manifest.gridCount}`)
  assert(manifest.observationCount === 11323, '监测网格季度总数不正确')
  assert(JSON.stringify(manifest.availableYears) === '[2022,2023,2024,2025]', '年份范围不正确')
  assert(JSON.stringify(manifest.availableQuarters) === '[1,2,3,4]', '季度范围不正确')
  assert(manifest.regions.length === 12, '应包含广州市和 11 个区县')
  assert(manifest.classificationVersion === 'gzcdc_rmax_v1', '风险分类版本不正确')
  assert(manifest.reconstructionVersion === 'monitoring_constrained_reconstruction_v1', '历史重建版本不正确')
  assert(manifest.historicalReconstructionCount === 125856, '历史重建总数不正确')
  assert(manifest.reconstructionObservedCount === 11323, '历史重建 observed 数量不正确')
  assert(manifest.reconstructionSpatialEstimationCount === 114533, '历史重建 spatial_estimation 数量不正确')
  assert(manifest.outlookModelVersion === 'future_historical_median_v1', '2026 风险展望版本不正确')
  assert(manifest.futureOutlookCount === 31464, '2026 风险展望总数不正确')
  assert(JSON.stringify(manifest.futureOutlookYears) === '[2026]', '2026 风险展望年份不正确')

  const geometry = await readJson(resolve(assetRoot, manifest.geometryFile))
  assert(geometry.type === 'FeatureCollection', '网格几何必须为 FeatureCollection')
  assert(geometry.features.length === 7866, 'GeoJSON 网格数量不正确')
  const baseGridIds = new Set(geometry.features.map((feature) => feature.properties?.grid_id))
  assert(baseGridIds.size === 7866 && !baseGridIds.has(undefined), 'GeoJSON grid_id 不完整或重复')

  let featureCount = 0
  for (const quarter of manifest.availableQuarters) {
    const table = await readJson(resolve(assetRoot, manifest.featureFiles[String(quarter)]))
    assert(table.columns.includes('grid_id'), `Q${quarter} 特征缺少 grid_id`)
    assert(table.columns.includes('population_count'), `Q${quarter} 特征缺少人口字段`)
    assert(table.rows.length === 7866, `Q${quarter} 应包含 7866 个网格`)
    featureCount += table.rows.length
  }
  assert(featureCount === 31464, '季度特征总行数不正确')

  let observationCount = 0
  for (const year of manifest.availableYears) {
    for (const quarter of manifest.availableQuarters) {
      const key = `${year}-Q${quarter}`
      const table = await readJson(resolve(assetRoot, manifest.observationFiles[key]))
      assert(table.columns.includes('risk_score_max'), `${key} 监测结果缺少 Rmax`)
      observationCount += table.rows.length
    }
  }
  assert(observationCount === manifest.observationCount, '监测结果分片行数与清单不一致')

  let historicalReconstructionCount = 0
  let reconstructionObservedCount = 0
  let reconstructionSpatialEstimationCount = 0
  let reconstruction2025Q2Max = 0
  let reconstruction2025Q2Level4Count = 0
  const riskLevelLabels = { 1: 'Ⅰ', 2: 'Ⅱ', 3: 'Ⅲ', 4: 'Ⅳ' }
  for (const year of manifest.availableYears) {
    for (const quarter of manifest.availableQuarters) {
      const key = `${year}-Q${quarter}`
      const table = await readJson(resolve(assetRoot, manifest.historicalReconstructionFiles[key]))
      const indexes = Object.fromEntries(table.columns.map((column, index) => [column, index]))
      assert(indexes.risk_score_reconstructed !== undefined, `${key} 历史重建缺少 risk_score_reconstructed`)
      assert(indexes.value_source !== undefined, `${key} 历史重建缺少 value_source`)
      assert(indexes.risk_level_code !== undefined, `${key} 历史重建缺少 risk_level_code`)
      assert(table.rows.length === 7866, `${key} 历史重建应包含 7866 个网格`)

      const periodGridIds = new Set()
      table.rows.forEach((row) => {
        const gridId = row[indexes.grid_id]
        const riskScore = row[indexes.risk_score_reconstructed]
        const expectedLevel = classifyRiskScore(riskScore)
        const valueSource = row[indexes.value_source]
        assert(baseGridIds.has(gridId), `${key} 包含未知 grid_id：${gridId}`)
        assert(!periodGridIds.has(gridId), `${key} grid_id 重复：${gridId}`)
        assert(Number.isFinite(riskScore) && riskScore >= 0, `${key} ${gridId} 风险值不是非负有限数`)
        assert(row[indexes.risk_level_code] === expectedLevel, `${key} ${gridId} 风险等级边界不正确`)
        assert(row[indexes.risk_level] === riskLevelLabels[expectedLevel], `${key} ${gridId} 风险等级标签不正确`)
        assert(row[indexes.classification_version] === 'gzcdc_rmax_v1', `${key} 分类版本不正确`)
        assert(row[indexes.risk_source] === 'historical_reconstruction', `${key} risk_source 不正确`)
        assert(['observed', 'spatial_estimation'].includes(valueSource), `${key} value_source 不正确`)
        assert(row[indexes.reconstruction_version] === 'monitoring_constrained_reconstruction_v1', `${key} 重建版本不正确`)
        if (valueSource === 'observed') reconstructionObservedCount += 1
        if (valueSource === 'spatial_estimation') reconstructionSpatialEstimationCount += 1
        if (year === 2025 && quarter === 2) {
          reconstruction2025Q2Max = Math.max(reconstruction2025Q2Max, riskScore)
          if (expectedLevel === 4) reconstruction2025Q2Level4Count += 1
        }
        periodGridIds.add(gridId)
      })
      assert(periodGridIds.size === baseGridIds.size, `${key} grid_id 集合与 grid-base 不一致`)
      historicalReconstructionCount += table.rows.length
    }
  }
  assert(
    historicalReconstructionCount === manifest.historicalReconstructionCount,
    '历史重建分片行数与清单不一致',
  )
  assert(reconstructionObservedCount === 11323, '历史重建 observed 累计数量不正确')
  assert(reconstructionSpatialEstimationCount === 114533, '历史重建 spatial_estimation 累计数量不正确')
  assert(Math.abs(reconstruction2025Q2Max - 17.76) < 1e-9, '2025Q2 历史重建最大值不正确')
  assert(reconstruction2025Q2Level4Count === 46, '2025Q2 历史重建Ⅳ级数量不正确')

  let futureOutlookCount = 0
  const outlookLevelCounts = {}
  for (const quarter of manifest.availableQuarters) {
    const key = `2026-Q${quarter}`
    const table = await readJson(resolve(assetRoot, manifest.futureOutlookFiles[key]))
    const indexes = Object.fromEntries(table.columns.map((column, index) => [column, index]))
    assert(indexes.risk_score_outlook !== undefined, `${key} 风险展望缺少 risk_score_outlook`)
    assert(table.rows.length === 7866, `${key} 风险展望应包含 7866 个网格`)
    outlookLevelCounts[quarter] = [0, 0, 0, 0]

    const periodGridIds = new Set()
    table.rows.forEach((row) => {
      const gridId = row[indexes.grid_id]
      const riskScore = row[indexes.risk_score_outlook]
      const expectedLevel = classifyRiskScore(riskScore)
      assert(row[indexes.year] === 2026, `${key} 年份不正确`)
      assert(baseGridIds.has(gridId), `${key} 包含未知 grid_id：${gridId}`)
      assert(!periodGridIds.has(gridId), `${key} grid_id 重复：${gridId}`)
      assert(Number.isFinite(riskScore) && riskScore >= 0, `${key} ${gridId} 风险值不是非负有限数`)
      assert(row[indexes.risk_level_code] === expectedLevel, `${key} ${gridId} 风险等级边界不正确`)
      assert(row[indexes.risk_level] === riskLevelLabels[expectedLevel], `${key} ${gridId} 风险等级标签不正确`)
      assert(row[indexes.classification_version] === 'gzcdc_rmax_v1', `${key} 分类版本不正确`)
      assert(row[indexes.risk_source] === 'future_outlook', `${key} risk_source 不正确`)
      assert(row[indexes.model_version] === 'future_historical_median_v1', `${key} 模型版本不正确`)
      outlookLevelCounts[quarter][expectedLevel - 1] += 1
      periodGridIds.add(gridId)
    })
    assert(periodGridIds.size === baseGridIds.size, `${key} grid_id 集合与 grid-base 不一致`)
    futureOutlookCount += table.rows.length
  }
  assert(futureOutlookCount === manifest.futureOutlookCount, '2026 风险展望分片行数与清单不一致')
  assert(JSON.stringify(outlookLevelCounts[2]) === '[1830,5927,104,5]', '2026Q2 风险等级数量不正确')
  assert(JSON.stringify(outlookLevelCounts[3]) === '[1254,6466,143,3]', '2026Q3 风险等级数量不正确')

  console.log(JSON.stringify({
    gridCount: manifest.gridCount,
    featureCount,
    observationCount,
    historicalReconstructionCount,
    reconstructionObservedCount,
    reconstructionSpatialEstimationCount,
    futureOutlookCount,
    regionCount: manifest.regions.length,
    years: manifest.availableYears,
    quarters: manifest.availableQuarters,
  }, null, 2))
}

validate().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
