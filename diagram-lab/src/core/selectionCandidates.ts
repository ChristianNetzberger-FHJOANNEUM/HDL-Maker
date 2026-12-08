/**
 * UA1e.1c — universal marquee / select-all candidate aggregation (framework-independent).
 */

import type { DiagramDocument } from './document'
import { geometryBounds } from './graphicPathGeometry'
import { strokeGeometryBounds } from './strokeObjectEdit'
import { normalizeRefs, type ObjectRef } from './universalSelection'

export type MarqueeWorldBox = { x1: number; y1: number; x2: number; y2: number }

function boundsIntersect(
  g: { x: number; y: number; width: number; height: number },
  box: MarqueeWorldBox,
): boolean {
  const w = Math.max(g.width, 0)
  const h = Math.max(g.height, 0)
  return g.x < box.x2 && g.x + w > box.x1 && g.y < box.y2 && g.y + h > box.y1
}

function blockIntersects(
  block: { x: number; y: number; width: number; height: number },
  box: MarqueeWorldBox,
): boolean {
  return block.x < box.x2 && block.x + block.width > box.x1 && block.y < box.y2 && block.y + block.height > box.y1
}

export function includeInMarqueeCandidate(locked: boolean | undefined, includeLocked: boolean): boolean {
  if (locked === true && !includeLocked) return false
  return true
}

/** Collect typed refs whose bounds intersect the marquee (intersection rule — D1). */
export function marqueeCandidateRefs(doc: DiagramDocument, box: MarqueeWorldBox, includeLocked: boolean): ObjectRef[] {
  const refs: ObjectRef[] = []
  for (const block of doc.blocks) {
    if (!includeInMarqueeCandidate(block.locked, includeLocked)) continue
    if (blockIntersects(block, box)) refs.push({ kind: 'block', id: block.id })
  }
  for (const path of doc.graphicPaths) {
    if (!includeInMarqueeCandidate(path.locked, includeLocked)) continue
    if (boundsIntersect(geometryBounds(path), box)) refs.push({ kind: 'graphicPath', id: path.id })
  }
  for (const stroke of doc.strokes) {
    if (!includeInMarqueeCandidate(stroke.locked, includeLocked)) continue
    if (boundsIntersect(strokeGeometryBounds(stroke), box)) refs.push({ kind: 'stroke', id: stroke.id })
  }
  return normalizeRefs(refs)
}

/** All unlocked blocks, graphic paths, and strokes on the sheet (D2). */
export function selectAllUnlockedObjectRefs(doc: DiagramDocument): ObjectRef[] {
  const refs: ObjectRef[] = []
  for (const block of doc.blocks) {
    if (block.locked !== true) refs.push({ kind: 'block', id: block.id })
  }
  for (const path of doc.graphicPaths) {
    if (path.locked !== true) refs.push({ kind: 'graphicPath', id: path.id })
  }
  for (const stroke of doc.strokes) {
    if (stroke.locked !== true) refs.push({ kind: 'stroke', id: stroke.id })
  }
  return normalizeRefs(refs)
}

export function applyBlockGroupExpansion(doc: DiagramDocument, refs: readonly ObjectRef[], expandBlockIds: (ids: string[]) => string[]): ObjectRef[] {
  const blockIds = refs.filter((r) => r.kind === 'block').map((r) => r.id)
  const expanded = expandBlockIds(blockIds)
  const other = refs.filter((r) => r.kind !== 'block')
  return normalizeRefs([...other, ...expanded.map((id) => ({ kind: 'block', id }) as ObjectRef)])
}