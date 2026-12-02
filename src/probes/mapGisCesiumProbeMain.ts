import '@mapgis/cesium/Build/Cesium/Widgets/widgets.css'
import {
  Basemap,
  Collection,
  Color,
  ColorMaterial,
  ExtrudeSymbol3DLayer,
  Feature,
  GraphicsLayer,
  Map as MapGisMap,
  MultiPolygon,
  Point,
  Polygon,
  PolygonSymbol3D,
  SpatialReference,
  ViewEventType,
  WMTSLayer,
} from '@mapgis/webclient-common'
import * as Cesium from '@mapgis/cesium'
import { dataAdapter } from '@/adapters'
import { resolveMapGisWebClientConfig } from '@/config/mapGisWebClient'
import { createFormalSceneGridCollection } from '@/map/mapGisRiskRuntimeModel'
import {
  createMapGisCesiumProbeRuntime,
  type MapGisCesiumProbeRuntime,
  type MapGisCesiumProbeSdk,
} from './mapGisCesiumRuntime'
import './mapGisCesiumProbe.css'

const globalObject = globalThis as typeof globalThis & {
  CESIUM_BASE_URL?: string
  Cesium?: unknown
}
globalObject.CESIUM_BASE_URL = '/node_modules/@mapgis/cesium/Build/Cesium/'
globalObject.Cesium = (Cesium as unknown as { default?: unknown }).default ?? Cesium

interface CesiumPluginModule {
  SceneView: MapGisCesiumProbeSdk['SceneView']
}

const pageStatus = document.querySelector<HTMLElement>('#mapgis-cesium-probe-status')
const selectedGrid = document.querySelector<HTMLElement>('#mapgis-cesium-probe-grid')
const layerCount = document.querySelector<HTMLElement>('#mapgis-cesium-probe-layer-count')
const featureCount = document.querySelector<HTMLElement>('#mapgis-cesium-probe-feature-count')
const updateButton = document.querySelector<HTMLButtonElement>('#mapgis-cesium-probe-update')

function setStatus(message: string, tone: 'ok' | 'warn' | 'error' = 'ok') {
  if (!pageStatus) return
  pageStatus.textContent = message
  pageStatus.dataset.tone = tone
}

function createProbeBasemap(tokenKey: 'tk', tokenValue: string | null) {
  const config = resolveMapGisWebClientConfig(import.meta.env)
  const spatialReference = new SpatialReference({ wkid: config.spatialReferenceWkid })
  const standard = config.basemaps.standard
  const layers = standard.layers.map((layer) => new WMTSLayer({
    id: `mapgis-cesium-probe-${layer.id}`,
    url: layer.url,
    tokenKey,
    tokenValue: tokenValue ?? undefined,
    visible: true,
  }))
  return new Basemap({
    id: 'mapgis-cesium-probe-standard-basemap',
    baseLayers: new Collection(layers),
    spatialReference,
  })
}

function createSdk(sceneView: MapGisCesiumProbeSdk['SceneView']): MapGisCesiumProbeSdk {
  return {
    Map: MapGisMap,
    SceneView: sceneView,
    Feature,
    GraphicsLayer,
    Point,
    Polygon,
    MultiPolygon,
    SpatialReference,
    Color,
    ColorMaterial,
    ExtrudeSymbol3DLayer,
    PolygonSymbol3D,
    ViewEventType,
  } as unknown as MapGisCesiumProbeSdk
}

async function loadRealGridSample() {
  const result = await dataAdapter.loadRiskScene({
    year: 2025,
    quarter: 3,
    regionId: 'guangzhou',
  })
  if (result.status !== 'ready') {
    throw new Error(`RiskScenePageVM 加载失败：${result.message ?? result.status}`)
  }
  const collection = createFormalSceneGridCollection(result.data)
  return {
    ...collection,
    features: collection.features.slice(0, 8),
  }
}

function sampleCenter(collection: Awaited<ReturnType<typeof loadRealGridSample>>): [number, number] {
  const coordinates = collection.features.flatMap((feature) => {
    if (feature.geometry.type === 'Polygon') return feature.geometry.coordinates[0] ?? []
    return feature.geometry.coordinates[0]?.[0] ?? []
  })
  const validCoordinates = coordinates.filter(([longitude, latitude]) => (
    Number.isFinite(longitude) && Number.isFinite(latitude)
  ))
  if (validCoordinates.length === 0) return [113.275, 23.125]
  const sum = validCoordinates.reduce(
    ([longitudeSum, latitudeSum], [longitude, latitude]) => [longitudeSum + longitude, latitudeSum + latitude],
    [0, 0],
  )
  return [sum[0] / validCoordinates.length, sum[1] / validCoordinates.length]
}

async function bootstrap() {
  const pluginModule = await import('@mapgis/webclient-cesium-plugin') as unknown as CesiumPluginModule
  const config = resolveMapGisWebClientConfig(import.meta.env)
  const basemap = createProbeBasemap(config.tokenKey, config.tokenValue)
  const gridCollection = await loadRealGridSample()
  const center = sampleCenter(gridCollection)
  const sdk = createSdk(pluginModule.SceneView)
  let runtime: MapGisCesiumProbeRuntime | null = null

  runtime = createMapGisCesiumProbeRuntime({
    sdk,
    viewId: 'mapgis-cesium-probe-view',
    gridCollection,
    mapOptions: { basemap },
    mountWhenLoaded: true,
    onGridSelect: (gridId) => {
      if (selectedGrid) selectedGrid.textContent = gridId
      setStatus(`MapGIS SceneView hitTest 命中风险网格：${gridId}`)
    },
  })

  await runtime.ready
  layerCount && (layerCount.textContent = '1 Map / 1 SceneView / 1 GraphicsLayer')
  featureCount && (featureCount.textContent = String(gridCollection.features.length))
  setStatus(config.tokenValue
    ? 'MapGIS 三维探针已创建；WMTS 已按现有配置挂载。可用鼠标右键或中键倾斜场景。'
    : 'MapGIS 三维探针已创建；未配置 WMTS token，底图请求可能失败。可用鼠标右键或中键倾斜场景。',
    config.tokenValue ? 'ok' : 'warn')

  await runtime.view.goTo?.({ center, zoom: 13 }, { animate: false })

  let expanded = false
  updateButton?.addEventListener('click', () => {
    if (!runtime) return
    expanded = !expanded
    const nextCollection = {
      ...gridCollection,
      features: expanded ? gridCollection.features : gridCollection.features.slice(0, 3),
    }
    runtime.update(nextCollection)
    if (featureCount) featureCount.textContent = String(nextCollection.features.length)
    setStatus(`同一 GraphicsLayer 已更新为 ${nextCollection.features.length} 个真实网格。`)
  })

  window.addEventListener('beforeunload', () => runtime?.destroy(), { once: true })
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  setStatus(`三维探针启动失败：${message}`, 'error')
})
