import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const outputPath = resolve('pages-demo-public/data/demo.json')
const sourceRoot = process.argv[2]
if (!sourceRoot) throw new Error('Usage: node scripts/attach-reconstruction.mjs <processed-data-root>')

const data = JSON.parse(await readFile(outputPath, 'utf8'))
const gridIds = new Set(data.grids.features.map((feature) => feature.properties.grid_id))

for (const quarter of [1, 2, 3, 4]) {
  const sourcePath = resolve(sourceRoot, 'risk', 'historical-reconstruction', '2025-q' + quarter + '.json')
  const payload = JSON.parse(await readFile(sourcePath, 'utf8'))
  const records = payload.rows.map((row) =>
    Object.fromEntries(payload.columns.map((column, index) => [column, row[index]])),
  )
  data.quarters[String(quarter)].reconstructions = records.filter((record) =>
    gridIds.has(String(record.grid_id)),
  )
}

await writeFile(outputPath, JSON.stringify(data))
console.log('Attached four Tianhe historical reconstruction periods')

