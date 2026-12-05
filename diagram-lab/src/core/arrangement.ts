/**
 * A2-P6b — block render layers and within-layer stacking (framework-free).
 */

import type { Block, DiagramDocument, RenderLayer } from './document'

const LAYER_RANK: Record<RenderLayer, number> = {
  background: 0,
  normal: 1,
  foreground: 2,
}

export function effectiveRenderLayer(block: Block): RenderLayer {
  return block.renderLayer ?? 'normal'
}

export function effectiveDiagramRole(block: Block): 'functional' | 'decorative' {
  return block.diagramRole === 'decorative' ? 'decorative' : 'functional'
}

export function isDecorativeBlock(block: Block): boolean {
  return effectiveDiagramRole(block) === 'decorative'
}

/** Document index tie-break when `stackOrder` matches. */
export function blockPaintRank(block: Block, documentIndex: number): number {
  const layer = effectiveRenderLayer(block)
  const stack = block.stackOrder ?? 0
  return LAYER_RANK[layer] * 1_000_000 + stack * 1_000 + documentIndex
}

export function sortedBlockIdsForPaint(doc: DiagramDocument): string[] {
  const indexed = doc.blocks.map((block, documentIndex) => ({ block, documentIndex }))
  indexed.sort((a, b) => blockPaintRank(a.block, a.documentIndex) - blockPaintRank(b.block, b.documentIndex))
  return indexed.map((item) => item.block.id)
}

export function paintZIndex(doc: DiagramDocument, blockId: string): number {
  const order = sortedBlockIdsForPaint(doc)
  const index = order.indexOf(blockId)
  return index >= 0 ? index + 1 : 1
}

export function blockHasPorts(doc: DiagramDocument, blockId: string): boolean {
  return doc.ports.some((port) => port.blockId === blockId)
}

export function blockHasWiredPorts(doc: DiagramDocument, blockId: string): boolean {
  return doc.ports.some((port) => port.blockId === blockId && portIsAttached(doc, port.id))
}

function portIsAttached(doc: DiagramDocument, portId: string): boolean {
  return doc.segments.some(
    (segment) =>
      (segment.start.kind === 'port' && segment.start.portId === portId) ||
      (segment.end.kind === 'port' && segment.end.portId === portId),
  )
}

export function canSetDiagramRole(doc: DiagramDocument, blockId: string, role: 'functional' | 'decorative'): boolean {
  if (role === 'functional') return true
  return !blockHasPorts(doc, blockId)
}

export type StackOp = 'front' | 'forward' | 'backward' | 'back'

function blocksInLayer(doc: DiagramDocument, layer: RenderLayer): { block: Block; documentIndex: number }[] {
  return doc.blocks
    .map((block, documentIndex) => ({ block, documentIndex }))
    .filter((item) => effectiveRenderLayer(item.block) === layer)
    .sort((a, b) => blockPaintRank(a.block, a.documentIndex) - blockPaintRank(b.block, b.documentIndex))
}

function normalizeLayerStack(doc: DiagramDocument, layer: RenderLayer): void {
  const items = blocksInLayer(doc, layer)
  for (let index = 0; index < items.length; index += 1) {
  const block = items[index]!.block
  if (index === 0 && (block.stackOrder ?? 0) === 0 && items.length === 1) continue
  block.stackOrder = index
  }
}

function setStackOrder(block: Block, value: number): void {
  if (value === 0) delete block.stackOrder
  else block.stackOrder = value
}

/** Reorder within the block's current render layer only. */
export function reorderBlockInLayer(doc: DiagramDocument, blockId: string, op: StackOp): boolean {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return false
  const layer = effectiveRenderLayer(block)
  normalizeLayerStack(doc, layer)
  const items = blocksInLayer(doc, layer)
  const index = items.findIndex((item) => item.block.id === blockId)
  if (index < 0) return false
  let target = index
  if (op === 'front') target = items.length - 1
  else if (op === 'back') target = 0
  else if (op === 'forward') target = Math.min(index + 1, items.length - 1)
  else if (op === 'backward') target = Math.max(index - 1, 0)
  if (target === index) return false
  const moving = items[index]!.block
  const other = items[target]!.block
  const tmp = moving.stackOrder ?? 0
  setStackOrder(moving, other.stackOrder ?? 0)
  setStackOrder(other, tmp)
  normalizeLayerStack(doc, layer)
  return true
}

export function setBlockRenderLayer(doc: DiagramDocument, blockId: string, layer: RenderLayer): boolean {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return false
  const before = effectiveRenderLayer(block)
  if (before === layer) return false
  if (layer === 'normal') delete block.renderLayer
  else block.renderLayer = layer
  const items = blocksInLayer(doc, layer)
  const max = items.reduce((value, item) => Math.max(value, item.block.stackOrder ?? 0), -1)
  setStackOrder(block, max + 1)
  normalizeLayerStack(doc, layer)
  return true
}

export function setBlockDiagramRole(
  doc: DiagramDocument,
  blockId: string,
  role: 'functional' | 'decorative',
): { ok: true } | { ok: false; message: string } {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return { ok: false, message: 'Block not found.' }
  if (role === 'decorative') {
    if (!canSetDiagramRole(doc, blockId, 'decorative')) {
      return { ok: false, message: 'A decorative block cannot have ports or wires.' }
    }
    block.diagramRole = 'decorative'
    if (!block.renderLayer || block.renderLayer === 'normal') {
      block.renderLayer = 'background'
      normalizeLayerStack(doc, 'background')
    }
    return { ok: true }
  }
  if (block.diagramRole === 'decorative') delete block.diagramRole
  return { ok: true }
}

export type BlockPlacementHints = {
  diagramRole?: 'decorative'
  renderLayer?: RenderLayer
}

export function setBlockLocked(doc: DiagramDocument, blockId: string, locked: boolean): boolean {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return false
  if (locked) block.locked = true
  else delete block.locked
  return true
}

export function setStrokesLocked(doc: DiagramDocument, strokeIds: string[], locked: boolean): number {
  const chosen = new Set(strokeIds)
  let count = 0
  for (const stroke of doc.strokes) {
    if (!chosen.has(stroke.id)) continue
    if (locked) stroke.locked = true
    else delete stroke.locked
    count += 1
  }
  return count
}

export function setGraphicPathsLocked(doc: DiagramDocument, pathIds: string[], locked: boolean): number {
  const chosen = new Set(pathIds)
  let count = 0
  for (const path of doc.graphicPaths) {
    if (!chosen.has(path.id)) continue
    if (locked) path.locked = true
    else delete path.locked
    count += 1
  }
  return count
}

export function isBlockLocked(block: Block): boolean {
  return block.locked === true
}

/** Topmost block at a world point (paint order), optionally filtered by lock state. */
export function blockIdAtPoint(
  doc: DiagramDocument,
  point: { x: number; y: number },
  options?: { lockedOnly?: boolean; unlockedOnly?: boolean },
): string | null {
  const ids = [...sortedBlockIdsForPaint(doc)].reverse()
  for (const id of ids) {
    const block = doc.blocks.find((item) => item.id === id)
    if (!block) continue
    if (options?.lockedOnly && !isBlockLocked(block)) continue
    if (options?.unlockedOnly && isBlockLocked(block)) continue
    if (point.x >= block.x && point.x <= block.x + block.width && point.y >= block.y && point.y <= block.y + block.height) {
      return id
    }
  }
  return null
}

export function applyPlacementHints(block: Block, hints?: BlockPlacementHints): void {
  if (!hints) return
  if (hints.diagramRole === 'decorative') {
    block.diagramRole = 'decorative'
    block.renderLayer = hints.renderLayer ?? 'background'
  } else if (hints.renderLayer) {
    block.renderLayer = hints.renderLayer
  }
}