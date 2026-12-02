import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(scriptDirectory, '..')
const assetRoot = resolve(frontendRoot, 'public', 'processed-data', 'data-center')

async function readJson(filename) {
  return JSON.parse(await readFile(resolve(assetRoot, filename), 'utf8'))
}

function fail(message) {
  throw new Error(`processed data catalog validation failed: ${message}`)
}

async function validate() {
  const [manifest, catalog, dictionary, quality] = await Promise.all([
    readJson('manifest.json'), readJson('catalog.json'), readJson('dictionary.json'), readJson('quality.json'),
  ])
  if (manifest.schemaVersion !== 'mosquitoai_processed_data_catalog_v1') fail('manifest schemaVersion')
  if (manifest.catalogFile !== 'catalog.json' || manifest.dictionaryFile !== 'dictionary.json' || manifest.qualityFile !== 'quality.json') fail('manifest asset references')
  if (catalog.schemaVersion !== manifest.schemaVersion || !Array.isArray(catalog.resources)) fail('catalog shape')
  if (!Array.isArray(dictionary) || !Array.isArray(quality)) fail('dictionary/quality shape')

  const ids = catalog.resources.map((resource) => resource.resourceId)
  if (new Set(ids).size !== ids.length) fail('resource IDs are not unique')
  if (catalog.summary.resourceCount !== catalog.resources.length) fail('resource count summary')
  if (catalog.summary.gridCount !== 7866 || catalog.summary.districtCount !== 11) fail('grid/district summary')
  if (catalog.summary.qualityFailCount !== 0) fail('quality contains FAIL')

  const expectedCounts = {
    grid_base: 7866,
    district_boundaries: 11,
    monitoring_grid_quarter: 11323,
    risk_reconstruction_grid_quarter: 125856,
    risk_outlook_2026_quarter: 31464,
    hotspot_gistar_grid_quarter: 157320,
    hotspot_lisa_grid_quarter: 157320,
    hotspot_migration_quarter: 20,
    hotspot_exposure_quarter: 220,
    environment_attribution_training_quarter: 5856,
    environment_attribution_global: 87,
    environment_attribution_grid_quarter: 534888,
    environment_attribution_model_metadata: 4,
    microhabitat_grid_profile: 7866,
    microhabitat_district_summary: 132,
    hotspot_microhabitat_comparison: 192,
    grid_decision_facts: 157320,
    district_decision_summary: 220,
    scene_poi: 11820,
  }
  for (const [resourceId, recordCount] of Object.entries(expectedCounts)) {
    const resource = catalog.resources.find((item) => item.resourceId === resourceId)
    if (!resource) fail(`missing resource ${resourceId}`)
    if (resource.recordCount !== recordCount) fail(`${resourceId} record count ${resource.recordCount} != ${recordCount}`)
  }

  const reconstruction = catalog.resources.find((resource) => resource.resourceId === 'risk_reconstruction_grid_quarter')
  const outlook = catalog.resources.find((resource) => resource.resourceId === 'risk_outlook_2026_quarter')
  if (reconstruction.timeRole !== 'quarterly_historical' || !reconstruction.timeRange.includes('2022')) fail('historical reconstruction time role')
  if (outlook.timeRole !== 'future_outlook' || !outlook.timeRange.includes('2026')) fail('future outlook time role')

  const dictionaryFields = dictionary.map((entry) => entry.field)
  if (dictionaryFields.includes('FCV') || dictionaryFields.includes('precip_sum')) fail('legacy field alias present')
  if (!dictionaryFields.includes('fvc') || !dictionaryFields.includes('precipitation')) fail('formal fvc/precipitation missing')
  if (!dictionary.some((entry) => entry.field === 'population_count' && entry.unit === 'person/grid')) fail('population count semantics missing')
  if (!quality.every((check) => ['PASS', 'FAIL'].includes(check.status))) fail('quality status is not PASS/FAIL')
  if (catalog.resources.some((resource) => /^[A-Za-z]:[\\/]/.test(resource.source))) fail('absolute source path exposed')

  console.log(JSON.stringify({
    resourceCount: catalog.resources.length,
    totalRecords: catalog.summary.totalRecords,
    gridCount: catalog.summary.gridCount,
    districtCount: catalog.summary.districtCount,
    quality: `${catalog.summary.qualityPassCount} PASS / ${catalog.summary.qualityFailCount} FAIL`,
  }, null, 2))
}

validate().catch((error) => {
  console.error(error instanceof Error ? error.stack : error)
  process.exitCode = 1
})
