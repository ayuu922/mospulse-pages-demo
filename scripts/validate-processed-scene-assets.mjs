import { readFile, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const sceneRoot = resolve(frontendRoot, 'public', 'processed-data', 'scene')

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'))
}

function decode(payload, label) {
  if (!Array.isArray(payload.columns) || !Array.isArray(payload.rows)) {
    throw new Error(`${label}不是合法紧凑表`)
  }
  return payload.rows.map((row, index) => {
    if (!Array.isArray(row) || row.length !== payload.columns.length) {
      throw new Error(`${label}第${index + 1}行列数不一致`)
    }
    return Object.fromEntries(payload.columns.map((column, columnIndex) => [column, row[columnIndex]]))
  })
}

function finiteNonNegative(value) {
  return Number.isFinite(value) && value >= 0
}

async function validate() {
  const manifestPath = resolve(sceneRoot, 'manifest.json')
  const manifest = await readJson(manifestPath)
  if (manifest.schemaVersion !== 'mosquitoai_processed_scene_v1') throw new Error('Scene manifest版本错误')
  if (manifest.gridCount !== 7_866 || manifest.periodCount !== 20 || manifest.districtCount !== 11) {
    throw new Error('Scene manifest数量契约错误')
  }
  if (manifest.geometryFile !== '/processed-data/risk/grid-base.geojson') {
    throw new Error('Scene必须复用唯一risk grid geometry')
  }

  const geometryPath = resolve(frontendRoot, 'public', manifest.geometryFile.replace(/^\//, ''))
  const formalDistrictCodes = new Set(
    (Array.isArray(manifest.regions) ? manifest.regions : [])
      .map((region) => String(region?.districtCode ?? '').trim())
      .filter(Boolean),
  )
  if (formalDistrictCodes.size !== 11) throw new Error('Scene manifest姝ｅ紡鍖哄幙浠ｇ爜濂戠害閿欒')
  const geometry = await readJson(geometryPath)
  const gridIds = new Set(geometry.features.map((feature) => feature.properties?.grid_id))
  if (geometry.features.length !== 7_866 || gridIds.size !== 7_866) throw new Error('Scene geometry数量或grid_id错误')

  let totalRows = 0
  let maximumPeriodBytes = 0
  for (const [periodKey, filename] of Object.entries(manifest.periodFiles)) {
    const path = resolve(sceneRoot, filename)
    const rows = decode(await readJson(path), periodKey)
    const ids = new Set(rows.map((record) => record.grid_id))
    if (rows.length !== 7_866 || ids.size !== 7_866 || [...ids].some((id) => !gridIds.has(id))) {
      throw new Error(`${periodKey}数量、唯一性或geometry关联错误`)
    }
    const year = Number(periodKey.slice(0, 4))
    const expectedSource = year === 2026 ? 'future_outlook' : 'historical_reconstruction'
    for (const record of rows) {
      if (!finiteNonNegative(record.risk_value) || ![1, 2, 3, 4].includes(record.risk_level_code)) {
        throw new Error(`${periodKey}/${record.grid_id}风险值错误`)
      }
      if (record.risk_source !== expectedSource) throw new Error(`${periodKey}/${record.grid_id}风险来源错误`)
      const expectedFormal = record.hotspot_class === 'hotspot_99' || record.hotspot_class === 'hotspot_95'
      if (record.is_formal_hotspot !== expectedFormal) throw new Error(`${periodKey}/${record.grid_id}正式热点错误`)
      if (year === 2026 && ('shap' in record || 'environment_attribution' in record || 'drivers' in record)) {
        throw new Error(`${periodKey}/${record.grid_id}不应包含2026环境归因`)
      }
    }
    totalRows += rows.length
    maximumPeriodBytes = Math.max(maximumPeriodBytes, (await stat(path)).size)
  }
  if (totalRows !== 157_320) throw new Error(`Scene period总行数错误：${totalRows}`)

  const pois = decode(await readJson(resolve(sceneRoot, manifest.poiFile)), 'Scene POI')
  if (pois.length !== 11_820) throw new Error(`Scene POI数量错误：${pois.length}`)
  for (const poi of pois) {
    if (!['school', 'hospital', 'market'].includes(poi.poi_type)
      || !Number.isFinite(poi.wgs84_lon) || !Number.isFinite(poi.wgs84_lat)
      || !gridIds.has(poi.grid_id)
      || !formalDistrictCodes.has(String(poi.district_code ?? '').trim())) {
      throw new Error(`${poi.poi_id} POI字段或grid关联错误`)
    }
  }

  const poiTypeCounts = { school: 0, hospital: 0, market: 0 }
  for (const poi of pois) poiTypeCounts[poi.poi_type] += 1
  const expectedPoiTypeCounts = { school: 7_983, hospital: 1_807, market: 2_030 }
  if (JSON.stringify(poiTypeCounts) !== JSON.stringify(expectedPoiTypeCounts)
    || JSON.stringify(manifest.poiTypeCounts) !== JSON.stringify(expectedPoiTypeCounts)) {
    throw new Error('Scene POI姝ｅ紡绫诲埆缁熻閿欒')
  }

  const boundaries = await readJson(resolve(sceneRoot, manifest.districtBoundaryFile))
  if (boundaries.features.length !== 11
    || new Set(boundaries.features.map((feature) => feature.properties?.districtId)).size !== 11) {
    throw new Error('Scene区县边界数量或ID错误')
  }

  const sizes = {
    geometryBytes: (await stat(geometryPath)).size,
    maximumPeriodBytes,
    poiBytes: (await stat(resolve(sceneRoot, manifest.poiFile))).size,
    districtBoundaryBytes: (await stat(resolve(sceneRoot, manifest.districtBoundaryFile))).size,
  }
  console.log(JSON.stringify({ periodCount: 20, totalRows, poiCount: pois.length, districtCount: 11, sizes }, null, 2))
}

validate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
