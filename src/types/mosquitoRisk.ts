/**
 * @deprecated 旧版演示 CSV 的字段契约，仅供兼容历史测试与迁移参考。
 * 正式风险页面已经改由 processedAdapter 输出 ViewModel，不得新增对本类型的业务依赖。
 */
/** CSV 中统一使用 1—4 表示季度，页面展示时再格式化为 Q1—Q4。 */
export type MosquitoRiskQuarter = 1 | 2 | 3 | 4

export type MosquitoRiskLevel = 1 | 2 | 3 | 4

/**
 * mosquito-risk-grid CSV 解析后的完整记录。
 * 所有可计算字段均已转换为 number，避免组件层重复进行字符串转换。
 */
export interface MosquitoRiskRecord {
  year: number
  quarter: MosquitoRiskQuarter
  grid_row: number
  grid_col: number
  grid_id: string
  wgs84_lon: number
  wgs84_lat: number
  bi: number
  moi: number
  ssi: number
  adi: number
  risk_score_max: number
  risk_score_nemerow: number
  point_count: number
  temperature: number
  relative_humidity: number
  precipitation: number
  fvc: number
  pop_density: number
  ground_impervious: number
  ground_permeable: number
  infrastructure_light: number
  shelters: number
  structure_general: number
  structure_high_risk: number
  vegetation_high: number
  vegetation_low: number
  waste_containers: number
  water_accumulated: number
  water_artificial: number
  water_natural: number
  access_cost: number
}

/** 地图和详情层使用的派生记录；riskLevel 来自 risk_score_max 分级，不修改源 CSV。 */
export interface MosquitoRiskGridRecord extends MosquitoRiskRecord {
  riskLevel: MosquitoRiskLevel
}
