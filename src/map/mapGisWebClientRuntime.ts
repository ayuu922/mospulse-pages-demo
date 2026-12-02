import {
  Basemap,
  Collection,
  Extent,
  Map,
  Point,
  SpatialReference,
  ViewEventType,
  WMTSLayer,
} from '@mapgis/webclient-common'
import type { GeoJSONLayer, GraphicsLayer } from '@mapgis/webclient-common'
import { MapView } from '@mapgis/webclient-mapboxgl-plugin'
import '@mapgis/mapbox-gl/dist/mapbox-gl.css'
import type {
  MapGisWebClientBasemapConfig,
  MapGisWebClientBasemapId,
} from '@/config/mapGisWebClient'

export interface MapGisWebClientExtent {
  xmin: number
  ymin: number
  xmax: number
  ymax: number
}

export type MapGisWebClientOperationalLayer = GeoJSONLayer | GraphicsLayer

export type MapGisWebClientOperationalLayerPlacement = 'preserve' | 'business-bottom'

export interface MapGisWebClientReplacementOptions {
  placement?: MapGisWebClientOperationalLayerPlacement
}

export interface MapGisWebClientCreateOptions {
  viewId: string
  basemaps: Record<MapGisWebClientBasemapId, MapGisWebClientBasemapConfig>
  defaultBasemapId: MapGisWebClientBasemapId
  tokenKey: string
  tokenValue: string | null
  spatialReferenceWkid: number
  resetExtent: MapGisWebClientExtent
  createOperationalLayers?: () => MapGisWebClientOperationalLayer[]
  onMapViewReady?: (view: MapView) => (() => void) | void
}

export interface MapGisWebClientFlyToOptions {
  center?: [number, number]
  zoom?: number
  extent?: MapGisWebClientExtent
}

export interface MapGisWebClientRuntime {
  create(options: MapGisWebClientCreateOptions): void
  destroy(): void
  resize(): void
  flyTo(options: MapGisWebClientFlyToOptions): void
  resetView(extent?: MapGisWebClientExtent): void
  switchBasemap(id: MapGisWebClientBasemapId): void
  replaceOperationalLayer(
    currentLayer: GeoJSONLayer,
    nextLayer: GeoJSONLayer,
    options?: MapGisWebClientReplacementOptions,
  ): void
  replaceOperationalLayers(
    currentLayers: MapGisWebClientOperationalLayer[],
    nextLayers: MapGisWebClientOperationalLayer[],
    options?: MapGisWebClientReplacementOptions,
  ): void
}

export function createMapGisWebClientRuntime(): MapGisWebClientRuntime {
  let view: MapView | null = null
  let map: Map | null = null
  let basemaps: Record<MapGisWebClientBasemapId, Basemap> | null = null
  let spatialReference: SpatialReference | null = null
  let resetExtent: MapGisWebClientExtent | null = null
  let operationalLayerTimer: ReturnType<typeof setTimeout> | null = null
  let mapViewReadyCleanup: (() => void) | null = null
  const pendingLayerViewReorders = new globalThis.Map<
    MapGisWebClientOperationalLayer,
    () => void
  >()

  function cancelPendingLayerViewReorder(layer: MapGisWebClientOperationalLayer) {
    pendingLayerViewReorders.get(layer)?.()
  }

  function scheduleLayerViewReorder(
    layer: MapGisWebClientOperationalLayer,
    index: number,
  ): boolean {
    const eventTarget = layer as unknown as {
      on?: (
        event: string,
        handler: () => void,
      ) => { remove?: () => void } | void
      off?: (event: string, handler: () => void) => void
    }
    if (typeof eventTarget.on !== 'function') return false

    cancelPendingLayerViewReorder(layer)
    let active = true
    let eventHandle: { remove?: () => void } | void
    let reorderTimer: ReturnType<typeof setTimeout> | null = null
    const detachLayerViewCreatedListener = () => {
      eventHandle?.remove?.()
      eventTarget.off?.('layerview-created', handler)
    }
    const handler = () => {
      if (!active) return
      detachLayerViewCreatedListener()
      // MapGIS 会先派发 layerview-created，再把新 LayerView 插入 view.layerViews。
      // 延迟到下一任务提交 reorder，避免集合已有 layer 但视觉 LayerView 尚未入列时丢失排序。
      reorderTimer = setTimeout(() => {
        reorderTimer = null
        if (!active) return
        try {
          if (map) {
            const currentIndex = map.layers.indexOf(layer)
            if (currentIndex >= 0) {
              // 新层已按目标索引插入 Map.layers；此时直接 reorder 到同一索引会被
              // Collection 判定为 no-op，无法通知刚入列的 LayerView。先移动到相邻
              // 索引再回到目标索引，显式提交真实视觉顺序。
              if (currentIndex === index && map.layers.length > 1) {
                const adjacentIndex = index < map.layers.length - 1 ? index + 1 : index - 1
                map.reorder(layer, adjacentIndex)
              }
              map.reorder(layer, index)
            }
          }
        } finally {
          cleanup()
        }
      }, 0)
    }
    const cleanup = () => {
      if (!active) return
      active = false
      if (reorderTimer !== null) clearTimeout(reorderTimer)
      reorderTimer = null
      detachLayerViewCreatedListener()
      if (pendingLayerViewReorders.get(layer) === cleanup) {
        pendingLayerViewReorders.delete(layer)
      }
    }

    pendingLayerViewReorders.set(layer, cleanup)
    try {
      eventHandle = eventTarget.on('layerview-created', handler)
    } catch (reason) {
      cleanup()
      throw reason
    }
    return true
  }

  function toExtent(extent: MapGisWebClientExtent) {
    if (!spatialReference) throw new Error('MapGIS MapView 尚未创建')
    return new Extent({ ...extent, spatialReference })
  }

  function replaceOperationalLayers(
    currentLayers: MapGisWebClientOperationalLayer[],
    nextLayers: MapGisWebClientOperationalLayer[],
    options: MapGisWebClientReplacementOptions = {},
  ): void {
    if (!map) throw new Error('MapGIS Map 尚未创建')
    if (currentLayers.length === 0 || currentLayers.length !== nextLayers.length) {
      throw new Error('MapGIS 业务图层替换组大小不一致')
    }

    const currentIndices = currentLayers.map(layer => map!.layers.indexOf(layer))
    if (currentIndices.some(index => index < 0)) {
      throw new Error('MapGIS 业务图层不在当前地图中')
    }

    const targetIndices = options.placement === 'business-bottom'
      ? nextLayers.map((_, index) => index)
      : currentIndices
    const addedLayers: MapGisWebClientOperationalLayer[] = []
    try {
      nextLayers.forEach((layer, index) => {
        cancelPendingLayerViewReorder(layer)
        const shouldWaitForLayerView = scheduleLayerViewReorder(layer, targetIndices[index]!)
        map!.add(layer, targetIndices[index]!)
        addedLayers.push(layer)
        if (!shouldWaitForLayerView) {
          map!.reorder(layer, targetIndices[index]!)
        }
      })
    } catch (reason) {
      nextLayers.forEach(layer => cancelPendingLayerViewReorder(layer))
      for (const layer of [...addedLayers].reverse()) {
        cancelPendingLayerViewReorder(layer)
        try {
          map!.remove(layer)
        } catch {
          // 保留原始加入错误，由调用方清理仍未挂载的 next 图层。
        }
      }
      throw reason
    }

    const removedLayers: MapGisWebClientOperationalLayer[] = []
    try {
      currentLayers.forEach((layer) => {
        cancelPendingLayerViewReorder(layer)
        map!.remove(layer)
        removedLayers.push(layer)
      })
    } catch (reason) {
      for (const layer of [...addedLayers].reverse()) {
        cancelPendingLayerViewReorder(layer)
        try {
          map!.remove(layer)
        } catch {
          // 保留原始移除错误。
        }
      }
      removedLayers.forEach((layer, index) => {
        try {
          map!.add(layer, currentIndices[index]!)
        } catch {
          // MapGIS 可能仍在异步释放旧 source；调用方继续保留业务引用并报告错误。
        }
      })
      throw reason
    }

    removedLayers.forEach(layer => layer.destroy?.())
  }

  return {
    create(options) {
      if (view) throw new Error('MapGIS MapView 已创建')
      if (!options.tokenValue) {
        throw new Error('VITE_MAPGIS_BASEMAP_TOKEN 未配置，无法加载 MapGIS WMTS 底图')
      }

      const runtimeSpatialReference = new SpatialReference({ wkid: options.spatialReferenceWkid })
      spatialReference = runtimeSpatialReference
      resetExtent = options.resetExtent
      const createBasemap = (config: MapGisWebClientBasemapConfig) => new Basemap({
        id: `mosquito-risk-${config.id}-basemap`,
        baseLayers: new Collection(config.layers.map((layer) => new WMTSLayer({
          id: layer.id,
          url: layer.url,
          tokenKey: options.tokenKey,
          tokenValue: options.tokenValue ?? undefined,
          visible: true,
        }))),
        spatialReference: runtimeSpatialReference,
      })
      basemaps = {
        standard: createBasemap(options.basemaps.standard),
        imagery: createBasemap(options.basemaps.imagery),
      }
      map = new Map({ basemap: basemaps[options.defaultBasemapId] })
      view = new MapView({
        viewId: options.viewId,
        map,
        center: new Point({ coordinates: [113.275, 23.125], spatialReference: runtimeSpatialReference }),
        zoom: 8,
      })
      if (options.createOperationalLayers) {
        const runtimeMap = map
        view.on(ViewEventType.loaded, () => {
          operationalLayerTimer = setTimeout(() => {
            operationalLayerTimer = null
            if (map !== runtimeMap) return
            options.createOperationalLayers?.().forEach(layer => runtimeMap.add(layer))
            if (!view) return
            mapViewReadyCleanup = options.onMapViewReady?.(view) ?? null
          }, 0)
        })
      }
    },

    destroy() {
      if (operationalLayerTimer !== null) clearTimeout(operationalLayerTimer)
      operationalLayerTimer = null
      for (const cleanup of pendingLayerViewReorders.values()) cleanup()
      pendingLayerViewReorders.clear()
      mapViewReadyCleanup?.()
      mapViewReadyCleanup = null
      view?.destroy()
      view = null
      map = null
      basemaps = null
      spatialReference = null
      resetExtent = null
    },

    resize() {
      view?.innerView?.resize?.()
    },

    flyTo(options) {
      if (!view) return
      view.flyTo({
        ...(options.center ? { center: options.center } : {}),
        ...(options.zoom === undefined ? {} : { zoom: options.zoom }),
        ...(options.extent ? { extent: toExtent(options.extent) } : {}),
      })
    },

    resetView(extent) {
      if (extent) resetExtent = extent
      if (!view || !resetExtent) return
      view.flyTo({ extent: toExtent(resetExtent) })
    },

    switchBasemap(id) {
      if (!map || !basemaps) return
      // 底图仅替换同一 Map 的空间背景；MapView、相机和业务状态均保持原引用。
      map.basemap = basemaps[id]
    },

    replaceOperationalLayer(currentLayer, nextLayer, options) {
      replaceOperationalLayers([currentLayer], [nextLayer], options)
    },

    replaceOperationalLayers(currentLayers, nextLayers, options) {
      replaceOperationalLayers(currentLayers, nextLayers, options)
    },
  }
}
