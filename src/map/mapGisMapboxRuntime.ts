import type { RuntimeBounds } from './mapGisRiskRuntimeModel'

export interface MapGisRuntimeMapEvent {
  point?: unknown
  features?: Array<{ properties?: Record<string, unknown> }>
  error?: unknown
}

export type MapGisRuntimeEventHandler = (event?: MapGisRuntimeMapEvent) => void

export interface MapGisRuntimeGeoJsonSource {
  setData(data: unknown): void
}

export interface MapGisRuntimeControl {}

export interface MapGisRuntimeMap {
  on(event: string, handler: MapGisRuntimeEventHandler): this
  off(event: string, handler: MapGisRuntimeEventHandler): this
  addSource(id: string, source: Record<string, unknown>): void
  getSource(id: string): MapGisRuntimeGeoJsonSource | undefined
  addLayer(layer: Record<string, unknown>): void
  addControl(control: MapGisRuntimeControl, position?: string): void
  setFilter(layerId: string, filter: unknown[]): void
  setLayoutProperty(layerId: string, name: string, value: unknown): void
  setPaintProperty(layerId: string, name: string, value: unknown): void
  queryRenderedFeatures(point: unknown, options: { layers: string[] }): Array<{ properties?: Record<string, unknown> }>
  fitBounds(bounds: RuntimeBounds, options?: Record<string, unknown>): void
  flyTo(options: Record<string, unknown>): void
  easeTo(options: Record<string, unknown>): void
  zoomIn(): void
  zoomOut(): void
  resize(): void
  remove(): void
}

export interface MapGisMapboxRuntime {
  createMap(options: Record<string, unknown>): MapGisRuntimeMap
  createScaleControl(options?: Record<string, unknown>): MapGisRuntimeControl
  createNavigationControl(options?: Record<string, unknown>): MapGisRuntimeControl
}

interface MapConstructor {
  new (options: Record<string, unknown>): MapGisRuntimeMap
}

interface ControlConstructor {
  new (options?: Record<string, unknown>): MapGisRuntimeControl
}

function findMapConstructor(moduleNamespace: unknown): MapConstructor {
  const namespace = moduleNamespace as { default?: unknown; Map?: unknown }
  const defaultExport = namespace.default as { Map?: unknown } | undefined
  const candidate = defaultExport?.Map ?? namespace.Map
  if (typeof candidate !== 'function') {
    throw new Error('MapGIS MapboxGL 模块未导出可用的 Map 构造器')
  }
  return candidate as MapConstructor
}

function findControlConstructor(
  moduleNamespace: unknown,
  exportName: 'ScaleControl' | 'NavigationControl',
): ControlConstructor {
  const namespace = moduleNamespace as Record<string, unknown> & { default?: Record<string, unknown> }
  const candidate = namespace.default?.[exportName] ?? namespace[exportName]
  if (typeof candidate !== 'function') {
    throw new Error(`MapGIS MapboxGL 模块未导出可用的 ${exportName}`)
  }
  return candidate as ControlConstructor
}

/**
 * Runtime只在正式/scene或DEV Probe挂载后按需加载，避免首页首屏承担MapGIS SDK成本。
 */
export async function loadMapGisMapboxRuntime(): Promise<MapGisMapboxRuntime> {
  const [moduleNamespace] = await Promise.all([
    import('@mapgis/mapbox-gl'),
    import('@mapgis/mapbox-gl/dist/mapbox-gl.css'),
  ])
  const MapConstructor = findMapConstructor(moduleNamespace)
  const ScaleControlConstructor = findControlConstructor(moduleNamespace, 'ScaleControl')
  const NavigationControlConstructor = findControlConstructor(moduleNamespace, 'NavigationControl')
  return {
    createMap: (options) => new MapConstructor(options),
    createScaleControl: (options) => new ScaleControlConstructor(options),
    createNavigationControl: (options) => new NavigationControlConstructor(options),
  }
}
