/**
 * UA1e.1e — universal geometry operations coordinator (framework-independent).
 */

import { applyGraphicPathSnapshot, applyStrokeSnapshot } from './commands'
import type { DiagramDocument } from './document'
import { snapValue } from './edit'
import { collectiveTranslateSnapshots } from './graphicPathCollectiveEdit'
import { geometryBounds } from './graphicPathGeometry'
import { snapshotGraphicPath, type GraphicPathSnapshot } from './graphicPathEdit'
import { moveBlocksGroup } from './geometry'
import { refsPermittedForOperation } from './selectionCapabilities'
import { snapshotStroke, translateStrokeSnapshot, type StrokeSnapshot } from './strokeObjectEdit'
import { idsOfKind, normalizeRefs, type ObjectRef } from './universalSelection'

/** World-space keyboard nudge step (zoom-independent). */
export const NUDGE_STEP_WORLD = 20

export type GeometryPlanNoop = { kind: 'noop'; reason: string; status: string }

export type GeometryPlanMutate = {
  kind: 'mutate'
  label: string
  status: string
  apply: (draft: DiagramDocument) => void
}

export type GeometryPlan = GeometryPlanNoop | GeometryPlanMutate

export type MovableBBox = { minX: number; minY: number }

function strokeWorldBounds(doc: DiagramDocument, strokeId: string): MovableBBox | null {
  const stroke = doc.strokes.find((s) => s.id === strokeId)
  if (!stroke || stroke.points.length === 0) return null
  let minX = stroke.points[0]!.x
  let minY = stroke.points[0]!.y
  for (const p of stroke.points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
  }
  return { minX, minY }
}

function blockTopLeft(doc: DiagramDocument, blockId: string): MovableBBox | null {
  const block = doc.blocks.find((b) => b.id === blockId)
  if (!block) return null
  return { minX: block.x, minY: block.y }
}

function pathTopLeft(doc: DiagramDocument, pathId: string): MovableBBox | null {
  const path = doc.graphicPaths.find((p) => p.id === pathId)
  if (!path) return null
  const g = geometryBounds(path)
  return { minX: g.x, minY: g.y }
}

/** Union top-left of movable participants (locked excluded). Deterministic via sorted ids. */
export function movableUnionTopLeft(doc: DiagramDocument, movable: readonly ObjectRef[]): MovableBBox | null {
  const sorted = [...normalizeRefs(movable)].sort((a, b) => `${a.kind}:${a.id}`.localeCompare(`${b.kind}:${b.id}`))
  let minX = Infinity
  let minY = Infinity
  for (const ref of sorted) {
    let corner: MovableBBox | null = null
    if (ref.kind === 'block') corner = blockTopLeft(doc, ref.id)
    else if (ref.kind === 'graphicPath') corner = pathTopLeft(doc, ref.id)
    else corner = strokeWorldBounds(doc, ref.id)
    if (!corner) continue
    minX = Math.min(minX, corner.minX)
    minY = Math.min(minY, corner.minY)
  }
  if (!Number.isFinite(minX)) return null
  return { minX, minY }
}

/**
 * Pointer-move snap correction (P2): both axes at movable union top-left.
 * Preview uses raw Δ; commit applies this when snap is enabled.
 */
export function effectivePointerMoveDelta(
  anchor: MovableBBox,
  rawDx: number,
  rawDy: number,
  snapEnabled: boolean,
  snapSpacing: number,
): { dx: number; dy: number } {
  if (!snapEnabled) return { dx: rawDx, dy: rawDy }
  const targetX = snapValue(anchor.minX + rawDx, true, snapSpacing)
  const targetY = snapValue(anchor.minY + rawDy, true, snapSpacing)
  return { dx: targetX - anchor.minX, dy: targetY - anchor.minY }
}

/**
 * Snap correction on the active axis only (§14.1).
 * Horizontal nudge: snap corrected Δx only; vertical: Δy only.
 */
export function effectiveNudgeDelta(
  anchor: MovableBBox,
  rawDx: number,
  rawDy: number,
  snapEnabled: boolean,
  snapSpacing: number,
): { dx: number; dy: number } {
  if (!snapEnabled) return { dx: rawDx, dy: rawDy }
  if (rawDx !== 0 && rawDy === 0) {
    const target = snapValue(anchor.minX + rawDx, true, snapSpacing)
    return { dx: target - anchor.minX, dy: 0 }
  }
  if (rawDy !== 0 && rawDx === 0) {
    const target = snapValue(anchor.minY + rawDy, true, snapSpacing)
    return { dx: 0, dy: target - anchor.minY }
  }
  return { dx: rawDx, dy: rawDy }
}

export type MixedMoveBaselines = {
  blocks: Map<string, { x: number; y: number }>
  paths: Map<string, GraphicPathSnapshot>
  strokes: Map<string, StrokeSnapshot>
}

/** Immutable gesture baseline snapshots for mixed pointer move (preview + commit). */
export function captureMixedMoveBaselines(
  doc: DiagramDocument,
  movable: readonly ObjectRef[],
): MixedMoveBaselines {
  const blocks = new Map<string, { x: number; y: number }>()
  const paths = new Map<string, GraphicPathSnapshot>()
  const strokes = new Map<string, StrokeSnapshot>()
  for (const ref of normalizeRefs(movable)) {
    if (ref.kind === 'block') {
      const block = doc.blocks.find((b) => b.id === ref.id)
      if (block && !block.locked) blocks.set(ref.id, { x: block.x, y: block.y })
    } else if (ref.kind === 'graphicPath') {
      const path = doc.graphicPaths.find((p) => p.id === ref.id)
      if (path && !path.locked) paths.set(ref.id, snapshotGraphicPath(path))
    } else {
      const stroke = doc.strokes.find((s) => s.id === ref.id)
      if (stroke && !stroke.locked) strokes.set(ref.id, snapshotStroke(stroke))
    }
  }
  return { blocks, paths, strokes }
}

/** Apply rigid Δ from captured baselines (not from current draft positions). */
export function applyMixedMoveFromBaselines(
  draft: DiagramDocument,
  movable: readonly ObjectRef[],
  baselines: MixedMoveBaselines,
  dx: number,
  dy: number,
): void {
  if (dx === 0 && dy === 0) return
  const refs = normalizeRefs(movable)
  const blockIds = idsOfKind(refs, 'block')
  if (blockIds.length > 0) {
    const placements = new Map<string, { x: number; y: number }>()
    for (const id of blockIds) {
      const origin = baselines.blocks.get(id)
      if (!origin) continue
      placements.set(id, { x: origin.x + dx, y: origin.y + dy })
    }
    if (placements.size > 0) moveBlocksGroup(draft, placements)
  }
  const pathIds = idsOfKind(refs, 'graphicPath').filter((id) => baselines.paths.has(id))
  if (pathIds.length > 0) {
    const origins = new Map<string, GraphicPathSnapshot>()
    for (const id of pathIds) {
      const snap = baselines.paths.get(id)
      if (snap) origins.set(id, snap)
    }
    const moved = collectiveTranslateSnapshots(origins, dx, dy)
    for (const [id, snap] of moved) applyGraphicPathSnapshot(draft, id, snap)
  }
  for (const id of idsOfKind(refs, 'stroke')) {
    const origin = baselines.strokes.get(id)
    if (!origin) continue
    applyStrokeSnapshot(draft, id, translateStrokeSnapshot(origin, dx, dy))
  }
}

export function applyRigidTranslation(
  draft: DiagramDocument,
  movable: readonly ObjectRef[],
  dx: number,
  dy: number,
): void {
  if (dx === 0 && dy === 0) return
  const refs = normalizeRefs(movable)
  const blockIds = idsOfKind(refs, 'block')
  const pathIds = idsOfKind(refs, 'graphicPath')
  const strokeIds = idsOfKind(refs, 'stroke')

  if (blockIds.length > 0) {
    const placements = new Map<string, { x: number; y: number }>()
    for (const id of blockIds) {
      const block = draft.blocks.find((b) => b.id === id)
      if (!block || block.locked) continue
      placements.set(id, { x: block.x + dx, y: block.y + dy })
    }
    if (placements.size > 0) moveBlocksGroup(draft, placements)
  }

  if (pathIds.length > 0) {
    const origins = new Map<string, GraphicPathSnapshot>()
    for (const id of pathIds) {
      const path = draft.graphicPaths.find((p) => p.id === id)
      if (!path || path.locked) continue
      origins.set(id, snapshotGraphicPath(path))
    }
    const moved = collectiveTranslateSnapshots(origins, dx, dy)
    for (const [id, snap] of moved) applyGraphicPathSnapshot(draft, id, snap)
  }

  if (strokeIds.length > 0) {
    for (const id of strokeIds) {
      const stroke = draft.strokes.find((s) => s.id === id)
      if (!stroke || stroke.locked) continue
      const snap = snapshotStroke(stroke)
      applyStrokeSnapshot(draft, id, translateStrokeSnapshot(snap, dx, dy))
    }
  }
}

function nudgeStatus(count: number): string {
  return count === 1 ? 'Object nudged.' : `Nudged ${count} objects.`
}

export function planMixedNudge(
  doc: DiagramDocument,
  refs: readonly ObjectRef[],
  rawDx: number,
  rawDy: number,
  snapEnabled: boolean,
  snapSpacing: number,
): GeometryPlan {
  const existing = normalizeRefs(refs).filter((r) => {
    if (r.kind === 'block') return doc.blocks.some((b) => b.id === r.id)
    if (r.kind === 'graphicPath') return doc.graphicPaths.some((p) => p.id === r.id)
    return doc.strokes.some((s) => s.id === r.id)
  })
  if (existing.length === 0) {
    return { kind: 'noop', reason: '', status: '' }
  }
  const movable = refsPermittedForOperation(doc, existing, 'nudge')
  if (movable.length === 0) {
    return { kind: 'noop', reason: 'Locked objects cannot be moved.', status: 'Locked objects cannot be moved.' }
  }
  const anchor = movableUnionTopLeft(doc, movable)
  if (!anchor) {
    return { kind: 'noop', reason: '', status: '' }
  }
  const { dx, dy } = effectiveNudgeDelta(anchor, rawDx, rawDy, snapEnabled, snapSpacing)
  if (dx === 0 && dy === 0) {
    return { kind: 'noop', reason: '', status: '' }
  }
  const count = movable.length
  return {
    kind: 'mutate',
    label: count > 1 ? 'Nudge selection' : 'Nudge',
    status: nudgeStatus(count),
    apply: (draft) => {
      applyRigidTranslation(draft, movable, dx, dy)
    },
  }
}