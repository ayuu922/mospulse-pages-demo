const state = {
  data: null,
  quarter: 2,
  layer: 'risk',
  selectedGridId: null,
  view: 'overview',
}

const riskColors = {
  1: '#a9d4bf',
  2: '#ecd28a',
  3: '#e8a16d',
  4: '#d66358',
}

const formalHotspotClasses = new Set(['hotspot_95', 'hotspot_99'])
const potentialHotspotClasses = new Set(['hotspot_90'])
const numberFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 })
const decimalFormat = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const byId = (id) => document.getElementById(id)

async function loadDemoData() {
  const response = await fetch('./data/demo.json')
  if (!response.ok) throw new Error('无法加载天河区静态数据')
  state.data = await response.json()
  const initialTopGrid = state.data.quarters['2'].observations
    .slice()
    .sort((first, second) => Number(second.risk_score_max) - Number(first.risk_score_max))[0]
  state.selectedGridId = initialTopGrid?.grid_id ?? null
  byId('provenance-grid-count').textContent = numberFormat.format(state.data.metadata.gridCount) + ' 个'
  bindControls()
  render()
}

function currentQuarter() {
  return state.data.quarters[String(state.quarter)]
}

function asMap(records, key) {
  return new Map(records.map((record) => [record[key], record]))
}

function riskName(code, sourceLabel) {
  if (sourceLabel) return sourceLabel
  const names = { 1: '达标', 2: '低度风险', 3: '中度风险', 4: '高度风险' }
  return names[Number(code)] || '无监测记录'
}

function formatDecimal(value) {
  return Number.isFinite(Number(value)) ? decimalFormat.format(Number(value)) : '—'
}

function polygonRings(geometry) {
  if (geometry.type === 'Polygon') return [geometry.coordinates[0]]
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.map((polygon) => polygon[0])
  return []
}

function calculateProjection() {
  const points = []
  for (const feature of state.data.grids.features) {
    for (const ring of polygonRings(feature.geometry)) points.push(...ring)
  }
  const longitudes = points.map((point) => point[0])
  const latitudes = points.map((point) => point[1])
  const bounds = {
    minX: Math.min(...longitudes),
    maxX: Math.max(...longitudes),
    minY: Math.min(...latitudes),
    maxY: Math.max(...latitudes),
  }
  const width = 900
  const height = 590
  const padding = 30
  const scale = Math.min(
    (width - padding * 2) / (bounds.maxX - bounds.minX),
    (height - padding * 2) / (bounds.maxY - bounds.minY),
  )
  const renderedWidth = (bounds.maxX - bounds.minX) * scale
  const renderedHeight = (bounds.maxY - bounds.minY) * scale
  const offsetX = (width - renderedWidth) / 2
  const offsetY = (height - renderedHeight) / 2

  return (longitude, latitude) => [
    offsetX + (longitude - bounds.minX) * scale,
    height - offsetY - (latitude - bounds.minY) * scale,
  ]
}

function riskFill(observation) {
  if (!observation) return '#d9e2dc'
  return riskColors[Number(observation.risk_level_code)] || '#d9e2dc'
}

function currentLayerLegend() {
  if (state.layer === 'hotspot') {
    return [
      ['#d66358', '显著热点（H95/H99）'],
      ['#d49a48', '90% 热点'],
      ['#8eb3a2', '其他网格'],
      ['#d9e2dc', '无监测记录'],
    ]
  }
  if (state.layer === 'poi') {
    return [
      ['#2c7f70', '网格范围'],
      ['#193934', '学校 / 医疗 / 市场 POI'],
      ['#d9e2dc', '无监测记录'],
    ]
  }
  return [
    [riskColors[4], '高度风险'],
    [riskColors[3], '中度风险'],
    [riskColors[2], '低度风险'],
    [riskColors[1], '达标'],
    ['#d9e2dc', '无监测记录'],
  ]
}

function renderLegend() {
  byId('map-legend').innerHTML = currentLayerLegend().map(([color, label]) =>
    '<span class="legend-item"><i class="legend-swatch" style="background:' + color + '"></i>' + label + '</span>',
  ).join('')
  byId('map-mode-label').textContent = state.layer === 'hotspot'
    ? 'Gi* 热点分类 · WGS84 网格'
    : state.layer === 'poi'
      ? '重点场所分布 · WGS84 网格'
      : '风险等级 · WGS84 网格'
}

function renderMap() {
  const quarter = currentQuarter()
  const projection = calculateProjection()
  const observations = asMap(quarter.observations, 'grid_id')
  const hotspots = asMap(quarter.gistar, 'grid_id')
  const selected = state.selectedGridId
  const polygons = state.data.grids.features.map((feature) => {
    const gridId = feature.properties.grid_id
    const observation = observations.get(gridId)
    const hotspot = hotspots.get(gridId)
    let fill = riskFill(observation)
    if (state.layer === 'hotspot') {
      fill = !observation
        ? '#d9e2dc'
        : formalHotspotClasses.has(hotspot?.hotspot_class)
          ? '#d66358'
          : potentialHotspotClasses.has(hotspot?.hotspot_class)
            ? '#d49a48'
            : '#8eb3a2'
    } else if (state.layer === 'poi') {
      const featureData = quarter.features.find((row) => row.grid_id === gridId)
      fill = featureData?.poi_total_count ? '#6eaa91' : observation ? '#c5d9cc' : '#d9e2dc'
    }
    const pointsByRing = polygonRings(feature.geometry).map((ring) =>
      ring.map((point) => projection(point[0], point[1]).join(',')).join(' '),
    )
    const className = 'grid-cell' + (gridId === selected ? ' is-selected' : '')
    const title = gridId + ' · ' + (observation ? riskName(observation.risk_level_code, observation.risk_level_name) : '无监测记录')
    return pointsByRing.map((ringPoints) =>
      '<polygon class="' + className + '" data-grid-id="' + gridId + '" points="' + ringPoints + '" fill="' + fill + '"><title>' + title + '</title></polygon>',
    ).join('')
  }).join('')

  const districtOutline = state.data.districtBoundary.features.map((feature) =>
    polygonRings(feature.geometry).map((ring) => {
      const points = ring.map((point) => projection(point[0], point[1]).join(',')).join(' ')
      return '<polygon class="district-outline" points="' + points + '"></polygon>'
    }).join(''),
  ).join('')

  let poiMarkers = ''
  if (state.layer === 'poi') {
    poiMarkers = state.data.pois.map((poi) => {
      const point = projection(poi.wgs84_lon, poi.wgs84_lat)
      return '<circle class="poi-dot" cx="' + point[0] + '" cy="' + point[1] + '" r="2.3"><title>' + escapeHtml(poi.name || poi.poi_type) + '</title></circle>'
    }).join('')
  }

  byId('grid-map').innerHTML = polygons + districtOutline + poiMarkers
  byId('map-count').textContent = state.data.grids.features.length + ' 个网格'
  renderLegend()
  document.querySelectorAll('.grid-cell').forEach((cell) => {
    cell.addEventListener('click', () => selectGrid(cell.dataset.gridId))
    cell.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        selectGrid(cell.dataset.gridId)
      }
    })
    cell.setAttribute('tabindex', '0')
    cell.setAttribute('role', 'button')
  })
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function renderMetrics() {
  const quarter = currentQuarter()
  const observations = quarter.observations
  const average = observations.length
    ? observations.reduce((sum, row) => sum + Number(row.risk_score_max || 0), 0) / observations.length
    : 0
  const elevated = observations.filter((row) => Number(row.risk_level_code) >= 3).length
  const hotspotCount = quarter.gistar.filter((row) => formalHotspotClasses.has(row.hotspot_class)).length

  byId('metric-average').textContent = formatDecimal(average)
  byId('metric-monitored').textContent = numberFormat.format(observations.length)
  byId('metric-elevated').textContent = numberFormat.format(elevated)
  byId('metric-hotspots').textContent = numberFormat.format(hotspotCount)
  byId('provenance-observations').textContent = numberFormat.format(observations.length) + ' 条'
  byId('hotspot-period').textContent = '2025 年 · Q' + state.quarter
}

function renderTopGrids() {
  const top = currentQuarter().observations
    .slice()
    .sort((first, second) => Number(second.risk_score_max) - Number(first.risk_score_max))
    .slice(0, 5)
  byId('top-grid-list').innerHTML = top.map((row, index) =>
    '<li data-top-grid="' + row.grid_id + '">' +
      '<span class="rank-number">0' + (index + 1) + '</span>' +
      '<span>' + row.grid_id + '</span>' +
      '<strong class="rank-value">' + formatDecimal(row.risk_score_max) + '</strong>' +
    '</li>',
  ).join('')
  document.querySelectorAll('[data-top-grid]').forEach((row) => {
    row.addEventListener('click', () => selectGrid(row.dataset.topGrid))
    row.style.cursor = 'pointer'
  })
}

function renderTrend() {
  const values = [1, 2, 3, 4].map((quarterNumber) => {
    const rows = state.data.quarters[String(quarterNumber)].observations
    const average = rows.length
      ? rows.reduce((sum, row) => sum + Number(row.risk_score_max || 0), 0) / rows.length
      : 0
    return { quarter: quarterNumber, value: average }
  })
  const width = 900
  const height = 90
  const left = 36
  const right = 26
  const top = 12
  const bottom = 25
  const maxValue = Math.max(...values.map((item) => item.value), .1) * 1.2
  const x = (index) => left + index * ((width - left - right) / (values.length - 1))
  const y = (value) => height - bottom - (value / maxValue) * (height - top - bottom)
  const points = values.map((item, index) => x(index) + ',' + y(item.value)).join(' ')
  const currentIndex = state.quarter - 1

  byId('trend-chart').innerHTML =
    '<svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="2025 年季度监测 Rmax 均值趋势">' +
      '<line class="trend-grid-line" x1="' + left + '" y1="' + (height - bottom) + '" x2="' + (width - right) + '" y2="' + (height - bottom) + '"></line>' +
      '<polyline class="trend-line" points="' + points + '"></polyline>' +
      values.map((item, index) =>
        '<g><circle class="trend-point' + (index === currentIndex ? ' is-current' : '') + '" cx="' + x(index) + '" cy="' + y(item.value) + '" r="4"></circle>' +
          '<text class="trend-value" x="' + x(index) + '" y="' + (y(item.value) - 9) + '" text-anchor="middle">' + formatDecimal(item.value) + '</text>' +
          '<text class="trend-label" x="' + x(index) + '" y="' + (height - 5) + '" text-anchor="middle">Q' + item.quarter + '</text></g>',
      ).join('') +
    '</svg>'
}

function renderHotspotView() {
  const records = currentQuarter().gistar
    .slice()
    .sort((first, second) => Number(second.gi_zscore) - Number(first.gi_zscore))
  const significant = records.filter((row) => formalHotspotClasses.has(row.hotspot_class))
  const potential = records.filter((row) => potentialHotspotClasses.has(row.hotspot_class))
  byId('hotspot-summary').innerHTML =
    '<span class="analysis-pill">分析网格 <strong>' + numberFormat.format(records.length) + '</strong></span>' +
    '<span class="analysis-pill">显著热点 H95/H99 <strong>' + numberFormat.format(significant.length) + '</strong></span>' +
    '<span class="analysis-pill">H90 关注 <strong>' + numberFormat.format(potential.length) + '</strong></span>' +
    '<span class="analysis-pill">数据时期 <strong>2025 Q' + state.quarter + '</strong></span>'
  const tableRows = records.slice(0, 14)
  byId('hotspot-table').innerHTML = tableRows.map((row) => {
    const isHot = formalHotspotClasses.has(row.hotspot_class)
    const isPotential = potentialHotspotClasses.has(row.hotspot_class)
    return '<tr data-hot-grid="' + row.grid_id + '">' +
      '<td>' + row.grid_id + '</td>' +
      '<td><span class="hotspot-tag' + (isHot ? ' is-hot' : isPotential ? ' is-potential' : '') + '">' + hotspotLabel(row.hotspot_class) + '</span></td>' +
      '<td>' + formatDecimal(row.gi_zscore) + '</td>' +
      '<td>' + formatDecimal(row.gi_pvalue) + '</td>' +
    '</tr>'
  }).join('')
  document.querySelectorAll('[data-hot-grid]').forEach((row) => {
    row.addEventListener('click', () => {
      selectGrid(row.dataset.hotGrid)
      showView('overview')
    })
    row.style.cursor = 'pointer'
  })
}

function hotspotLabel(value) {
  const labels = {
    hotspot_99: 'H99 热点',
    hotspot_95: 'H95 热点',
    hotspot_90: 'H90 热点',
    coldspot_99: 'L99 冷点',
    coldspot_95: 'L95 冷点',
    coldspot_90: 'L90 冷点',
    not_significant: '不显著',
  }
  return labels[value] || value || '—'
}

function renderAttribution() {
  const target = byId('attribution-chart')
  const gridId = state.selectedGridId
  byId('attribution-grid').textContent = gridId || '选择网格后更新'
  if (!gridId) {
    target.innerHTML = '<p class="empty-state">先在风险态势页点击一个网格</p>'
    return
  }
  const rows = currentQuarter().attribution
    .filter((item) => item.grid_id === gridId)
    .sort((first, second) => Math.abs(Number(second.shap_value)) - Math.abs(Number(first.shap_value)))
    .slice(0, 8)
  if (rows.length === 0) {
    target.innerHTML = '<p class="empty-state">该网格当前季度没有归因记录</p>'
    return
  }
  const maximum = Math.max(...rows.map((item) => Math.abs(Number(item.shap_value))), .0001)
  target.innerHTML = rows.map((item) => {
    const value = Number(item.shap_value)
    const width = Math.max(4, Math.abs(value) / maximum * 100)
    return '<div class="attribution-row">' +
      '<span class="attribution-label" title="' + escapeHtml(item.feature_name) + '">' + escapeHtml(featureLabel(item.feature_name)) + '</span>' +
      '<div class="attribution-track"><div class="attribution-bar' + (value < 0 ? ' is-negative' : '') + '" style="width:' + width + '%"></div></div>' +
      '<span class="attribution-value">' + (value > 0 ? '+' : '') + formatDecimal(value) + '</span>' +
    '</div>'
  }).join('')
}

function featureLabel(name) {
  const labels = {
    ground_impervious: '不透水地表',
    ground_permeable: '透水地表',
    infrastructure_light: '基础设施',
    shelters: '遮蔽设施',
    structure_general: '一般建筑',
    structure_high_risk: '高风险建筑',
    vegetation_high: '高层植被',
    vegetation_low: '低层植被',
    waste_containers: '废弃容器',
    water_accumulated: '积水环境',
    water_artificial: '人工水体',
    water_natural: '自然水体',
    temperature: '气温',
    relative_humidity: '相对湿度',
    precipitation: '降水',
    population_density: '人口密度',
  }
  return labels[name] || name
}

function selectGrid(gridId) {
  if (!gridId) return
  state.selectedGridId = gridId
  renderMap()
  renderGridDetail()
  renderAttribution()
}

function renderGridDetail() {
  const gridId = state.selectedGridId
  const quarter = currentQuarter()
  const feature = quarter.features.find((row) => row.grid_id === gridId)
  const observation = quarter.observations.find((row) => row.grid_id === gridId)
  const hotspot = quarter.gistar.find((row) => row.grid_id === gridId)
  if (!feature) {
    byId('grid-detail').innerHTML = '<p class="empty-state">点击地图网格查看详情</p>'
    return
  }
  const level = observation ? Number(observation.risk_level_code) : 0
  byId('grid-detail').innerHTML =
    '<div class="selected-grid-id"><strong>' + gridId + '</strong><span class="risk-badge" data-level="' + level + '">' + (observation ? riskName(level, observation.risk_level_name) : '无监测记录') + '</span></div>' +
    '<div class="detail-primary">' +
      '<div><span>Rmax</span><strong>' + (observation ? formatDecimal(observation.risk_score_max) : '—') + '</strong></div>' +
      '<div><span>Gi* 分类</span><strong>' + (hotspot ? hotspotLabel(hotspot.hotspot_class) : '—') + '</strong></div>' +
    '</div>' +
    '<dl class="detail-list">' +
      '<div><dt>监测点数</dt><dd>' + (observation ? numberFormat.format(observation.point_count) : '无记录') + '</dd></div>' +
      '<div><dt>网格人口</dt><dd>' + numberFormat.format(feature.population_count || 0) + ' 人</dd></div>' +
      '<div><dt>季节气温基线 · 2022—2024</dt><dd>' + formatDecimal(feature.temperature) + ' °C</dd></div>' +
      '<div><dt>季度月均降水基线 · 2022—2024</dt><dd>' + formatDecimal(feature.precipitation) + ' mm/月</dd></div>' +
      '<div><dt>重点 POI</dt><dd>' + numberFormat.format(feature.poi_total_count || 0) + ' 处</dd></div>' +
    '</dl>'
}

function render() {
  byId('quarter-select').value = String(state.quarter)
  renderMetrics()
  renderMap()
  renderGridDetail()
  renderTopGrids()
  renderTrend()
  renderHotspotView()
  renderAttribution()
}

function showView(view) {
  state.view = view
  document.querySelectorAll('.nav-item[data-view]').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.view === view)
  })
  document.querySelectorAll('[data-view-panel]').forEach((panel) => {
    const visible = panel.dataset.viewPanel === view
    panel.hidden = !visible
    panel.classList.toggle('is-visible', visible)
  })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function bindControls() {
  byId('quarter-select').addEventListener('change', (event) => {
    state.quarter = Number(event.target.value)
    render()
  })
  document.querySelectorAll('[data-layer]').forEach((button) => {
    button.addEventListener('click', () => {
      state.layer = button.dataset.layer
      document.querySelectorAll('[data-layer]').forEach((item) => {
        item.classList.toggle('is-active', item === button)
      })
      renderMap()
    })
  })
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => showView(button.dataset.view))
  })
  byId('ask-sample').addEventListener('click', () => {
    const quarter = currentQuarter()
    const kind = byId('sample-question').value
    let answer
    if (kind === 'hotspot') {
      const count = quarter.gistar.filter((row) => formalHotspotClasses.has(row.hotspot_class)).length
      answer = '2025 年 Q' + state.quarter + ' 天河区识别到 ' + numberFormat.format(count)
        + ' 个显著热点网格。该答复是静态演示示例，热点图层展示对应的 Gi* 分类。'
    } else if (kind === 'environment') {
      answer = state.selectedGridId
        ? '当前选择的 ' + state.selectedGridId + ' 网格有预处理环境归因记录。请查看上方“网格环境关联”图表。此处为静态演示示例。'
        : '请先在风险态势页选择一个网格，再查看其环境关联因素。此处为静态演示示例。'
    } else {
      const rows = quarter.observations
      const average = rows.length ? rows.reduce((sum, row) => sum + Number(row.risk_score_max || 0), 0) / rows.length : 0
      const elevated = rows.filter((row) => Number(row.risk_level_code) >= 3).length
      answer = '2025 年 Q' + state.quarter + ' 天河区有 ' + numberFormat.format(rows.length)
        + ' 个网格存在监测记录，平均 Rmax 为 ' + formatDecimal(average) + '，其中中高风险网格 '
        + numberFormat.format(elevated) + ' 个。此答复为静态演示示例，不调用在线模型。'
    }
    const target = byId('sample-answer')
    target.textContent = answer
    target.hidden = false
  })
}

loadDemoData().catch((error) => {
  const target = byId('load-error')
  target.textContent = error.message + '。请通过本地静态服务器或 GitHub Pages 打开此页面。'
  target.hidden = false
})
