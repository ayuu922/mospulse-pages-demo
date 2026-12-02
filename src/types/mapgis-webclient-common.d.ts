declare module '@mapgis/webclient-common' {
  interface MapGisLayer {
    id?: string
    visible: boolean
    destroy?: () => unknown
    on?: (event: string, handler: (event?: unknown) => void) => { remove?: () => void } | void
    off?: (event: string, handler: (event?: unknown) => void) => void
  }

  interface GeoJsonLayerOptions {
    id?: string
    url: object | string
    visible?: boolean
    opacity?: number
    extent?: ExtentOptions
    renderer?: SimpleRenderer | UniqueValueRenderer | ClassBreakRenderer
  }

  interface GraphicsLayerOptions {
    id?: string
    graphics?: Feature[]
    visible?: boolean
    opacity?: number
  }

  interface PointOptions {
    coordinates: [number, number]
    spatialReference?: SpatialReference
  }

  interface PolygonOptions {
    coordinates: number[][][]
    spatialReference?: SpatialReference
  }

  interface FeatureOptions {
    id?: string
    geometry: Point | Polygon
    attributes?: Record<string, unknown>
    symbol?: TextSymbol | SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
  }

  interface TextSymbolOptions {
    text: string
    color?: Color
    font?: Font
    haloColor?: Color
    haloSize?: number
  }

  interface FontOptions {
    family?: string
    size?: number
    style?: string
    weight?: string
  }

  interface SpatialReferenceOptions {
    wkid: string | number
  }

  interface SimpleRendererOptions {
    symbol: SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
  }

  interface UniqueValueInfo {
    value: string | number
    label?: string
    symbol: SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
  }

  interface UniqueValueRendererOptions {
    field: string
    defaultSymbol?: SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
    uniqueValueInfos: UniqueValueInfo[]
  }

  interface ClassBreakInfo {
    minValue: number
    maxValue: number
    label?: string
    symbol: SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
  }

  interface ClassBreakRendererOptions {
    field: string
    defaultSymbol?: SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
    classBreakInfos: ClassBreakInfo[]
  }

  interface ExtentOptions {
    xmin: number
    ymin: number
    xmax: number
    ymax: number
    spatialReference?: SpatialReference
  }

  interface WebTileLayerOptions {
    id?: string
    url: string
    spatialReference?: SpatialReference
    visible?: boolean
    opacity?: number
  }

  interface WmtsLayerOptions {
    id?: string
    url: string
    tokenKey?: string
    tokenValue?: string
    visible?: boolean
    opacity?: number
  }

  interface BasemapOptions {
    id?: string
    baseLayers: Collection
    spatialReference?: SpatialReference
  }

  export class Collection<T = unknown> {
    constructor(items?: T[])
    length: number
    add(item: T, index?: number): void
    remove(item: T): void
    reorder(item: T, index: number): void
    indexOf(item: T, fromIndex?: number): number
    getItemAt(index: number): T
    toArray(): T[]
  }

  export class Basemap {
    constructor(options: BasemapOptions)
  }

  export class WebTileLayer implements MapGisLayer {
    constructor(options: WebTileLayerOptions)
    id?: string
    visible: boolean
    opacity: number
  }

  export class WMTSLayer implements MapGisLayer {
    constructor(options: WmtsLayerOptions)
    id?: string
    visible: boolean
    opacity: number
    loaded: boolean
    loadStatus: string
    loadError: unknown
    load(): Promise<WMTSLayer>
  }

  interface SimpleFillSymbolOptions {
    color?: Color | string
    style?: string
    outline?: SimpleLineSymbol
  }

  interface SimpleLineSymbolOptions {
    color?: Color | string
    width?: number
  }

  interface SimpleMarkerSymbolOptions {
    color?: Color | string
    outline?: SimpleLineSymbol
    size?: number
    style?: string
    angle?: number
    xoffset?: number
    yoffset?: number
    path?: string
  }

  export class Map {
    constructor(options?: Record<string, unknown>)
    basemap: Basemap
    layers: Collection<MapGisLayer>
    add(layer: MapGisLayer, index?: number): void
    remove(layer: MapGisLayer): void
    reorder(layer: MapGisLayer, index: number): void
  }

  export class GeoJSONLayer implements MapGisLayer {
    constructor(options: GeoJsonLayerOptions)
    id?: string
    url: object | string
    visible: boolean
    loaded: boolean
    loadStatus: string
    loadError: unknown
    geometryType: string
    extent: unknown | null
    opacity: number
    renderer: SimpleRenderer | UniqueValueRenderer | ClassBreakRenderer
    load(): Promise<GeoJSONLayer>
    refresh(): void
    destroy(): unknown
  }

  export class GraphicsLayer implements MapGisLayer {
    constructor(options?: GraphicsLayerOptions)
    id?: string
    visible: boolean
    opacity: number
    add(graphic: Feature): void
    addMany(graphics: Feature[]): void
    removeAll(): void
    destroy?(): unknown
  }

  export class Feature {
    constructor(options: FeatureOptions)
    id?: string
    geometry: Point | Polygon
    attributes?: Record<string, unknown>
    symbol?: TextSymbol | SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
  }

  export class Point {
    constructor(options: PointOptions)
    coordinates: [number, number]
  }

  export class Polygon {
    constructor(options: PolygonOptions)
    coordinates: number[][][]
  }

  export class GeometryEngine {
    static getLabelPoint(geometry: Polygon): Point | null
  }

  export class SpatialReference {
    constructor(options: SpatialReferenceOptions)
  }

  export class Color {
    constructor(red: number, green: number, blue: number, alpha?: number)
  }

  export class SimpleRenderer {
    constructor(options: SimpleRendererOptions)
    symbol: SimpleFillSymbol | SimpleLineSymbol | SimpleMarkerSymbol
  }

  export class UniqueValueRenderer {
    constructor(options: UniqueValueRendererOptions)
  }

  export class ClassBreakRenderer {
    constructor(options: ClassBreakRendererOptions)
  }

  export class Extent {
    constructor(options: ExtentOptions)
    xmin: number
    ymin: number
    xmax: number
    ymax: number
    spatialReference?: SpatialReference
  }

  export class SimpleFillSymbol {
    constructor(options: SimpleFillSymbolOptions)
  }

  export class SimpleLineSymbol {
    constructor(options: SimpleLineSymbolOptions)
  }

  export class SimpleMarkerSymbol {
    constructor(options: SimpleMarkerSymbolOptions)
  }

  export class TextSymbol {
    constructor(options: TextSymbolOptions)
  }

  export class Font {
    constructor(options?: FontOptions)
  }

  export const ViewEventType: {
    loaded: string
    immediateClick: string
    resize: string
  }

  export const PictureFormat: {
    PNG: 'png'
    JPEG: 'jpeg'
  }

  interface ServerOptions {
    url: string
  }

  interface AddressSearchOptions {
    address: string
    pageSize?: number
  }

  interface PoiSearchOptions {
    keywords: string
    pageSize?: number
  }

  export class AddressServer {
    constructor(options: ServerOptions)
    getGeoCode(options: AddressSearchOptions): Promise<unknown>
  }

  export class PoiServer {
    constructor(options: ServerOptions)
    queryPoi(options: PoiSearchOptions): Promise<unknown>
  }
}
