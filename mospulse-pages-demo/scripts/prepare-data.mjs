import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const demoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputPath = resolve(demoRoot, 'site', 'data', 'demo.json')
const sourceRoot = process.argv[2]

if (!sourceRoot) {
  throw new Error('用法：node scripts/prepare-data.mjs <processed-data目录>')
}

if (existsSync(outputPath)) {
  throw new Error('输出文件已存在。请先手动移走旧文件，再重新生成。')
}

async function readJson(relativePath) {
  return JSON.parse(await readFile(resolve(sourceRoot, relativePath), 'utf8'))
}

function decodeTable(payload) {
  return payload.rows.map((row) =>
    Object.fromEntries(payload.columns.map((column, index) => [column, row[index]])),
  )
}

function filterByGrid(records, gridIds) {
  return records.filter((record) => gridIds.has(String(record.grid_id)))
}

function filterByDistrict(records) {
  return records.filter((record) => String(record.district_code ?? '') === '440106')
}

const gridBase = await readJson('risk/grid-base.geojson')
const gridFeatures = gridBase.features.filter(
  (feature) => String(feature.properties?.district_code ?? '') === '440106',
)
const gridIds = new Set(gridFeatures.map((feature) => feature.properties.grid_id))

if (gridIds.size === 0) throw new Error('处理数据中没有天河区网格')

const quarters = {}
for (let quarter = 1; quarter <= 4; quarter += 1) {
  const featureTable = await readJson('risk/grid-features-q' + quarter + '.json')
  const observationTable = await readJson('risk/observations-2025-q' + quarter + '.json')
  const gistarTable = await readJson('hotspot/gistar/2025-q' + quarter + '.json')
  const lisaTable = await readJson('hotspot/lisa/2025-q' + quarter + '.json')
  const attributionTable = await readJson('microhabitat/grid-attribution/q' + quarter + '.json')
  const decisionTable = await readJson('decision/district/2025-q' + quarter + '.json')

  quarters[String(quarter)] = {
    features: filterByGrid(decodeTable(featureTable), gridIds),
    observations: filterByGrid(decodeTable(observationTable), gridIds),
    gistar: filterByGrid(decodeTable(gistarTable), gridIds),
    lisa: filterByGrid(decodeTable(lisaTable), gridIds),
    attribution: filterByGrid(decodeTable(attributionTable), gridIds),
    decision: filterByDistrict(decodeTable(decisionTable)),
  }
}

const poiTable = await readJson('scene/poi.json')
const districtBoundaries = await readJson('scene/district-boundaries.geojson')
const microhabitatSummary = await readJson('microhabitat/district-summary.json')

const demoData = {
  metadata: {
    district: '天河区',
    districtCode: '440106',
    year: 2025,
    gridCount: gridIds.size,
    source: 'MosPulse 项目 processed 数据',
    boundary: '静态演示快照，页面不连接在线后端或模型服务。',
  },
  grids: {
    type: 'FeatureCollection',
    features: gridFeatures,
  },
  quarters,
  pois: filterByDistrict(decodeTable(poiTable)),
  districtBoundary: {
    type: 'FeatureCollection',
    features: districtBoundaries.features.filter(
      (feature) => feature.properties?.districtName === '天河区',
    ),
  },
  microhabitatSummary: decodeTable(microhabitatSummary).filter(
    (record) => record.district === '天河区',
  ),
}

await writeFile(outputPath, JSON.stringify(demoData))
console.log('已生成天河区静态数据')
console.log('网格数：' + gridIds.size)
console.log('POI 数：' + demoData.pois.length)
console.log('文件：' + outputPath)
