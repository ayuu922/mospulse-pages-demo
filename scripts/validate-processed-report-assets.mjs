import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'processed-data', 'report')
const json = async (path) => JSON.parse(await readFile(path, 'utf8'))
const assert = (value, message) => { if (!value) throw new Error(message) }

async function validate() {
  const manifest = await json(resolve(root, 'manifest.json'))
  assert(manifest.schemaVersion === 'mosquitoai_processed_report_v1', '报告 schemaVersion 错误')
  assert(Object.keys(manifest.regionFiles).length === 20 && Object.keys(manifest.gridFiles).length === 20, '报告应为20期')
  const index = await json(resolve(root, manifest.gridIndexFile))
  assert(Object.keys(index).length === 7866, '报告 grid index 应为7866格')
  let rows = 0
  for (const [period, files] of Object.entries(manifest.gridFiles)) {
    assert(Object.keys(files).length === 11, `${period} 应有11个区县分片`)
    for (const file of Object.values(files)) {
      const table = await json(resolve(root, file))
      const attributionIndex = table.columns.indexOf('attribution')
      rows += table.rows.length
      if (period.startsWith('2026-')) assert(table.rows.every((row) => row[attributionIndex] === null), `${period} 不得包含环境归因`)
    }
  }
  assert(rows === 157320, `报告网格总数应为157320，实际${rows}`)
  console.log(JSON.stringify({ periodCount: 20, gridRows: rows, gridIndex: 7866, districtShards: 220, futureAttribution: 0 }, null, 2))
}

validate().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1 })
