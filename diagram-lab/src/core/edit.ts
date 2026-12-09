import { isDecorativeBlock } from './arrangement'
import {
  createId,
  type Block,
  type BlockGroup,
  type BlockStyle,
  type DiagramDocument,
  type Endpoint,
  type Junction,
  type Label,
  type Net,
  type GraphicPath,
  type Point,
  type Port,
  type Segment,
  type Stroke,
  type GraphicPathStyle,
} from './document'
import { clampOpacity } from './blockStylePaint'
import { defaultGraphicPathStyleForPath } from './graphicPathDefaults'
import { mergePathMarkerInstance } from './pathMarkers/normalize'
import { DEFAULT_STROKE_COLOR, DEFAULT_STROKE_SIZE } from './strokeInkPaint'
import { pruneSingletonGroups } from './groups'
import {
  capturePortAnchors,
  findSymbolGuide,
  isBlockAttachedStub,
  moveBlock,
  moveBlocksGroup,
  pinLocal,
  pinOnBorder,
  blockGuideUValues,
  pickAvailableGuideUValues,
  portAnchor,
  portAnchorDeltas,
  projectOntoEllipseGuide,
  refreshAll,
  refreshDocumentSegmentsById,
  symbolGuidedPortRing,
  symbolUsesInstancePortPolicy,
  translateAttachedStubsByPortDeltas,
} from './geometry'
import { ensureNetByName, reassignComponents } from './nets'
import { addSymbolPort } from './symbols'
import { DEFAULT_SNAP_SPACING, normalizeSpacing } from './preferences'
import { setInstancePortDirection, type PortDirection } from './portDirection'
import { blockDefaultTextAlign, type TextAlign } from './textTypography'

/** Fixed minimum block edge (P4b) — independent of snap/grid spacing. */
export const MIN_BLOCK_SIZE = 20
/** Fixed duplicate / paste step (P4b) — independent of snap spacing. */
export const DUPLICATE_OFFSET = 20
/** Fixed keyboard nudge step (P4b) — independent of snap spacing for now. */
export const NUDGE_DISTANCE = 20
/**
 * Legacy alias kept at 20 for callers that used GRID as a fixed geometry step
 * (duplicate offset, min size, tests). Prefer MIN_BLOCK_SIZE / DUPLICATE_OFFSET.
 */
export const GRID = MIN_BLOCK_SIZE

export type BlockTemplate = { name: string; width: number; height: number }

/** Plain blocks. They are not HDL symbols. */
export const BLOCK_TEMPLATES: BlockTemplate[] = [
  { name: 'Note', width: 160, height: 80 },
  // A2-P1: multiples of 40 so centred side ports sit on default snap g=20.
  { name: 'Process', width: 200, height: 120 },
  { name: 'Decision', width: 160, height: 120 },
]

export function emptyDocument(): DiagramDocument {
  return {
    schemaVersion: 2,
    id: createId('doc'),
    blocks: [],
    symbols: [],
    assets: [],
    ports: [],
    nets: [],
    junctions: [],
    segments: [],
    labels: [],
    strokes: [],
    graphicPaths: [],
    groups: [],
    extensions: {},
    extra: {},
  }
}

/**
 * Round to the nearest multiple of `spacing` when enabled (P4b).
 * Spacing defaults to 20; callers pass editor `snapSpacing`.
 */
export function snapValue(value: number, enabled: boolean, spacing: number = DEFAULT_SNAP_SPACING): number {
  if (!enabled) return value
  const step = normalizeSpacing(spacing, DEFAULT_SNAP_SPACING)
  return Math.round(value / step) * step
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** Side and fraction for a pointer near one block. The moving edge snaps. */
export function borderPlacement(
  block: { x: number; y: number; width: number; height: number },
  pointer: Point,
  snap: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): { side: Port['side']; t: number } {
  const x = snapValue(pointer.x, snap, spacing)
  const y = snapValue(pointer.y, snap, spacing)
  return pinOnBorder(block.width, block.height, x - block.x, y - block.y)
}

function borderGap(width: number, height: number, x: number, y: number): number {
  const inside = x >= 0 && y >= 0 && x <= width && y <= height
  if (inside) return Math.min(Math.abs(x), Math.abs(width - x), Math.abs(y), Math.abs(height - y))
  const cx = Math.min(width, Math.max(0, x))
  const cy = Math.min(height, Math.max(0, y))
  return Math.hypot(x - cx, y - cy)
}

/** The block edge closest to the pointer, when the pointer is within `radius`. */
export function nearestBlockBorder(
  blocks: Array<Pick<Block, 'id' | 'x' | 'y' | 'width' | 'height'>>,
  pointer: Point,
  snap: boolean,
  radius: number,
  spacing: number = DEFAULT_SNAP_SPACING,
): { blockId: string; side: Port['side']; t: number; x: number; y: number } | null {
  let best: { blockId: string; side: Port['side']; t: number; x: number; y: number; gap: number } | null = null
  for (const block of blocks) {
    const gap = borderGap(block.width, block.height, pointer.x - block.x, pointer.y - block.y)
    if (gap > radius || (best !== null && gap >= best.gap)) continue
    const placed = borderPlacement(block, pointer, snap, spacing)
    const local = pinLocal(block.width, block.height, placed.side, placed.t)
    best = { blockId: block.id, side: placed.side, t: placed.t, x: block.x + local.x, y: block.y + local.y, gap }
  }
  if (!best) return null
  return { blockId: best.blockId, side: best.side, t: best.t, x: best.x, y: best.y }
}

/** Graphic position of one instance port. The symbol definition is not written. */
export function placePort(doc: DiagramDocument, portId: string, side: Port['side'], t: number): void {
  const port = doc.ports.find((item) => item.id === portId)
  if (!port) return
  const before = capturePortAnchors(doc, port.blockId)
  port.side = side
  port.t = clampUnit(t)
  port.placed = true
  delete port.x
  delete port.y
  delete port.guideU
  // Attached Port↔Free stubs follow this port’s actual Δ (S4); other stubs stay put.
  translateAttachedStubsByPortDeltas(doc, portAnchorDeltas(doc, before))
  refreshAll(doc)
}

/**
 * Move a guided symbol pin along its guide (A2-P1).
 * Stores an instance `guideU` override; does not rewrite the symbol definition.
 * Guide constraints win over grid snapping (caller passes already-projected u).
 */
export function placeGuidedPort(doc: DiagramDocument, portId: string, u: number): boolean {
  const port = doc.ports.find((item) => item.id === portId)
  if (!port) return false
  const before = capturePortAnchors(doc, port.blockId)
  const wrapped = ((u % 1) + 1) % 1
  port.guideU = wrapped
  delete port.placed
  delete port.x
  delete port.y
  translateAttachedStubsByPortDeltas(doc, portAnchorDeltas(doc, before))
  refreshAll(doc)
  return true
}

/** First `pN` that is not already used, ignoring letter case. */
export function unusedPortName(names: string[]): string {
  const taken = new Set(names.map((name) => name.toLowerCase()))
  for (let index = 1; index < 10000; index += 1) {
    const name = `p${index}`
    if (!taken.has(name)) return name
  }
  return `p${names.length + 1}`
}

export function portNameTaken(names: string[], name: string, except?: string): boolean {
  const key = name.trim().toLowerCase()
  return names.some((item) => item !== except && item.toLowerCase() === key)
}

/**
 * A new port on the block edge (pointer projects to nearest side + `t`).
 * Rectangular blocks: instance-only `placed` port on the AABB.
 * Guided symbols (e.g. Generic Circle): canonical symbol pin on the ellipse guide via `addSymbolPort`.
 */
export function addPortAt(doc: DiagramDocument, blockId: string, side: Port['side'], t: number): string | null {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return null
  if (isDecorativeBlock(block)) return null
  const symbol = block.symbolId ? doc.symbols.find((item) => item.id === block.symbolId) : undefined
  const ring = symbol ? symbolGuidedPortRing(symbol) : null
  if (symbol && ring) {
    const outer = findSymbolGuide(symbol, ring.outerId)
    if (outer?.kind === 'ellipse') {
      const unit = clampUnit(t)
      const local = pinLocal(symbol.width, symbol.height, side, unit)
      const preferredU = projectOntoEllipseGuide(outer, local)
      if (symbolUsesInstancePortPolicy(symbol)) {
        const u = pickAvailableGuideUValues(blockGuideUValues(doc, blockId, symbol), preferredU)
        const blockNames = doc.ports.filter((item) => item.blockId === blockId).map((item) => item.name)
        const id = createId('prt')
        doc.ports.push({
          id,
          blockId,
          name: unusedPortName(blockNames),
          side,
          t: unit,
          guideU: u,
        })
        refreshAll(doc)
        return id
      }
      const u = pickAvailableGuideUValues(
        symbol.ports.filter((port) => typeof port.u === 'number').map((port) => port.u!),
        preferredU,
      )
      const blockNames = doc.ports.filter((item) => item.blockId === blockId).map((item) => item.name)
      const symPinId = addSymbolPort(doc, symbol.id, {
        name: unusedPortName([...symbol.ports.map((item) => item.name), ...blockNames]),
        side,
        t: unit,
        u,
      })
      if (!symPinId) return null
      return doc.ports.find((item) => item.blockId === blockId && item.symbolPortId === symPinId)?.id ?? null
    }
  }
  const name = unusedPortName(doc.ports.filter((item) => item.blockId === blockId).map((item) => item.name))
  const id = createId('prt')
  doc.ports.push({ id, blockId, name, side, t: clampUnit(t), placed: true })
  refreshAll(doc)
  return id
}

export function portIsWired(doc: DiagramDocument, portId: string): boolean {
  return doc.segments.some(
    (segment) =>
      (segment.start.kind === 'port' && segment.start.portId === portId) ||
      (segment.end.kind === 'port' && segment.end.portId === portId),
  )
}

/** Remember a symbol pin this instance must not grow back. The symbol itself is not written. */
export function hideSymbolPin(block: { suppressedPins?: string[] }, symbolPortId: string | undefined): void {
  if (!symbolPortId) return
  const ids = new Set(block.suppressedPins ?? [])
  ids.add(symbolPortId)
  block.suppressedPins = [...ids]
}

/** Drop an unwired port. A wired port and its wire stay. Returns false when nothing changed. */
export function removeUnwiredPort(doc: DiagramDocument, portId: string): boolean {
  const port = doc.ports.find((item) => item.id === portId)
  if (!port || portIsWired(doc, portId)) return false
  const block = doc.blocks.find((item) => item.id === port.blockId)
  if (block) hideSymbolPin(block, port.symbolPortId)
  doc.ports = doc.ports.filter((item) => item.id !== portId)
  refreshAll(doc)
  return true
}

/** Rename one instance port. A name already used on that block, ignoring case, is refused. */
/** A2-P5b — instance port direction (geometry unchanged). */
export function setPortDirection(doc: DiagramDocument, portId: string, direction: PortDirection): boolean {
  const changed = setInstancePortDirection(doc, portId, direction)
  if (changed) refreshAll(doc)
  return changed
}

export function renameInstancePort(doc: DiagramDocument, portId: string, name: string): boolean {
  const port = doc.ports.find((item) => item.id === portId)
  const trimmed = name.trim()
  if (!port || !trimmed) return false
  const taken = doc.ports.some(
    (item) => item.blockId === port.blockId && item.id !== port.id && item.name.toLowerCase() === trimmed.toLowerCase(),
  )
  if (taken) return false
  port.name = trimmed
  return true
}

export const RESIZE_HANDLES = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'] as const

export type ResizeHandle = (typeof RESIZE_HANDLES)[number]

/** Corner handles for uniform (aspect-preserving) group resize. */
export const GROUP_UNIFORM_RESIZE_HANDLES = ['nw', 'ne', 'sw', 'se'] as const satisfies readonly ResizeHandle[]

export function resizeHandleCenter(
  bounds: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
): Point {
  const { x, y, width, height } = bounds
  const right = x + width
  const bottom = y + height
  const cx = x + width / 2
  const cy = y + height / 2
  switch (handle) {
    case 'nw':
      return { x, y }
    case 'n':
      return { x: cx, y }
    case 'ne':
      return { x: right, y }
    case 'w':
      return { x, y: cy }
    case 'e':
      return { x: right, y: cy }
    case 'sw':
      return { x, y: bottom }
    case 's':
      return { x: cx, y: bottom }
    case 'se':
      return { x: right, y: bottom }
  }
}

/**
 * New box for one handle drag. The opposite side or corner stays fixed.
 * The moving edge snaps. The stored size cannot fall below one grid step.
 */
export function resizeBox(
  origin: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snap: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): { x: number; y: number; width: number; height: number } {
  const right = origin.x + origin.width
  const bottom = origin.y + origin.height
  const east = handle === 'ne' || handle === 'e' || handle === 'se'
  const west = handle === 'nw' || handle === 'w' || handle === 'sw'
  const south = handle === 'sw' || handle === 's' || handle === 'se'
  const north = handle === 'nw' || handle === 'n' || handle === 'ne'
  let x = origin.x
  let y = origin.y
  let width = origin.width
  let height = origin.height
  // Min size uses MIN_BLOCK_SIZE — never snapSpacing (P4b).
  if (east) width = Math.max(MIN_BLOCK_SIZE, snapValue(pointer.x, snap, spacing) - origin.x)
  if (west) {
    const edge = Math.min(right - MIN_BLOCK_SIZE, snapValue(pointer.x, snap, spacing))
    x = edge
    width = right - edge
  }
  if (south) height = Math.max(MIN_BLOCK_SIZE, snapValue(pointer.y, snap, spacing) - origin.y)
  if (north) {
    const edge = Math.min(bottom - MIN_BLOCK_SIZE, snapValue(pointer.y, snap, spacing))
    y = edge
    height = bottom - edge
  }
  return { x, y, width, height }
}

/** P5d — symbol hook for uniform block resize (future general policy may extend this). */
export function symbolResizePreservesAspect(symbol: { id?: string; resizeAspect?: 'preserve' } | undefined): boolean {
  if (!symbol) return false
  if (symbol.id === 'sym_textbox') return false
  return symbol.resizeAspect === 'preserve'
}

/** UA1a-Fix2 — artwork, text box, and other preserve-aspect instances (incl. multi-select). */
export function blockUniformResizeEligible(
  doc: DiagramDocument,
  blockId: string,
): boolean {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block || block.locked) return false
  const symbol = block.symbolId ? doc.symbols.find((item) => item.id === block.symbolId) : undefined
  if (symbolResizePreservesAspect(symbol)) return true
  return Boolean(
    symbol?.shapes?.length === 1 && symbol.shapes[0]?.kind === 'image' && symbol.shapes[0].lockAspect !== false,
  )
}

/**
 * UA1a-Fix2 — multi-block proportional resize.
 * Uniform when every member is aspect-constrained, or when the selection is mixed but includes artwork
 * (scales ordinary blocks with the same factor). Returns null for all-unconstrained groups (free per-block resize).
 */
/** Non-group multi-select proportional resize anchor (legacy); not used for formal groups. */
export function selectionUniformGroupResizeAnchor(
  doc: DiagramDocument,
  selectedIds: readonly string[],
): string | null {
  if (selectedIds.length < 2) return null
  const ids = [...selectedIds].sort()
  for (const id of ids) {
    const block = doc.blocks.find((item) => item.id === id)
    if (!block || block.locked) return null
  }
  const flags = ids.map((id) => blockUniformResizeEligible(doc, id))
  if (flags.every((item) => !item)) return null
  return ids[0] ?? null
}

export type GroupResizeMode = 'disabled' | 'uniform' | 'free'

/** Derive group resize from all members (UA1a-Fix2-Fix1). */
export function groupResizeMode(doc: DiagramDocument, blockIds: readonly string[]): GroupResizeMode {
  if (blockIds.length < 2) return 'disabled'
  for (const id of blockIds) {
    const block = doc.blocks.find((item) => item.id === id)
    if (!block || block.locked) return 'disabled'
  }
  const flags = blockIds.map((id) => blockUniformResizeEligible(doc, id))
  if (flags.some(Boolean)) return 'uniform'
  return 'free'
}

/** Free XY group resize: scale position and size from group bounds. */
export function applyFreeGroupResize(
  draft: DiagramDocument,
  originBounds: { x: number; y: number; width: number; height: number },
  box: { x: number; y: number; width: number; height: number },
  members: Array<{ id: string; origin: { x: number; y: number; width: number; height: number } }>,
): void {
  const sx = originBounds.width > 0 ? box.width / originBounds.width : 1
  const sy = originBounds.height > 0 ? box.height / originBounds.height : 1
  for (const member of members) {
    const o = member.origin
    setBlockFields(draft, member.id, {
      x: box.x + (o.x - originBounds.x) * sx,
      y: box.y + (o.y - originBounds.y) * sy,
      width: o.width * sx,
      height: o.height * sy,
    })
  }
}

/** Scale every member from a uniform anchor resize (same scale on position and size). */
export function applyUniformGroupResize(
  draft: DiagramDocument,
  anchorOrigin: { x: number; y: number; width: number; height: number },
  anchorBox: { x: number; y: number; width: number; height: number },
  members: Array<{ id: string; origin: { x: number; y: number; width: number; height: number } }>,
): void {
  const scale = anchorOrigin.width > 0 ? anchorBox.width / anchorOrigin.width : 1
  for (const member of members) {
    const relX = member.origin.x - anchorOrigin.x
    const relY = member.origin.y - anchorOrigin.y
    setBlockFields(draft, member.id, {
      x: anchorBox.x + relX * scale,
      y: anchorBox.y + relY * scale,
      width: member.origin.width * scale,
      height: member.origin.height * scale,
    })
  }
}

/**
 * Proportional resize: width' / height' = width / height (sx = sy).
 * Not the same as {@link resizeBoxUniform}, which forces a square (width === height).
 */
export function resizeBoxProportional(
  origin: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snap: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): { x: number; y: number; width: number; height: number } {
  const free = resizeBox(origin, handle, pointer, snap, spacing)
  const right = origin.x + origin.width
  const bottom = origin.y + origin.height
  const east = handle === 'ne' || handle === 'e' || handle === 'se'
  const west = handle === 'nw' || handle === 'w' || handle === 'sw'
  const south = handle === 'sw' || handle === 's' || handle === 'se'
  const north = handle === 'nw' || handle === 'n' || handle === 'ne'
  const corner = (east || west) && (north || south)
  const sx = origin.width > 0 ? free.width / origin.width : 1
  const sy = origin.height > 0 ? free.height / origin.height : 1
  let s = 1
  if (corner) {
    s = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy
  } else if (east || west) {
    s = sx
  } else {
    s = sy
  }
  const minS = MIN_BLOCK_SIZE / Math.max(origin.width, origin.height, MIN_BLOCK_SIZE)
  s = Math.max(s, minS)
  let width = Math.max(MIN_BLOCK_SIZE, origin.width * s)
  let height = Math.max(MIN_BLOCK_SIZE, origin.height * s)
  let x = origin.x
  let y = origin.y
  if (west && !east) x = right - width
  if (north && !south) y = bottom - height
  if ((east || west) && !north && !south) y = origin.y + (origin.height - height) / 2
  if ((north || south) && !east && !west) x = origin.x + (origin.width - width) / 2
  return { x, y, width, height }
}

/**
 * Square resize: width === height. Reuses snap and fixed-opposite-edge semantics from `resizeBox`,
 * then applies a single size. Edge handles center the block on the axis they do not move.
 */
export function resizeBoxUniform(
  origin: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  pointer: Point,
  snap: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): { x: number; y: number; width: number; height: number } {
  const free = resizeBox(origin, handle, pointer, snap, spacing)
  const right = origin.x + origin.width
  const bottom = origin.y + origin.height
  const east = handle === 'ne' || handle === 'e' || handle === 'se'
  const west = handle === 'nw' || handle === 'w' || handle === 'sw'
  const south = handle === 'sw' || handle === 's' || handle === 'se'
  const north = handle === 'nw' || handle === 'n' || handle === 'ne'
  const corner = (east || west) && (north || south)
  let size = Math.max(MIN_BLOCK_SIZE, free.width, free.height)
  if (!corner) {
    if (east || west) size = Math.max(MIN_BLOCK_SIZE, free.width)
    else if (north || south) size = Math.max(MIN_BLOCK_SIZE, free.height)
  }
  let x = origin.x
  let y = origin.y
  if (west && !east) x = right - size
  if (north && !south) y = bottom - size
  if ((east || west) && !north && !south) y = origin.y + (origin.height - size) / 2
  if ((north || south) && !east && !west) x = origin.x + (origin.width - size) / 2
  return { x, y, width: size, height: size }
}

export function addBlock(
  doc: DiagramDocument,
  template: BlockTemplate,
  at: Point,
  snap: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): string {
  const id = createId('blk')
  const count = doc.blocks.filter((item) => item.name === template.name || item.name.startsWith(`${template.name} `)).length
  doc.blocks.push({
    id,
    name: count === 0 ? template.name : `${template.name} ${count + 1}`,
    x: snapValue(at.x, snap, spacing),
    y: snapValue(at.y, snap, spacing),
    width: template.width,
    height: template.height,
  })
  return id
}

export function placeTemplate(
  doc: DiagramDocument,
  template: BlockTemplate,
  snap: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): string {
  const index = doc.blocks.length
  return addBlock(doc, template, { x: 80 + (index % 5) * 40, y: 80 + Math.floor(index / 5) * 40 }, snap, spacing)
}

export function snapBlocks(
  doc: DiagramDocument,
  blockIds: string[],
  enabled: boolean,
  spacing: number = DEFAULT_SNAP_SPACING,
): void {
  if (!enabled) return
  if (blockIds.length > 1) {
    const leader = doc.blocks.find((item) => item.id === blockIds[0])
    if (!leader) return
    const snapX = snapValue(leader.x, true, spacing)
    const snapY = snapValue(leader.y, true, spacing)
    const dx = snapX - leader.x
    const dy = snapY - leader.y
    if (dx === 0 && dy === 0) return
    const placements = new Map<string, Point>()
    for (const id of blockIds) {
      const block = doc.blocks.find((item) => item.id === id)
      if (!block) continue
      placements.set(id, { x: block.x + dx, y: block.y + dy })
    }
    if (placements.size > 0) moveBlocksGroup(doc, placements)
    return
  }
  for (const id of blockIds) {
    const block = doc.blocks.find((item) => item.id === id)
    if (!block) continue
    moveBlock(doc, id, snapValue(block.x, true, spacing), snapValue(block.y, true, spacing))
  }
}

export type BlockTextFormat = 'plain' | 'latex' | 'markdown'

/** Missing `textFormat` means plain. LaTeX applies only with non-empty `displayText` (A2-P3a). */
export function blockTextFormat(block: Pick<DiagramDocument['blocks'][number], 'displayText' | 'textFormat'>): BlockTextFormat {
  const text = typeof block.displayText === 'string' ? block.displayText.trim() : ''
  if (!text) return 'plain'
  if (block.textFormat === 'latex') return 'latex'
  if (block.textFormat === 'markdown') return 'markdown'
  return 'plain'
}

export function setBlockTypography(
  doc: DiagramDocument,
  blockId: string,
  fields: { fontSize?: number | null; textAlign?: TextAlign | null },
): boolean {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return false
  const hasText = typeof block.displayText === 'string' && block.displayText.trim().length > 0
  if (!hasText) return false
  let changed = false
  if (fields.fontSize !== undefined) {
    const before = block.fontSize
    if (fields.fontSize === null || !Number.isFinite(fields.fontSize) || fields.fontSize <= 0) {
      if (before !== undefined) {
        delete block.fontSize
        changed = true
      }
    } else if (before !== fields.fontSize) {
      block.fontSize = fields.fontSize
      changed = true
    }
  }
  if (fields.textAlign !== undefined) {
    if (fields.textAlign === null) {
      if (block.textAlign !== undefined) {
        delete block.textAlign
        changed = true
      }
    } else {
      const defaultAlign = blockDefaultTextAlign(blockTextFormat(block))
      if (fields.textAlign === defaultAlign) {
        if (block.textAlign !== undefined) {
          delete block.textAlign
          changed = true
        }
      } else if (block.textAlign !== fields.textAlign) {
        block.textAlign = fields.textAlign
        changed = true
      }
    }
  }
  if (changed) refreshAll(doc)
  return changed
}

export function resetBlockTypography(doc: DiagramDocument, blockId: string): boolean {
  return setBlockTypography(doc, blockId, { fontSize: null, textAlign: null })
}

export function setBlockTextFormat(doc: DiagramDocument, blockId: string, format: BlockTextFormat): void {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return
  if (format === 'plain') delete block.textFormat
  else block.textFormat = format
  refreshAll(doc)
}

export function setBlockFields(
  doc: DiagramDocument,
  blockId: string,
  fields: Partial<
    Pick<
      DiagramDocument['blocks'][number],
      | 'name'
      | 'x'
      | 'y'
      | 'width'
      | 'height'
      | 'showName'
      | 'showPortNames'
      | 'displayText'
      | 'showDisplayText'
      | 'textFormat'
      | 'fontSize'
      | 'textAlign'
    >
  >,
): void {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return
  const geometry =
    fields.x !== undefined || fields.y !== undefined || fields.width !== undefined || fields.height !== undefined
  const before = geometry ? capturePortAnchors(doc, blockId) : null
  const prevX = block.x
  const prevY = block.y
  const prevW = block.width
  const prevH = block.height
  if (fields.name !== undefined) block.name = fields.name
  if (fields.x !== undefined) block.x = fields.x
  if (fields.y !== undefined) block.y = fields.y
  if (fields.width !== undefined) block.width = Math.max(MIN_BLOCK_SIZE, fields.width)
  if (fields.height !== undefined) block.height = Math.max(MIN_BLOCK_SIZE, fields.height)
  const geometryChanged = block.x !== prevX || block.y !== prevY || block.width !== prevW || block.height !== prevH
  if (fields.showName !== undefined) {
    if (fields.showName) delete block.showName
    else block.showName = false
  }
  if (fields.showPortNames !== undefined) {
    if (fields.showPortNames) delete block.showPortNames
    else block.showPortNames = false
  }
  if (fields.displayText !== undefined) {
    // Preserve internal newlines; empty string clears the optional field.
    if (fields.displayText.length === 0) {
      delete block.displayText
      delete block.textFormat
      delete block.fontSize
      delete block.textAlign
    } else block.displayText = fields.displayText
  }
  if (fields.textFormat !== undefined) {
    if (fields.textFormat === 'plain') delete block.textFormat
    else block.textFormat = fields.textFormat
  }
  if (fields.fontSize !== undefined) {
    if (fields.fontSize === null || !Number.isFinite(fields.fontSize) || fields.fontSize <= 0) delete block.fontSize
    else block.fontSize = fields.fontSize
  }
  if (fields.textAlign !== undefined) {
    const defaultAlign = blockDefaultTextAlign(blockTextFormat(block))
    if (fields.textAlign === defaultAlign) delete block.textAlign
    else block.textAlign = fields.textAlign
  }
  if (fields.showDisplayText !== undefined) {
    if (fields.showDisplayText) delete block.showDisplayText
    else block.showDisplayText = false
  }
  // Per-port Δ so east/west (or north/south) stubs move independently on resize (S4).
  if (before && geometryChanged) {
    translateAttachedStubsByPortDeltas(doc, portAnchorDeltas(doc, before))
    refreshAll(doc)
  }
}

function clampStyleOpacity(value: number): number {
  return Math.min(1, Math.max(0, value))
}

const STROKE_PATTERNS = new Set(['solid', 'dashed', 'dotted', 'none'])

function pruneBlockStyle(style: BlockStyle): BlockStyle | undefined {
  const next: BlockStyle = {}
  if (typeof style.fill === 'string' && style.fill.length > 0) next.fill = style.fill
  if (style.fillTransparent === true) next.fillTransparent = true
  if (typeof style.fillOpacity === 'number' && style.fillOpacity < 1) next.fillOpacity = clampStyleOpacity(style.fillOpacity)
  if (typeof style.stroke === 'string' && style.stroke.length > 0) next.stroke = style.stroke
  if (typeof style.strokeOpacity === 'number' && style.strokeOpacity < 1) next.strokeOpacity = clampStyleOpacity(style.strokeOpacity)
  if (typeof style.strokeWidth === 'number' && style.strokeWidth > 0) next.strokeWidth = style.strokeWidth
  if (typeof style.strokePattern === 'string' && style.strokePattern !== 'solid' && STROKE_PATTERNS.has(style.strokePattern)) {
    next.strokePattern = style.strokePattern
  }
  if (typeof style.text === 'string' && style.text.length > 0) next.text = style.text
  return Object.keys(next).length > 0 ? next : undefined
}

function stylePatchNeedsGeometryRefresh(patch: BlockStyle): boolean {
  return (
    patch.fill !== undefined ||
    patch.fillTransparent !== undefined ||
    patch.stroke !== undefined ||
    patch.text !== undefined
  )
}

/** @returns whether the patch requires a geometry refresh when applied alone. */
function applyBlockStylePatch(doc: DiagramDocument, blockId: string, patch: BlockStyle | null): boolean {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return false
  if (patch === null) {
    delete block.style
    return true
  }
  const merged: BlockStyle = { ...block.style }
  if (patch.fill !== undefined) {
    if (patch.fill.length === 0) delete merged.fill
    else merged.fill = patch.fill
  }
  if (patch.fillTransparent !== undefined) {
    if (patch.fillTransparent) merged.fillTransparent = true
    else delete merged.fillTransparent
  }
  if (patch.stroke !== undefined) {
    if (patch.stroke.length === 0) delete merged.stroke
    else merged.stroke = patch.stroke
  }
  if (patch.text !== undefined) {
    if (patch.text.length === 0) delete merged.text
    else merged.text = patch.text
  }
  if (patch.fillOpacity !== undefined) {
    if (!Number.isFinite(patch.fillOpacity) || patch.fillOpacity >= 1) delete merged.fillOpacity
    else merged.fillOpacity = clampStyleOpacity(patch.fillOpacity)
  }
  if (patch.strokeOpacity !== undefined) {
    if (!Number.isFinite(patch.strokeOpacity) || patch.strokeOpacity >= 1) delete merged.strokeOpacity
    else merged.strokeOpacity = clampStyleOpacity(patch.strokeOpacity)
  }
  if (patch.strokeWidth !== undefined) {
    if (!Number.isFinite(patch.strokeWidth) || patch.strokeWidth <= 0) delete merged.strokeWidth
    else merged.strokeWidth = patch.strokeWidth
  }
  if (patch.strokePattern !== undefined) {
    if (patch.strokePattern === 'solid' || patch.strokePattern.length === 0) delete merged.strokePattern
    else if (STROKE_PATTERNS.has(patch.strokePattern)) merged.strokePattern = patch.strokePattern
  }
  const pruned = pruneBlockStyle(merged)
  if (pruned) block.style = pruned
  else delete block.style
  return stylePatchNeedsGeometryRefresh(patch)
}

/**
 * Merge instance appearance overrides (P3). Pass `null` to clear all P3 style fields only.
 * Does not touch P1 visibility or P2 display text.
 */
export function setBlockStyle(doc: DiagramDocument, blockId: string, patch: BlockStyle | null): void {
  if (applyBlockStylePatch(doc, blockId, patch)) refreshAll(doc)
}

/** Same patch on N blocks — at most one `refreshAll` when geometry-affecting fields change. */
export function setBlockStylesBatch(doc: DiagramDocument, blockIds: readonly string[], patch: BlockStyle): void {
  if (blockIds.length === 0) return
  if (blockIds.length === 1) {
    setBlockStyle(doc, blockIds[0]!, patch)
    return
  }
  const needsRefresh = stylePatchNeedsGeometryRefresh(patch)
  for (const id of blockIds) applyBlockStylePatch(doc, id, patch)
  if (needsRefresh) refreshAll(doc)
}

/** Clear P3 on N blocks — at most one `refreshAll`. */
export function resetBlockStylesBatch(doc: DiagramDocument, blockIds: readonly string[]): void {
  if (blockIds.length === 0) return
  if (blockIds.length === 1) {
    resetBlockStyle(doc, blockIds[0]!)
    return
  }
  let needsRefresh = false
  for (const id of blockIds) {
    if (applyBlockStylePatch(doc, id, null)) needsRefresh = true
  }
  if (needsRefresh) refreshAll(doc)
}

/** Clear P3 colour overrides only (atomic reset appearance). */
export function resetBlockStyle(doc: DiagramDocument, blockId: string): void {
  setBlockStyle(doc, blockId, null)
}

function mergeGraphicPathStyle(existing: GraphicPathStyle | undefined, patch: GraphicPathStylePatch): GraphicPathStyle {
  const merged: GraphicPathStyle = { ...existing }
  if (patch.stroke !== undefined) {
    if (patch.stroke.length === 0) delete merged.stroke
    else merged.stroke = patch.stroke
  }
  if (patch.strokeWidth !== undefined) {
    if (!Number.isFinite(patch.strokeWidth) || patch.strokeWidth <= 0) delete merged.strokeWidth
    else merged.strokeWidth = patch.strokeWidth
  }
  if (patch.strokeOpacity !== undefined) {
    if (!Number.isFinite(patch.strokeOpacity) || patch.strokeOpacity >= 1) delete merged.strokeOpacity
    else merged.strokeOpacity = clampStyleOpacity(patch.strokeOpacity)
  }
  if (patch.fillTransparent !== undefined) {
    merged.fillTransparent = patch.fillTransparent === true
  }
  if (patch.fill !== undefined) {
    if (patch.fill.length === 0) delete merged.fill
    else merged.fill = patch.fill
  }
  if (patch.fillOpacity !== undefined) {
    if (!Number.isFinite(patch.fillOpacity) || patch.fillOpacity >= 1) delete merged.fillOpacity
    else merged.fillOpacity = clampStyleOpacity(patch.fillOpacity)
  }
  if (patch.strokePattern !== undefined) {
    if (patch.strokePattern === 'solid' || patch.strokePattern.length === 0) delete merged.strokePattern
    else if (STROKE_PATTERNS.has(patch.strokePattern)) merged.strokePattern = patch.strokePattern
  }
  if (patch.markerStart !== undefined) {
    if (patch.markerStart === null) delete merged.markerStart
    else {
      const next = mergePathMarkerInstance(merged.markerStart, patch.markerStart)
      if (next) merged.markerStart = next
      else delete merged.markerStart
    }
  }
  if (patch.markerEnd !== undefined) {
    if (patch.markerEnd === null) delete merged.markerEnd
    else {
      const next = mergePathMarkerInstance(merged.markerEnd, patch.markerEnd)
      if (next) merged.markerEnd = next
      else delete merged.markerEnd
    }
  }
  return merged
}

/** Merge instance graphic-path appearance. Pass `null` to reset appearance defaults (geometry unchanged). */
export type GraphicPathStylePatch = Omit<Partial<GraphicPathStyle>, 'markerStart' | 'markerEnd'> & {
  markerStart?: GraphicPathStyle['markerStart'] | null
  markerEnd?: GraphicPathStyle['markerEnd'] | null
}

export function setGraphicPathStyle(
  doc: DiagramDocument,
  pathId: string,
  patch: GraphicPathStylePatch | null,
): void {
  const path = doc.graphicPaths.find((item) => item.id === pathId)
  if (!path) return
  if (patch === null) {
    resetGraphicPathStyle(doc, pathId)
    return
  }
  path.style = mergeGraphicPathStyle(path.style, patch)
}

/** Reset graphic-path appearance to type defaults; geometry, lock, and layer unchanged. */
export function resetGraphicPathStyle(doc: DiagramDocument, pathId: string): void {
  const path = doc.graphicPaths.find((item) => item.id === pathId)
  if (!path) return
  path.style = { ...defaultGraphicPathStyleForPath(path.closed) }
}

export type StrokeAppearancePatch = {
  color?: string
  size?: number
  opacity?: number
}

/** Appearance-only stroke fields (geometry and pressure samples unchanged). */
export function setStrokeAppearance(doc: DiagramDocument, strokeId: string, patch: StrokeAppearancePatch): void {
  const stroke = doc.strokes.find((item) => item.id === strokeId)
  if (!stroke) return
  if (patch.color !== undefined) {
    if (patch.color.length === 0) stroke.color = DEFAULT_STROKE_COLOR
    else stroke.color = patch.color
  }
  if (patch.size !== undefined) {
    if (Number.isFinite(patch.size) && patch.size > 0) stroke.size = patch.size
  }
  if (patch.opacity !== undefined) {
    if (!Number.isFinite(patch.opacity) || patch.opacity >= 1) delete stroke.opacity
    else stroke.opacity = clampOpacity(patch.opacity)
  }
}

/** Reset stroke colour, brush size, and opacity to creation defaults. */
export function resetStrokeAppearance(doc: DiagramDocument, strokeId: string): void {
  const stroke = doc.strokes.find((item) => item.id === strokeId)
  if (!stroke) return
  stroke.color = DEFAULT_STROKE_COLOR
  stroke.size = DEFAULT_STROKE_SIZE
  delete stroke.opacity
}

/**
 * Set P2 display-text offset from the block centre (P3a).
 * Pass `null` or `{ x: 0, y: 0 }` to restore automatic centring (deletes the field).
 */
export function setDisplayTextOffset(doc: DiagramDocument, blockId: string, offset: Point | null): void {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return
  if (!offset || (offset.x === 0 && offset.y === 0)) {
    delete block.displayTextOffset
  } else {
    block.displayTextOffset = { x: offset.x, y: offset.y }
  }
}

/**
 * Set instance name offset from the default name anchor (A2-P7b).
 * Pass `null` or `{ x: 0, y: 0 }` to restore the default anchor (deletes the field).
 */
export function setNameOffset(doc: DiagramDocument, blockId: string, offset: Point | null): void {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return
  if (!offset || (offset.x === 0 && offset.y === 0)) {
    delete block.nameOffset
  } else {
    block.nameOffset = { x: offset.x, y: offset.y }
  }
}

/**
 * Show or hide labels anchored on one segment only (P1).
 * Other segments on the same named net are unchanged. Net name and connectivity stay put.
 * @returns true when at least one label visibility actually changed.
 */
export function setSegmentLabelsVisible(doc: DiagramDocument, segmentId: string, visible: boolean): boolean {
  let changed = false
  for (const label of doc.labels) {
    if (label.anchor.kind !== 'segment' || label.anchor.segmentId !== segmentId) continue
    const currently = label.visible !== false
    if (currently === visible) continue
    if (visible) delete label.visible
    else label.visible = false
    changed = true
  }
  return changed
}

export function deleteBlocks(doc: DiagramDocument, blockIds: string[]): void {
  const drop = new Set(blockIds)
  const portIds = new Set(doc.ports.filter((port) => drop.has(port.blockId)).map((port) => port.id))
  const removed = doc.segments.filter((segment) => usesPort(segment.start, portIds) || usesPort(segment.end, portIds))
  const segmentIds = new Set(removed.map((segment) => segment.id))
  const affected = [...new Set(removed.map((segment) => segment.netId))]
  const beforeByNet = new Map<string, typeof doc.segments>()
  for (const netId of affected) {
    beforeByNet.set(netId, doc.segments.filter((segment) => segment.netId === netId))
  }
  doc.blocks = doc.blocks.filter((block) => !drop.has(block.id))
  doc.ports = doc.ports.filter((port) => !drop.has(port.blockId))
  doc.segments = doc.segments.filter((segment) => !segmentIds.has(segment.id))
  doc.labels = doc.labels.filter((label) => label.anchor.kind !== 'segment' || !segmentIds.has(label.anchor.segmentId))
  for (const netId of affected) reassignComponents(doc, netId, beforeByNet.get(netId))
  doc.groups = doc.groups.flatMap((group) => {
    const remaining = group.blockIds.filter((id) => !drop.has(id))
    return remaining.length > 0 ? [{ ...group, blockIds: remaining }] : []
  })
  pruneSingletonGroups(doc)
}

export function groupBlocks(doc: DiagramDocument, blockIds: string[]): string | null {
  const ids = blockIds.filter((id) => doc.blocks.some((block) => block.id === id))
  if (ids.length < 2) return null
  const chosen = new Set(ids)
  for (const group of doc.groups) {
    group.blockIds = group.blockIds.filter((id) => !chosen.has(id))
  }
  pruneSingletonGroups(doc)
  const id = createId('grp')
  doc.groups.push({ id, name: `Group ${doc.groups.length + 1}`, blockIds: [...ids] })
  return id
}

export function ungroup(doc: DiagramDocument, groupId: string): void {
  doc.groups = doc.groups.filter((group) => group.id !== groupId)
}

/**
 * Copy blocks, internal Port↔Port wires (both ends in the selection), and attached Port↔Free stubs.
 * Named stubs join sheet nets by name (D5c.5). External trunks and unrelated same-name stubs stay put.
 */
export function duplicateBlocks(doc: DiagramDocument, blockIds: string[], dx: number, dy: number): Map<string, string> {
  const fragment = captureFragment(doc, blockIds)
  const island = { ...fragment, group: null, groupName: null }
  const created = pasteFragment(doc, island, dx, dy)
  const blockMap = new Map<string, string>()
  for (let index = 0; index < fragment.blocks.length; index += 1) {
    const source = fragment.blocks[index]!
    const target = created[index]
    if (target) blockMap.set(source.id, target)
  }
  return blockMap
}

export function duplicateGroup(doc: DiagramDocument, groupId: string, dx: number, dy: number): string | null {
  const group = doc.groups.find((item) => item.id === groupId)
  if (!group) return null
  const blockMap = duplicateBlocks(doc, group.blockIds, dx, dy)
  const id = createId('grp')
  const copy: BlockGroup = {
    id,
    name: group.name,
    blockIds: group.blockIds.map((blockId) => blockMap.get(blockId)).filter((blockId): blockId is string => Boolean(blockId)),
  }
  doc.groups.push(copy)
  return id
}

export type FragmentGroup = {
  name: string
  /** Source block ids at capture time (remapped on paste). */
  blockIds: string[]
}

export type Fragment = {
  blocks: Block[]
  ports: Port[]
  nets: Net[]
  junctions: Junction[]
  segments: Segment[]
  labels: Label[]
  /** @deprecated Prefer `group`. */
  groupName: string | null
  group: FragmentGroup | null
  /** UA1b.3 — path-only or future mixed fragments; omitted in legacy captures. */
  graphicPaths?: GraphicPath[]
  /** UA1b.4 — stroke-only fragments. */
  strokes?: Stroke[]
}

export function fragmentHasPasteableContent(fragment: Fragment): boolean {
  return (
    fragment.blocks.length > 0 ||
    (fragment.graphicPaths?.length ?? 0) > 0 ||
    (fragment.strokes?.length ?? 0) > 0
  )
}

export function captureGraphicPathFragment(doc: DiagramDocument, pathIds: string[]): Fragment {
  const chosen = new Set(pathIds)
  const graphicPaths = doc.graphicPaths
    .filter((path) => chosen.has(path.id))
    .map((path) => ({
      ...path,
      style: { ...path.style },
      points: path.points.map((p) => ({ ...p })),
    }))
  return {
    blocks: [],
    ports: [],
    nets: [],
    junctions: [],
    segments: [],
    labels: [],
    group: null,
    groupName: null,
    graphicPaths,
  }
}

export function duplicateGraphicPaths(doc: DiagramDocument, pathIds: string[], dx: number, dy: number): string[] {
  return pasteFragment(doc, captureGraphicPathFragment(doc, pathIds), dx, dy)
}

export function captureStrokeFragment(doc: DiagramDocument, strokeIds: string[]): Fragment {
  const chosen = new Set(strokeIds)
  const strokes = doc.strokes
    .filter((stroke) => chosen.has(stroke.id))
    .map((stroke) => ({
      ...stroke,
      points: stroke.points.map((p) => ({ ...p })),
    }))
  return {
    blocks: [],
    ports: [],
    nets: [],
    junctions: [],
    segments: [],
    labels: [],
    group: null,
    groupName: null,
    strokes,
  }
}

export function duplicateStrokes(doc: DiagramDocument, strokeIds: string[], dx: number, dy: number): string[] {
  return pasteFragment(doc, captureStrokeFragment(doc, strokeIds), dx, dy)
}

/**
 * Copy the selected blocks, internal Port↔Port wires, and attached Port↔Free stubs (implicit closure).
 * Attached stubs need not be explicitly selected.
 */
export function captureFragment(doc: DiagramDocument, blockIds: string[]): Fragment {
  const chosen = new Set(blockIds)
  const blocks = doc.blocks.filter((block) => chosen.has(block.id)).map((block) => ({ ...block }))
  const ports = doc.ports.filter((port) => chosen.has(port.blockId)).map((port) => ({ ...port }))
  const portIds = new Set(ports.map((port) => port.id))
  const internal = doc.segments.filter(
    (segment) =>
      segment.start.kind === 'port' &&
      segment.end.kind === 'port' &&
      portIds.has(segment.start.portId) &&
      portIds.has(segment.end.portId),
  )
  const stubs = attachedStubsForBlocks(doc, chosen)
  const seen = new Set<string>()
  const segments: Segment[] = []
  const pushSegment = (segment: Segment): boolean => {
    if (seen.has(segment.id)) return false
    seen.add(segment.id)
    segments.push({
      ...segment,
      points: segment.points.map((point) => ({ ...point })),
      start: { ...segment.start },
      end: { ...segment.end },
    })
    return true
  }
  for (const segment of [...internal, ...stubs]) pushSegment(segment)
  const junctionIds = new Set<string>()
  const noteJunctions = (segment: Segment): void => {
    if (segment.start.kind === 'junction') junctionIds.add(segment.start.junctionId)
    if (segment.end.kind === 'junction') junctionIds.add(segment.end.junctionId)
  }
  for (const segment of segments) noteJunctions(segment)
  let grew = true
  while (grew) {
    grew = false
    for (const segment of doc.segments) {
      if (seen.has(segment.id)) continue
      const startPort = segment.start.kind === 'port' && portIds.has(segment.start.portId)
      const endPort = segment.end.kind === 'port' && portIds.has(segment.end.portId)
      const startJunction = segment.start.kind === 'junction' && junctionIds.has(segment.start.junctionId)
      const endJunction = segment.end.kind === 'junction' && junctionIds.has(segment.end.junctionId)
      const touches =
        (startPort &&
          (endPort || endJunction || segment.end.kind === 'free' || segment.end.kind === 'junction')) ||
        (endPort &&
          (startPort || startJunction || segment.start.kind === 'free' || segment.start.kind === 'junction')) ||
        (startJunction && (endPort || endJunction || segment.end.kind === 'free')) ||
        (endJunction && (startPort || startJunction || segment.start.kind === 'free'))
      if (!touches) continue
      if (!pushSegment(segment)) continue
      const before = junctionIds.size
      noteJunctions(segment)
      grew = true
      if (junctionIds.size > before) grew = true
    }
  }
  const netIds = new Set(segments.map((segment) => segment.netId))
  const nets = doc.nets.filter((net) => netIds.has(net.id)).map((net) => ({ ...net }))
  const segmentIds = new Set(segments.map((segment) => segment.id))
  const labels = doc.labels
    .filter((label) => label.anchor.kind === 'segment' && segmentIds.has(label.anchor.segmentId))
    .map((label) => ({ ...label, anchor: { ...label.anchor } }))
  const group = doc.groups.find((item) => item.blockIds.length === chosen.size && item.blockIds.every((id) => chosen.has(id)))
  const junctions = doc.junctions
    .filter((junction) => junctionIds.has(junction.id))
    .map((junction) => ({ ...junction }))
  const fragmentGroup = group ? { name: group.name, blockIds: [...group.blockIds] } : null
  return {
    blocks,
    ports,
    nets,
    junctions,
    segments,
    labels,
    groupName: group?.name ?? null,
    group: fragmentGroup,
  }
}

/** Stable id maps for shift-drag duplicate preview (re-paste from gesture baseline without new identities). */
export type FragmentPasteIdentity = {
  blockMap: Map<string, string>
  portMap: Map<string, string>
  junctionMap: Map<string, string>
  netMap: Map<string, string>
  segmentMap: Map<string, string>
  labelMap: Map<string, string>
  graphicPathMap: Map<string, string>
  strokeMap: Map<string, string>
  groupId: string | null
}

function idForFragmentPaste(map: Map<string, string>, fragmentId: string, prefix: string): string {
  let id = map.get(fragmentId)
  if (!id) {
    id = createId(prefix)
    map.set(fragmentId, id)
  }
  return id
}

export function pasteFragment(doc: DiagramDocument, fragment: Fragment, dx: number, dy: number): string[] {
  return pasteFragmentWithIdentity(doc, fragment, dx, dy).created
}

export function pasteFragmentWithIdentity(
  doc: DiagramDocument,
  fragment: Fragment,
  dx: number,
  dy: number,
  existing?: FragmentPasteIdentity | null,
): { created: string[]; identity: FragmentPasteIdentity } {
  const blockMap = existing?.blockMap ?? new Map<string, string>()
  const portMap = existing?.portMap ?? new Map<string, string>()
  const junctionMap = existing?.junctionMap ?? new Map<string, string>()
  const netMap = existing?.netMap ?? new Map<string, string>()
  const segmentMap = existing?.segmentMap ?? new Map<string, string>()
  const labelMap = existing?.labelMap ?? new Map<string, string>()
  const graphicPathMap = existing?.graphicPathMap ?? new Map<string, string>()
  const strokeMap = existing?.strokeMap ?? new Map<string, string>()
  const identity: FragmentPasteIdentity = {
    blockMap,
    portMap,
    junctionMap,
    netMap,
    segmentMap,
    labelMap,
    graphicPathMap,
    strokeMap,
    groupId: existing?.groupId ?? null,
  }
  const created: string[] = []
  for (const block of fragment.blocks) {
    const id = idForFragmentPaste(blockMap, block.id, 'blk')
    created.push(id)
    doc.blocks.push({ ...block, id, x: block.x + dx, y: block.y + dy })
  }
  for (const port of fragment.ports) {
    const blockId = blockMap.get(port.blockId)
    if (!blockId) continue
    const source = fragment.blocks.find((block) => block.id === port.blockId)
    const wired = fragment.segments.some(
      (segment) =>
        (segment.start.kind === 'port' && segment.start.portId === port.id) ||
        (segment.end.kind === 'port' && segment.end.portId === port.id),
    )
    if (source?.componentId && port.symbolPortId && !port.interfacePortId && !wired) continue
    const id = idForFragmentPaste(portMap, port.id, 'prt')
    doc.ports.push({ ...port, id, blockId })
  }
  for (const junction of fragment.junctions ?? []) {
    idForFragmentPaste(junctionMap, junction.id, 'jnc')
  }
  const allocNet = (fragmentNetId: string, name: string): string => {
    let netId = netMap.get(fragmentNetId)
    if (!netId) {
      netId = createId('net')
      netMap.set(fragmentNetId, netId)
      doc.nets.push({ id: netId, name })
    }
    return netId
  }
  for (const segment of fragment.segments) {
    const stub = isPortFreeSegment(segment)
    if (stub) {
      const remapped = remapStubGeometry(segment, portMap, dx, dy)
      if (!remapped) continue
      const net = fragment.nets.find((item) => item.id === segment.netId)
      const netId = ensureNetByName(doc, net?.name ?? '')
      const segmentId = idForFragmentPaste(segmentMap, segment.id, 'seg')
      doc.segments.push({
        id: segmentId,
        netId,
        routed: segment.routed,
        points: remapped.points,
        start: remapped.start,
        end: remapped.end,
      })
      continue
    }
    const start = mapFragmentEndpoint(segment.start, portMap, junctionMap, dx, dy)
    const end = mapFragmentEndpoint(segment.end, portMap, junctionMap, dx, dy)
    if (!start || !end) continue
    const net = fragment.nets.find((item) => item.id === segment.netId)
    const netId = allocNet(segment.netId, net?.name ?? 'net')
    const segmentId = idForFragmentPaste(segmentMap, segment.id, 'seg')
    doc.segments.push({
      id: segmentId,
      netId,
      routed: segment.routed,
      points: segment.points.map((point) => ({ x: point.x + dx, y: point.y + dy })),
      start,
      end,
    })
  }
  for (const junction of fragment.junctions ?? []) {
    const id = junctionMap.get(junction.id)
    if (!id) continue
    const netId = netMap.get(junction.netId) ?? allocNet(junction.netId, 'net')
    doc.junctions.push({
      id,
      netId,
      x: junction.x + dx,
      y: junction.y + dy,
    })
  }
  for (const label of fragment.labels) {
    if (label.anchor.kind !== 'segment') continue
    const segmentId = segmentMap.get(label.anchor.segmentId)
    if (!segmentId) continue
    doc.labels.push({
      id: idForFragmentPaste(labelMap, label.id, 'lbl'),
      text: label.text,
      role: label.role,
      ...(typeof label.displayText === 'string' ? { displayText: label.displayText } : {}),
      ...(label.textFormat === 'latex'
        ? { textFormat: 'latex' as const }
        : label.textFormat === 'markdown'
          ? { textFormat: 'markdown' as const }
          : {}),
      fontSize: label.fontSize,
      ...(label.textAlign ? { textAlign: label.textAlign } : {}),
      visible: label.visible,
      anchor: { ...label.anchor, segmentId },
    })
  }
  const groupMeta = fragment.group ?? (fragment.groupName && created.length > 1 ? { name: fragment.groupName, blockIds: fragment.blocks.map((b) => b.id) } : null)
  if (groupMeta && created.length >= 2) {
    const blockIds =
      groupMeta.blockIds.length === created.length
        ? groupMeta.blockIds.map((id) => blockMap.get(id)).filter((id): id is string => Boolean(id))
        : created
    if (blockIds.length >= 2) {
      const groupId = identity.groupId ?? createId('grp')
      identity.groupId = groupId
      doc.groups.push({ id: groupId, name: groupMeta.name, blockIds })
    }
  }
  refreshDocumentSegmentsById(doc, [...segmentMap.values()])
  for (const path of fragment.graphicPaths ?? []) {
    const id = idForFragmentPaste(graphicPathMap, path.id, 'gph')
    created.push(id)
    const copy: GraphicPath = {
      id,
      x: path.x + dx,
      y: path.y + dy,
      points: path.points.map((p) => ({ ...p })),
      closed: path.closed,
      style: { ...path.style },
    }
    if (path.locked === true) copy.locked = true
    doc.graphicPaths.push(copy)
  }
  for (const stroke of fragment.strokes ?? []) {
    const id = idForFragmentPaste(strokeMap, stroke.id, 'stk')
    created.push(id)
    doc.strokes.push({
      ...stroke,
      id,
      points: stroke.points.map((p) => ({ x: p.x + dx, y: p.y + dy, pressure: p.pressure })),
    })
  }
  return { created, identity }
}

function mapFragmentEndpoint(
  end: Endpoint,
  portMap: Map<string, string>,
  junctionMap: Map<string, string>,
  dx: number,
  dy: number,
): Endpoint | null {
  if (end.kind === 'port') {
    const portId = portMap.get(end.portId)
    return portId ? { kind: 'port', portId } : null
  }
  if (end.kind === 'junction') {
    const junctionId = junctionMap.get(end.junctionId)
    return junctionId ? { kind: 'junction', junctionId } : null
  }
  if (end.kind === 'free') return { kind: 'free', x: end.x + dx, y: end.y + dy }
  return null
}

export function linkPorts(doc: DiagramDocument, startPortId: string, endPortId: string, name: string): string | null {
  const start = portAnchor(doc, startPortId)
  const end = portAnchor(doc, endPortId)
  if (!start || !end) return null
  const trunk = (start.x + end.x) / 2
  // Reuse sheet net by name when present (D5c.5); otherwise create.
  const netId = ensureNetByName(doc, name)
  const segmentId = createId('seg')
  doc.segments.push({
    id: segmentId,
    netId,
    routed: 'manual',
    points: [start, { x: trunk, y: start.y }, { x: trunk, y: end.y }, end],
    start: { kind: 'port', portId: startPortId },
    end: { kind: 'port', portId: endPortId },
  })
  doc.labels.push({
    id: createId('lbl'),
    text: name,
    role: 'name',
    anchor: { kind: 'segment', segmentId, edge: 1, distance: 8, offset: 14 },
  })
  return segmentId
}

function usesPort(end: DiagramDocument['segments'][number]['start'], portIds: Set<string>): boolean {
  return end.kind === 'port' && portIds.has(end.portId)
}

function blockOfPort(doc: DiagramDocument, portId: string): string | null {
  return doc.ports.find((port) => port.id === portId)?.blockId ?? null
}

/** Port↔Free stubs attached to any of `chosen` blocks (deduped by segment id). */
export function attachedStubsForBlocks(doc: DiagramDocument, chosen: Set<string> | string[]): Segment[] {
  const blocks = chosen instanceof Set ? chosen : new Set(chosen)
  const out: Segment[] = []
  const seen = new Set<string>()
  for (const blockId of blocks) {
    for (const segment of doc.segments) {
      if (seen.has(segment.id)) continue
      if (!isBlockAttachedStub(doc, segment, blockId)) continue
      seen.add(segment.id)
      out.push(segment)
    }
  }
  return out
}

function isPortFreeSegment(segment: Segment): boolean {
  const portFree = segment.start.kind === 'port' && segment.end.kind === 'free'
  const freePort = segment.start.kind === 'free' && segment.end.kind === 'port'
  return portFree || freePort
}

function copyAttachedStub(
  doc: DiagramDocument,
  segment: Segment,
  portMap: Map<string, string>,
  dx: number,
  dy: number,
): void {
  const remapped = remapStubGeometry(segment, portMap, dx, dy)
  if (!remapped) return
  const net = doc.nets.find((item) => item.id === segment.netId)
  const netId = ensureNetByName(doc, net?.name ?? '')
  const segmentId = createId('seg')
  doc.segments.push({
    id: segmentId,
    netId,
    routed: segment.routed,
    points: remapped.points,
    start: remapped.start,
    end: remapped.end,
  })
  copySegmentLabels(doc, segment.id, segmentId)
}

function remapStubGeometry(
  segment: Segment,
  portMap: Map<string, string>,
  dx: number,
  dy: number,
): { points: Segment['points']; start: Endpoint; end: Endpoint } | null {
  const start = translateEndpoint(segment.start, portMap, dx, dy)
  const end = translateEndpoint(segment.end, portMap, dx, dy)
  if (!start || !end) return null
  return {
    points: segment.points.map((point) => ({ ...point, x: point.x + dx, y: point.y + dy })),
    start,
    end,
  }
}

function translateEndpoint(end: Endpoint, portMap: Map<string, string>, dx: number, dy: number): Endpoint | null {
  if (end.kind === 'port') {
    const portId = portMap.get(end.portId)
    return portId ? { kind: 'port', portId } : null
  }
  if (end.kind === 'free') return { kind: 'free', x: end.x + dx, y: end.y + dy }
  return null
}

function copySegmentLabels(doc: DiagramDocument, sourceSegmentId: string, nextSegmentId: string): void {
  // Snapshot — do not iterate `doc.labels` live while pushing copies.
  for (const label of [...doc.labels]) {
    if (label.anchor.kind !== 'segment' || label.anchor.segmentId !== sourceSegmentId) continue
    doc.labels.push({
      id: createId('lbl'),
      text: label.text,
      role: label.role,
      ...(typeof label.displayText === 'string' ? { displayText: label.displayText } : {}),
      ...(label.textFormat === 'latex'
        ? { textFormat: 'latex' as const }
        : label.textFormat === 'markdown'
          ? { textFormat: 'markdown' as const }
          : {}),
      fontSize: label.fontSize,
      ...(label.textAlign ? { textAlign: label.textAlign } : {}),
      visible: label.visible,
      anchor: { ...label.anchor, segmentId: nextSegmentId },
    })
  }
}
