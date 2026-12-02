declare module '@mapgis/webclient-mapboxgl-plugin' {
  import type { Extent, Map, Point } from '@mapgis/webclient-common'

  interface MapViewOptions {
    viewId: string
    map: Map
    center?: Point
    zoom?: number
    minZoom?: number
    maxZoom?: number
    extensionOptions?: Record<string, unknown>
  }

  interface MapViewFlyToOptions {
    center?: [number, number]
    zoom?: number
    extent?: Extent
  }

  interface MapViewGoToTarget {
    target?: Extent
    center?: Point
    zoom?: number
    scale?: number
  }

  interface MapViewGoToOptions {
    animate?: boolean
    duration?: number
  }

  export interface MapViewPointerEvent {
    x?: number
    y?: number
    mapPoint?: Point
  }

  export interface MapViewHitGraphic {
    id?: string | number
    attributes?: Record<string, unknown>
    properties?: Record<string, unknown>
  }

  export interface MapViewHitTestResult {
    type?: string
    graphic?: MapViewHitGraphic
    layer?: unknown
    mapPoint?: unknown
  }

  interface MapViewScreenshotOptions {
    format?: 'png' | 'jpeg'
    isDownload?: boolean
    download?: boolean
    filename?: string
    width?: number
    height?: number
    x?: number
    y?: number
  }

  interface MapViewScreenshotResult {
    dataUrl?: string
  }

  export class MapView {
    constructor(options: MapViewOptions)
    readonly map: Map
    readonly innerView?: { resize?(): void }
    flyTo(options: MapViewFlyToOptions): void
    goTo(target: MapViewGoToTarget, options?: MapViewGoToOptions): Promise<boolean>
    toMap(screenPoint: { x: number; y: number }): Point | null
    hitTest(screenPoint: { x: number; y: number }): MapViewHitTestResult[]
    takeScreenshot(options?: MapViewScreenshotOptions): Promise<MapViewScreenshotResult>
    on(event: string, handler: (event?: MapViewPointerEvent) => void): this
    off(event: string, handler: (event?: MapViewPointerEvent) => void): this
    destroy(): void
  }

  export { MapView as MapViewMapboxgl }
}
