/** Generic diagram document. No HDL, no Vue, no DOM. */

/** Current on-disk schema. Parsed v1 documents are upgraded in memory and serialize as v2. */
export const SCHEMA_VERSION = 2 as const

export const SUPPORTED_DIAGRAM_SCHEMA_VERSIONS = [1, 2] as const

export type Point = { x: number; y: number }

/** A corner the automatic router must keep. Absent means the point may move. */
export type Waypoint = Point & { fixed?: boolean }

/**
 * Optional instance presentation overrides (P3). Absent object ⇒ application defaults.
 * `fillTransparent: true` is an explicit no-fill, distinct from omitting `fill`.
 */
/** A2-P6b — logical paint tier (not electrical hierarchy). Omitted ≡ `normal`. */
export type RenderLayer = 'background' | 'normal' | 'foreground'

/** A2-P6 — functional blocks may have ports; decorative blocks must not. Omitted ≡ `functional`. */
export type DiagramRole = 'functional' | 'decorative'

/** A2-P6c — instance stroke outline pattern (body only). */
export type StrokePattern = 'solid' | 'dashed' | 'dotted' | 'none'

export type BlockStyle = {
  /** CSS colour for closed body shapes / plain-block background. */
  fill?: string
  /** When true, body has no fill (grid may show through). */
  fillTransparent?: boolean
  /** A2-P6c — 0…1; affects fill only (not text or stroke). */
  fillOpacity?: number
  /** CSS colour for plain-block border or closed-shape stroke. */
  stroke?: string
  /** A2-P6c — 0…1; border / body stroke only. */
  strokeOpacity?: number
  /** A2-P6c — diagram px; SVG `stroke-width` with non-scaling stroke. */
  strokeWidth?: number
  /** A2-P6c — `none` hides body stroke independently of fill. */
  strokePattern?: StrokePattern
  /** CSS colour for P2 display text. */
  text?: string
}

export type Block = {
  id: string
  name: string
  x: number
  y: number
  width: number
  height: number
  /** Set when this block is an instance of a symbol. */
  symbolId?: string
  /** Id of a ComponentDefinition, when this block is an instance of one. A sheet may store it without a project. */
  componentId?: string
  /**
   * Symbol pin ids this instance does not show.
   * The symbol definition and every other instance keep those pins.
   */
  suppressedPins?: string[]
  parameters?: Record<string, string>
  /**
   * When false, the instance name is not drawn on the sheet.
   * Omitted or true keeps today’s appearance. Logical `name` is unchanged (P1).
   */
  showName?: boolean
  /**
   * When false, port name glyphs are not drawn (marks stay).
   * Omitted or true keeps today’s appearance. Port identity is unchanged (P1).
   */
  showPortNames?: boolean
  /**
   * Optional centred multiline caption inside the instance box (P2).
   * Independent of logical `name`. Omitted = no display text (pre-P2 appearance).
   */
  displayText?: string
  /**
   * When false, `displayText` is not drawn. Omitted or true shows it when set (P2).
   */
  showDisplayText?: boolean
  /**
   * Offset of the P2 display-text group from the block centre, in diagram units (P3a).
   * Omitted or `{ x: 0, y: 0 }` means automatic centring.
   */
  displayTextOffset?: Point
  /**
   * Offset of the instance name from its default anchor, in diagram units (A2-P7b).
   * Symbol instances: anchor at top-left above the box (`left: 0`, `top: -16px`).
   * Plain boxes: anchor at block centre. Omitted or zero = default placement.
   */
  nameOffset?: Point
  /**
   * How to interpret `displayText` for the centred caption (A2-P3a).
   * Omitted ≡ plain. LaTeX applies only when `displayText` is set.
   */
  textFormat?: 'plain' | 'latex' | 'markdown'
  /**
   * Caption font size in diagram px (A2-P5a). Omitted ≡ 12 for layout.
   * Independent of viewport zoom.
   */
  fontSize?: number
  /** Line alignment inside the caption group (A2-P5a). Omitted uses format-specific default. */
  textAlign?: 'left' | 'center' | 'right'
  /** Instance-level appearance overrides (P3). Does not alter the symbol library. */
  style?: BlockStyle
  /** A2-P6b — paint order tier. Wires/labels stay in the world SVG above Vue Flow blocks. */
  renderLayer?: RenderLayer
  /** Order within `renderLayer`. Omitted ≡ 0. Tie-break: document position. */
  stackOrder?: number
  /** A2-P6 — decorative instances must not gain ports or connectivity. */
  diagramRole?: DiagramRole
  /** A2-P6d — when true: no drag/resize; pointer pass-through; excluded from marquee. */
  locked?: boolean
}

export type PortSide = 'left' | 'right' | 'top' | 'bottom'

/** Semantic flow / interface direction (A2-P5b). Omitted ≡ inherit symbol or unspecified. */
export type PortDirectionValue = 'in' | 'out' | 'inout'

export type Port = {
  id: string
  blockId: string
  name: string
  side: PortSide
  /** The pin on the symbol definition. Wires cite `id`, which stays when the symbol changes. */
  symbolPortId?: string
  /** Logical component port. No coordinates. Set only by an explicit id binding. */
  interfacePortId?: string
  /**
   * Fraction along `side`. Left and right run from top to bottom.
   * Top and bottom run from left to right.
   * With `placed`, this is the instance's own graphic position.
   * Without it, a bound symbol pin supplies the position and `t` is the fallback.
   */
  t?: number
  /**
   * This instance draws from its own `side` and `t`.
   * The symbol pin, the logical port, and every other instance stay where they are.
   */
  placed?: boolean
  /** Fractions inside the symbol when the pin is free. Absent on a side pin. */
  x?: number
  y?: number
  /**
   * Instance override of a guided symbol pin’s normalised parameter `u` (A2-P1).
   * Absent ⇒ use the definition’s `u`. Does not rewrite the library definition.
   */
  guideU?: number
  /**
   * Instance override of symbol pin direction (A2-P5b).
   * Absent ⇒ use the symbol pin’s `direction`, if any.
   */
  direction?: PortDirectionValue
}

/** A drawing primitive owned by a symbol. Coordinates are inside the symbol, not on the sheet. */
export type SymbolShape =
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx?: number }
  | { kind: 'ellipse'; x: number; y: number; width: number; height: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'polygon'; points: Point[] }
  | { kind: 'text'; x: number; y: number; text: string }
  | { kind: 'image'; assetId: string; x: number; y: number; width: number; height: number; lockAspect?: boolean }

/**
 * Symbol-local port guide (A2-P1). Invisible; constrains guided pin placement.
 * Ellipse covers circles (`rx === ry`). Polyline guides are reserved for later.
 */
export type SymbolGuide = {
  id: string
  kind: 'ellipse'
  /** Centre and radii in symbol-local units. */
  cx: number
  cy: number
  rx: number
  ry: number
}

export type SymbolPort = {
  id: string
  name: string
  side: PortSide
  /**
   * Fraction along the side, from 0 to 1.
   * Left and right: top to bottom. Top and bottom: left to right.
   * Kept for side-based pins and as a fallback hint for label layout.
   */
  t: number
  /** Fractions of the symbol width and height. Set only for a free pin. */
  x?: number
  y?: number
  /**
   * When set, the pin rides the named guide; position is derived from `u` (A2-P1).
   * Free `x`/`y` and side/`t` anchors are ignored for geometry while guided.
   */
  guideId?: string
  /**
   * Normalised guide parameter in [0, 1). For ellipses, φ = 2πu
   * (u=0 right, 0.25 bottom, 0.5 left, 0.75 top in screen coordinates).
   */
  u?: number
  /**
   * Derived graphical lead (not a net). `radial` connects this pin to `leadGuideId`
   * using the same `u` when both guides are concentric ellipses.
   */
  lead?: 'none' | 'radial'
  /** Inner contour guide for `lead: 'radial'`. */
  leadGuideId?: string
  /** Default semantic direction for instantiated ports (A2-P5b). Omitted ≡ unspecified. */
  direction?: PortDirectionValue
}

export type ImageMime = 'image/svg+xml' | 'image/png' | 'image/jpeg' | 'image/webp'

/** One embedded picture. Several shapes may cite the same id. */
export type ImageAsset = {
  id: string
  name: string
  mime: ImageMime
  /** Base64 of the file bytes. Not a URL and not a file path. */
  data: string
  width: number | null
  height: number | null
  checksum: string
  origin?: string
  license?: string
}

export type SymbolLabel = {
  id: string
  text: string
  x: number
  y: number
}

/** Shared picture and pins. It has no position on the sheet. */
export type SymbolDefinition = {
  id: string
  name: string
  width: number
  height: number
  ports: SymbolPort[]
  shapes: SymbolShape[]
  labels: SymbolLabel[]
  /** Optional port guides (A2-P1). Omitted on legacy symbols. */
  guides?: SymbolGuide[]
  /** Set when the definition was copied from a library. Later library edits do not follow this copy. */
  libraryId?: string
  libraryVersion?: number
  categoryId?: string
  /** Revision of this stored definition. Missing on older documents. It does not decide equality. */
  revision?: number
  /** Content fingerprint recorded at the last explicit stamp. A comparison still reads the picture and the pins. */
  bodyChecksum?: string
  /**
   * Instance resize policy hook (P5d). `preserve` forces equal width and height on the sheet block.
   * Reserved for a future general resize-policy model (`free`, `fixedSize`, …).
   */
  resizeAspect?: 'preserve'
  /**
   * Port ownership on the sheet (P5d-Fix3).
   * `instance` — add/move/remove extra ports on each block without mutating this definition.
   * `shared` or omitted — definition pins propagate via `applySymbol` (legacy default).
   */
  portPolicy?: 'instance' | 'shared'
  /**
   * Default instance presentation when placing from this symbol (L1a-Fix1).
   * Geometry lives on shapes; fill, caption, and visibility live here.
   */
  instanceDefaults?: SymbolInstanceDefaults
}

/** Reusable block presentation stored on a symbol definition (not sheet position or connectivity). */
export type SymbolInstanceDefaults = Partial<
  Pick<
    Block,
    | 'style'
    | 'showName'
    | 'showPortNames'
    | 'displayText'
    | 'showDisplayText'
    | 'displayTextOffset'
    | 'textFormat'
    | 'fontSize'
    | 'textAlign'
  >
>

/** Electrical identity. Coordinates do not belong here. */
export type Net = {
  id: string
  name: string
  signal?: Record<string, unknown>
}

export type Endpoint =
  | { kind: 'port'; portId: string }
  | { kind: 'free'; x: number; y: number }
  | { kind: 'junction'; junctionId: string }

/** A branch point. It belongs to one net and has a position. The net does not. */
export type Junction = {
  id: string
  netId: string
  x: number
  y: number
}

/** One drawn polyline. Several segments may share a net. */
export type Segment = {
  id: string
  netId: string
  points: Waypoint[]
  start: Endpoint
  end: Endpoint
  /** manual is kept as drawn. auto may be replaced by the local router. */
  routed: 'manual' | 'auto'
  /**
   * Arrowhead override (A2-P5c). Omitted or `inherit` uses the diagram default.
   * Manual start/end follow geometric point order, not signal flow.
   */
  arrowheads?: 'inherit' | 'none' | 'automatic' | 'start' | 'end' | 'both'
}

export type LabelAnchor =
  | {
      kind: 'segment'
      segmentId: string
      edge: number
      distance: number
      /**
       * Legacy signed normal offset from the on-wire attachment (pre-P5a).
       * Used for drawing only when `shift` is absent — preserves old documents exactly.
       */
      offset: number
      /**
       * Free 2D offset from the on-wire attachment in diagram units (P5a).
       * When present, drawing uses attachment(edge, distance) + shift and ignores `offset`.
       * Omit ≡ legacy-offset drawing.
       */
      shift?: Point
    }
  | { kind: 'free'; x: number; y: number }

export type Label = {
  id: string
  text: string
  /**
   * name: the drawing shows the net name (or `displayText` when set — A2-P2).
   * note: the drawing shows `text`.
   * A missing role on a segment anchor is a name label, so older files keep their meaning.
   */
  role?: 'name' | 'note'
  /**
   * Optional per-label display override for name-role labels (A2-P2).
   * When set (non-empty after trim), the drawing shows this string instead of `Net.name`.
   * Omitted = inherit the logical net name. Empty / whitespace is normalized to omitted.
   * Does not rename nets or change connectivity. Independent of `visible` and position.
   */
  displayText?: string
  /**
   * How to interpret `displayText` for name-role custom labels (A2-P3).
   * Omitted or `'plain'` → literal text. `'latex'` → MathJax SVG from the source (no $ delimiters).
   * Inherited net-name labels are always plain. Persist source + format only — never generated SVG.
   */
  textFormat?: 'plain' | 'latex' | 'markdown'
  /** Optional drawing size in CSS px. Omit for the stage default (~13px). */
  fontSize?: number
  /** Horizontal alignment of the label text group at its anchor (A2-P5a). Omitted ≡ left. */
  textAlign?: 'left' | 'center' | 'right'
  /**
   * When false, the label is not painted. Omitted or true keeps today’s appearance.
   * Net name and identity are unchanged (P1).
   */
  visible?: boolean
  anchor: LabelAnchor
}

export type Stroke = {
  id: string
  points: Array<Point & { pressure: number }>
  color: string
  size: number
  /** UA1c.1 — ink silhouette opacity; omitted ≡ 1. */
  opacity?: number
  locked?: boolean
}

/** UA1c.3a — built-in path endpoint marker shapes (open paths only). */
export type PathMarkerShapeId =
  | 'arrowFilled'
  | 'arrowOpen'
  | 'circle'
  | 'circleFilled'
  | 'square'
  | 'squareFilled'
  | 'diamond'
  | 'diamondFilled'
  | 'bar'
  | 'barDouble'

export type PathMarkerSizeMode = 'strokeRelative' | 'absolute'

/** Path-bound marker at one endpoint. Omitted parent field ≡ no marker. */
export type PathMarkerInstance = {
  shape: PathMarkerShapeId
  /**
   * strokeRelative: SVG markerWidth/Height in stroke-width units (default catalog size when omitted).
   * absolute: markerWidth/Height in diagram/user units (`userSpaceOnUse`).
   */
  size?: number
  sizeMode?: PathMarkerSizeMode
}

/** UA1b — decorative sheet path (no electrical semantics). */
export type GraphicPathStyle = {
  stroke?: string
  strokeWidth?: number
  strokeOpacity?: number
  /** When true, closed paths have no fill (default for new/legacy paths). */
  fillTransparent?: boolean
  fill?: string
  fillOpacity?: number
  /** Centreline pattern (UA1c.2). Omitted ≡ solid. */
  strokePattern?: StrokePattern
  /** UA1c.3a — open paths only; independent start/end. */
  markerStart?: PathMarkerInstance
  markerEnd?: PathMarkerInstance
}

export type GraphicPath = {
  id: string
  /** World placement origin; local vertices are relative to this point. */
  x: number
  y: number
  points: Point[]
  closed: boolean
  locked?: boolean
  renderLayer?: RenderLayer
  stackOrder?: number
  style?: GraphicPathStyle
}

/** Per-document presentation (A2-P5c). Not editor preferences. */
export type DiagramPresentation = {
  /** Default wire arrowhead mode. Omitted ≡ none (legacy appearance). */
  arrowheadDefault?: 'none' | 'automatic'
  /** A2-P7a — filled port marker visibility. Omitted ≡ always (legacy). */
  portMarkerVisibility?: 'always' | 'interactive' | 'hidden'
}

/** A group is a set of block ids. It has no geometry of its own. */
export type BlockGroup = {
  id: string
  name: string
  blockIds: string[]
}

export type DiagramDocument = {
  schemaVersion: typeof SCHEMA_VERSION
  id: string
  blocks: Block[]
  symbols: SymbolDefinition[]
  assets: ImageAsset[]
  ports: Port[]
  nets: Net[]
  junctions: Junction[]
  segments: Segment[]
  labels: Label[]
  strokes: Stroke[]
  graphicPaths: GraphicPath[]
  groups: BlockGroup[]
  /** Sheet-level presentation (A2-P5c arrowhead default, etc.). */
  presentation?: DiagramPresentation
  extensions: Record<string, unknown>
  /** Unknown top-level fields, preserved across save and load. */
  extra: Record<string, unknown>
}

const KNOWN_KEYS = new Set([
  'schemaVersion',
  'id',
  'blocks',
  'symbols',
  'assets',
  'ports',
  'nets',
  'junctions',
  'segments',
  'labels',
  'strokes',
  'graphicPaths',
  'groups',
  'presentation',
  'extensions',
])

export function createId(prefix: string): string {
  const bytes = crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  return `${prefix}_${bytes}`
}

export function serialize(doc: DiagramDocument): string {
  const body: Record<string, unknown> = {
    schemaVersion: doc.schemaVersion,
    id: doc.id,
    blocks: doc.blocks,
    symbols: doc.symbols,
    assets: doc.assets,
    ports: doc.ports,
    nets: doc.nets,
    junctions: doc.junctions,
    segments: doc.segments,
    labels: doc.labels,
    strokes: doc.strokes,
    graphicPaths: doc.graphicPaths,
    groups: doc.groups,
    ...(doc.presentation && Object.keys(doc.presentation).length > 0 ? { presentation: doc.presentation } : {}),
    extensions: doc.extensions,
    ...doc.extra,
  }
  return JSON.stringify(body)
}

export function parseDocument(text: string): DiagramDocument {
  const raw = JSON.parse(text) as Record<string, unknown>
  const rawVersion = raw.schemaVersion
  if (rawVersion !== 1 && rawVersion !== 2) {
    throw new Error('Unsupported diagram schema.')
  }
  if (typeof raw.id !== 'string') throw new Error('Diagram id is missing.')
  const extensions = isRecord(raw.extensions) ? { ...raw.extensions } : {}
  const extra: Record<string, unknown> = {}
  for (const key of Object.keys(raw)) {
    if (!KNOWN_KEYS.has(key)) extra[key] = raw[key]
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id as string,
    blocks: asArray<Block>(raw.blocks),
    symbols: asArray<SymbolDefinition>(raw.symbols),
    assets: asArray<ImageAsset>(raw.assets),
    ports: asArray<Port>(raw.ports),
    nets: asArray<Net>(raw.nets),
    junctions: asArray<Junction>(raw.junctions),
    segments: asArray<Segment>(raw.segments).map(normalizeSegment),
    labels: asArray<Label>(raw.labels),
    strokes: asArray<Stroke>(raw.strokes),
    graphicPaths: asArray<GraphicPath>(raw.graphicPaths),
    groups: asArray<BlockGroup>(raw.groups),
    presentation: isRecord(raw.presentation) ? (raw.presentation as DiagramPresentation) : undefined,
    extensions,
    extra,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

function normalizeSegment(segment: Segment): Segment {
  return { ...segment, routed: segment.routed === 'auto' ? 'auto' : 'manual' }
}
