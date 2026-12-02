import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(scriptDirectory, '..')
const outputDirectory = resolve(projectRoot, 'public', 'mock-data')
const outputFile = resolve(outputDirectory, 'mosquito-risk-grid-2023-2025.csv')

const years = [2023, 2024, 2025]
const quarters = [1, 2, 3, 4]
const gridRows = [105, 106, 107, 108, 109, 110]
const gridColumns = [86, 87, 88, 89, 90, 91]

const headers = [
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
]

const seasonProfiles = {
  1: { temperature: 20.8, humidity: 68, precipitation: 66, risk: 0.35 },
  2: { temperature: 26.9, humidity: 78, precipitation: 232, risk: 0.78 },
  3: { temperature: 29.1, humidity: 82, precipitation: 318, risk: 0.96 },
  4: { temperature: 23.4, humidity: 70, precipitation: 92, risk: 0.46 },
}

/**
 * 生成可重复的伪随机扰动。
 *
 * 不使用 Math.random()，是为了让同一 year、quarter、grid_id 在重新生成时保持一致，
 * 便于前端演示、接口联调和后续用真实 CSV 对比替换；这些数值不代表真实监测或预测结果。
 */
function stableNoise(...parts) {
  const seed = parts.reduce(
    (total, part, index) => total + Number(part) * (index + 17) * 19.371,
    0,
  )
  const value = Math.sin(seed) * 43758.5453123
  return value - Math.floor(value)
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value))
}

function round(value, digits) {
  return Number(value.toFixed(digits))
}

function fixed(value, digits) {
  return Number(value).toFixed(digits)
}

function createGridId(gridRow, gridColumn) {
  return `R${String(gridRow).padStart(3, '0')}_C${String(gridColumn).padStart(3, '0')}`
}

/**
 * 将 6×6 演示网格投放到广州中心城区附近的规则经纬度范围。
 *
 * 分辨率沿用用户给出的约 0.009279 度网格间距；这是前端本地演示坐标，
 * 将来接入真实 PostGIS 网格时应以真实 grid_id 对应的几何中心点替换。
 */
function createCoordinates(gridRow, gridColumn) {
  const longitude = 113.222 + (gridColumn - 86) * 0.0092794459
  const latitude = 23.238 - (gridRow - 105) * 0.0092794459

  return {
    longitude: round(longitude, 13),
    latitude: round(latitude, 13),
  }
}

/**
 * 计算网格相对高风险核心区的空间影响。
 *
 * 该影响只用于让相邻格网呈现连续而非完全随机的风险分布，避免把 mock 数据误作真实热点分析成果。
 */
function createSpatialSignal(gridRow, gridColumn) {
  const rowDistance = (gridRow - 107.4) / 2.6
  const columnDistance = (gridColumn - 88.6) / 2.9
  return Math.exp(-(rowDistance ** 2 + columnDistance ** 2))
}

function createRecord(year, quarter, gridRow, gridColumn) {
  const profile = seasonProfiles[quarter]
  const spatialSignal = createSpatialSignal(gridRow, gridColumn)
  const yearTrend = (year - 2023) * 0.045
  const monitoringNoise = stableNoise(year, quarter, gridRow, gridColumn, 1)
  const environmentNoise = stableNoise(year, quarter, gridRow, gridColumn, 2)
  const habitatNoise = stableNoise(year, quarter, gridRow, gridColumn, 3)
  const gridId = createGridId(gridRow, gridColumn)
  const coordinates = createCoordinates(gridRow, gridColumn)

  const fvc = clamp(0.28 + (1 - spatialSignal) * 0.28 + habitatNoise * 0.18, 0.2, 0.82)
  const popDensity = Math.round(
    4200 + spatialSignal * 13500 + (gridColumn - 86) * 380 + environmentNoise * 1500,
  )
  const temperature = profile.temperature + yearTrend * 2.1 + (environmentNoise - 0.5) * 2.8
  const relativeHumidity = profile.humidity + (environmentNoise - 0.5) * 12 + spatialSignal * 3
  const precipitation = profile.precipitation * (0.82 + environmentNoise * 0.36)
  const waterAccumulated = clamp(
    0.04 + profile.risk * 0.24 + spatialSignal * 0.08 + habitatNoise * 0.1,
    0.03,
    0.48,
  )
  const waterArtificial = clamp(0.03 + spatialSignal * 0.15 + habitatNoise * 0.08, 0.02, 0.3)
  const waterNatural = clamp(0.025 + (1 - spatialSignal) * 0.11 + habitatNoise * 0.04, 0.02, 0.2)
  const groundImpervious = clamp(0.42 + spatialSignal * 0.25 + environmentNoise * 0.08, 0.36, 0.82)
  const groundPermeable = 1 - groundImpervious
  const infrastructureLight = clamp(0.06 + spatialSignal * 0.22 + habitatNoise * 0.08, 0.04, 0.38)
  const shelters = clamp(0.1 + spatialSignal * 0.24 + habitatNoise * 0.1, 0.08, 0.48)
  const structureGeneral = clamp(0.24 + spatialSignal * 0.28 + environmentNoise * 0.12, 0.2, 0.7)
  const structureHighRisk = clamp(0.04 + spatialSignal * 0.22 + habitatNoise * 0.1, 0.03, 0.4)
  const vegetationHigh = clamp(0.08 + fvc * 0.43 + habitatNoise * 0.08, 0.08, 0.5)
  const vegetationLow = clamp(0.1 + fvc * 0.32 + environmentNoise * 0.08, 0.1, 0.48)
  const wasteContainers = clamp(0.015 + spatialSignal * 0.16 + monitoringNoise * 0.08, 0.01, 0.28)

  const riskScoreMax = clamp(
    0.1 +
      profile.risk * 2 +
      spatialSignal * 0.85 +
      (relativeHumidity - 60) * 0.017 +
      waterAccumulated * 0.85 +
      wasteContainers * 0.75 +
      yearTrend +
      (monitoringNoise - 0.5) * 0.45,
    0.35,
    4.88,
  )
  const monitoringAvailable = monitoringNoise >= 0.1
  const pointCount = monitoringAvailable
    ? Math.max(1, Math.round(2 + profile.risk * 7 + spatialSignal * 5 + monitoringNoise * 4))
    : 0
  const bi = monitoringAvailable
    ? clamp(profile.risk * 14 + spatialSignal * 11 + waterAccumulated * 19 + monitoringNoise * 5, 0, 38)
    : 0
  const moi = monitoringAvailable
    ? clamp(profile.risk * 1.7 + spatialSignal * 1.15 + wasteContainers * 3 + monitoringNoise * 0.65, 0, 4.8)
    : 0
  const ssi = monitoringAvailable
    ? clamp(profile.risk * 9 + spatialSignal * 7 + shelters * 9 + monitoringNoise * 3, 0, 27)
    : 0
  const adi = monitoringAvailable
    ? clamp(profile.risk * 4.2 + spatialSignal * 3.7 + waterArtificial * 7 + monitoringNoise * 1.5, 0, 13)
    : 0
  const riskScoreNemerow = clamp(
    riskScoreMax * 0.78 + Math.max(bi / 38, moi / 4.8, ssi / 27, adi / 13) * 0.92,
    0.3,
    4.95,
  )
  const accessCost = clamp(
    1.6 +
      Math.hypot(gridRow - 107.5, gridColumn - 88.5) * 0.82 +
      (1 - infrastructureLight) * 2.1 +
      environmentNoise * 1.35,
    1.4,
    10.5,
  )

  return [
    year,
    quarter,
    gridRow,
    gridColumn,
    gridId,
    fixed(coordinates.longitude, 13),
    fixed(coordinates.latitude, 13),
    fixed(bi, 2),
    fixed(moi, 2),
    fixed(ssi, 2),
    fixed(adi, 2),
    fixed(riskScoreMax, 3),
    fixed(riskScoreNemerow, 3),
    pointCount,
    fixed(temperature, 2),
    fixed(relativeHumidity, 2),
    fixed(precipitation, 2),
    fixed(fvc, 3),
    popDensity,
    fixed(groundImpervious, 3),
    fixed(groundPermeable, 3),
    fixed(infrastructureLight, 3),
    fixed(shelters, 3),
    fixed(structureGeneral, 3),
    fixed(structureHighRisk, 3),
    fixed(vegetationHigh, 3),
    fixed(vegetationLow, 3),
    fixed(wasteContainers, 3),
    fixed(waterAccumulated, 3),
    fixed(waterArtificial, 3),
    fixed(waterNatural, 3),
    fixed(accessCost, 2),
  ]
}

function validateRecords(records) {
  const expectedCount = years.length * quarters.length * gridRows.length * gridColumns.length
  if (records.length !== expectedCount) {
    throw new Error(`记录数异常：期望 ${expectedCount}，实际 ${records.length}`)
  }

  const primaryKeys = new Set()
  for (const record of records) {
    const [year, quarter, gridRow, gridColumn, gridId, longitude, latitude] = record
    const primaryKey = `${year}-${quarter}-${gridId}`
    if (primaryKeys.has(primaryKey)) {
      throw new Error(`发现重复主键：${primaryKey}`)
    }
    primaryKeys.add(primaryKey)

    if (gridId !== createGridId(gridRow, gridColumn)) {
      throw new Error(`grid_id 与行列不一致：${gridId}`)
    }
    if (!Number.isFinite(Number(longitude)) || !Number.isFinite(Number(latitude))) {
      throw new Error(`坐标非法：${gridId}`)
    }
  }
}

const records = []
for (const year of years) {
  for (const quarter of quarters) {
    for (const gridRow of gridRows) {
      for (const gridColumn of gridColumns) {
        records.push(createRecord(year, quarter, gridRow, gridColumn))
      }
    }
  }
}

validateRecords(records)
await mkdir(outputDirectory, { recursive: true })
await writeFile(outputFile, `${headers.join(',')}\n${records.map((record) => record.join(',')).join('\n')}\n`, 'utf8')

console.log(`已生成 ${records.length} 条确定性 mock 记录：${outputFile}`)
