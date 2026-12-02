/**
 * @deprecated 旧版 `/mock-data` CSV 读取入口。
 * 正式数据链路位于 processedRiskRepository → processedAdapter；待迁移验证稳定后再统一清理。
 */
import type { MosquitoRiskQuarter, MosquitoRiskRecord } from '@/types/mosquitoRisk'

const MOSQUITO_RISK_DATA_URL = '/mock-data/mosquito-risk-grid-2023-2025.csv'

const requiredHeaders = [
  'year',
  'quarter',
  'grid_row',
  'grid_col',
  'grid_id',
  'wgs84_lon',
  'wgs84_lat',
  'bi',
  'moi',
  'ssi',
  'adi',
  'risk_score_max',
  'risk_score_nemerow',
  'point_count',
  'temperature',
  'relative_humidity',
  'precipitation',
  'fvc',
  'pop_density',
  'ground_impervious',
  'ground_permeable',
  'infrastructure_light',
  'shelters',
  'structure_general',
  'structure_high_risk',
  'vegetation_high',
  'vegetation_low',
  'waste_containers',
  'water_accumulated',
  'water_artificial',
  'water_natural',
  'access_cost',
] as const

let cachedRecords: readonly MosquitoRiskRecord[] | undefined
let loadingPromise: Promise<readonly MosquitoRiskRecord[]> | undefined

/**
 * 解析单行标准 CSV，并兼容双引号包裹字段和连续双引号转义。
 * 当前数据本身没有逗号文本字段，但保留这层处理可避免真实 CSV 出现引号时静默错列。
 */
function parseCsvLine(line: string): string[] {
  const values: string[] = []
  let currentValue = ''
  let insideQuotes = false

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    const nextCharacter = line[index + 1]

    if (character === '"' && insideQuotes && nextCharacter === '"') {
      currentValue += '"'
      index += 1
    } else if (character === '"') {
      insideQuotes = !insideQuotes
    } else if (character === ',' && !insideQuotes) {
      values.push(currentValue.trim())
      currentValue = ''
    } else {
      currentValue += character
    }
  }

  if (insideQuotes) throw new Error('CSV 存在未闭合的双引号字段')
  values.push(currentValue.trim())
  return values
}

function parseNumber(value: string | undefined, field: string, lineNumber: number): number {
  if (value === undefined || value === '') {
    throw new Error(`CSV 第 ${lineNumber} 行字段 ${field} 为空`)
  }

  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) {
    throw new Error(`CSV 第 ${lineNumber} 行字段 ${field} 不是有效数字`)
  }
  return numberValue
}

function isQuarter(value: number): value is MosquitoRiskQuarter {
  return value === 1 || value === 2 || value === 3 || value === 4
}

function parseRecord(values: string[], lineNumber: number): MosquitoRiskRecord {
  const valueByHeader = Object.fromEntries(
    requiredHeaders.map((header, index) => [header, values[index]]),
  ) as Record<(typeof requiredHeaders)[number], string | undefined>
  const quarter = parseNumber(valueByHeader.quarter, 'quarter', lineNumber)

  if (!isQuarter(quarter)) {
    throw new Error(`CSV 第 ${lineNumber} 行 quarter 必须为 1、2、3 或 4`)
  }
  if (!valueByHeader.grid_id) {
    throw new Error(`CSV 第 ${lineNumber} 行 grid_id 为空`)
  }

  return {
    year: parseNumber(valueByHeader.year, 'year', lineNumber),
    quarter,
    grid_row: parseNumber(valueByHeader.grid_row, 'grid_row', lineNumber),
    grid_col: parseNumber(valueByHeader.grid_col, 'grid_col', lineNumber),
    grid_id: valueByHeader.grid_id,
    wgs84_lon: parseNumber(valueByHeader.wgs84_lon, 'wgs84_lon', lineNumber),
    wgs84_lat: parseNumber(valueByHeader.wgs84_lat, 'wgs84_lat', lineNumber),
    bi: parseNumber(valueByHeader.bi, 'bi', lineNumber),
    moi: parseNumber(valueByHeader.moi, 'moi', lineNumber),
    ssi: parseNumber(valueByHeader.ssi, 'ssi', lineNumber),
    adi: parseNumber(valueByHeader.adi, 'adi', lineNumber),
    risk_score_max: parseNumber(valueByHeader.risk_score_max, 'risk_score_max', lineNumber),
    risk_score_nemerow: parseNumber(
      valueByHeader.risk_score_nemerow,
      'risk_score_nemerow',
      lineNumber,
    ),
    point_count: parseNumber(valueByHeader.point_count, 'point_count', lineNumber),
    temperature: parseNumber(valueByHeader.temperature, 'temperature', lineNumber),
    relative_humidity: parseNumber(
      valueByHeader.relative_humidity,
      'relative_humidity',
      lineNumber,
    ),
    precipitation: parseNumber(valueByHeader.precipitation, 'precipitation', lineNumber),
    fvc: parseNumber(valueByHeader.fvc, 'fvc', lineNumber),
    pop_density: parseNumber(valueByHeader.pop_density, 'pop_density', lineNumber),
    ground_impervious: parseNumber(
      valueByHeader.ground_impervious,
      'ground_impervious',
      lineNumber,
    ),
    ground_permeable: parseNumber(
      valueByHeader.ground_permeable,
      'ground_permeable',
      lineNumber,
    ),
    infrastructure_light: parseNumber(
      valueByHeader.infrastructure_light,
      'infrastructure_light',
      lineNumber,
    ),
    shelters: parseNumber(valueByHeader.shelters, 'shelters', lineNumber),
    structure_general: parseNumber(
      valueByHeader.structure_general,
      'structure_general',
      lineNumber,
    ),
    structure_high_risk: parseNumber(
      valueByHeader.structure_high_risk,
      'structure_high_risk',
      lineNumber,
    ),
    vegetation_high: parseNumber(
      valueByHeader.vegetation_high,
      'vegetation_high',
      lineNumber,
    ),
    vegetation_low: parseNumber(valueByHeader.vegetation_low, 'vegetation_low', lineNumber),
    waste_containers: parseNumber(
      valueByHeader.waste_containers,
      'waste_containers',
      lineNumber,
    ),
    water_accumulated: parseNumber(
      valueByHeader.water_accumulated,
      'water_accumulated',
      lineNumber,
    ),
    water_artificial: parseNumber(
      valueByHeader.water_artificial,
      'water_artificial',
      lineNumber,
    ),
    water_natural: parseNumber(valueByHeader.water_natural, 'water_natural', lineNumber),
    access_cost: parseNumber(valueByHeader.access_cost, 'access_cost', lineNumber),
  }
}

function parseCsv(csvText: string): MosquitoRiskRecord[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)

  if (lines.length < 2) throw new Error('CSV 没有可用数据记录')

  const headers = parseCsvLine(lines[0] ?? '')
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header))
  if (missingHeaders.length > 0) {
    throw new Error(`CSV 缺少字段：${missingHeaders.join('、')}`)
  }

  const headerIndexes = requiredHeaders.map((header) => headers.indexOf(header))
  const records = lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line)
    const orderedValues = headerIndexes.map((headerIndex) => values[headerIndex] ?? '')
    return parseRecord(orderedValues, index + 2)
  })

  const primaryKeys = new Set<string>()
  records.forEach((record) => {
    const primaryKey = `${record.year}-${record.quarter}-${record.grid_id}`
    if (primaryKeys.has(primaryKey)) throw new Error(`CSV 存在重复主键：${primaryKey}`)
    primaryKeys.add(primaryKey)
  })

  return records
}

/**
 * 首次调用时读取并解析本地 CSV，后续筛选复用同一份内存数据。
 * TODO：接入 FastAPI 后，仅需在此处改为请求标准化风险记录数组，页面和统计层保持不变。
 */
export function loadMosquitoRiskData(): Promise<readonly MosquitoRiskRecord[]> {
  if (cachedRecords) return Promise.resolve(cachedRecords)
  if (loadingPromise) return loadingPromise

  loadingPromise = fetch(MOSQUITO_RISK_DATA_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`风险 CSV 加载失败（HTTP ${response.status}）`)
      return response.text()
    })
    .then((csvText) => {
      const records = parseCsv(csvText)
      if (records.length === 0) throw new Error('风险 CSV 解析后没有有效记录')
      cachedRecords = records
      return records
    })
    .catch((error: unknown) => {
      loadingPromise = undefined
      throw error instanceof Error ? error : new Error('风险 CSV 加载失败')
    })

  return loadingPromise
}

export async function getAvailableYears(): Promise<number[]> {
  const records = await loadMosquitoRiskData()
  return [...new Set(records.map((record) => record.year))].sort((first, second) => first - second)
}

export async function getAvailableQuarters(year: number): Promise<MosquitoRiskQuarter[]> {
  const records = await loadMosquitoRiskData()
  return [...new Set(records.filter((record) => record.year === year).map((record) => record.quarter))].sort(
    (first, second) => first - second,
  )
}

export async function getRiskRecords(
  year: number,
  quarter: MosquitoRiskQuarter,
): Promise<MosquitoRiskRecord[]> {
  const records = await loadMosquitoRiskData()
  return records.filter((record) => record.year === year && record.quarter === quarter)
}

export async function getGridRecord(
  year: number,
  quarter: MosquitoRiskQuarter,
  gridId: string,
): Promise<MosquitoRiskRecord | null> {
  const records = await loadMosquitoRiskData()
  return (
    records.find(
      (record) =>
        record.year === year && record.quarter === quarter && record.grid_id === gridId,
    ) ?? null
  )
}
