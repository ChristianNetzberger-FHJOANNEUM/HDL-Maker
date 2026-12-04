import type { Point } from './document'
import { canonicalizeGraphicPathFromWorld, removeConsecutiveDuplicates, type GraphicPathMode } from './graphicPathValidation'

export const GRAPHIC_PATH_DRAW_HINT =
  'LMB: Add point | Double-click or Enter: Finish | Esc: Cancel | Backspace: Undo point'

export type GraphicPathDraft = {
  mode: GraphicPathMode
  worldPoints: Point[]
}

export function startGraphicPathDraft(mode: GraphicPathMode, first: Point): GraphicPathDraft {
  return { mode, worldPoints: [{ ...first }] }
}

export function undoGraphicPathStep(draft: GraphicPathDraft): { draft: GraphicPathDraft | null; cancelled: boolean } {
  if (draft.worldPoints.length <= 1) return { draft: null, cancelled: true }
  return {
    draft: { ...draft, worldPoints: draft.worldPoints.slice(0, -1) },
    cancelled: false,
  }
}

export function appendGraphicPathVertex(draft: GraphicPathDraft, world: Point): GraphicPathDraft {
  const worldPoints = removeConsecutiveDuplicates([...draft.worldPoints, world])
  return { ...draft, worldPoints }
}

export type GraphicPathCommit = {
  mode: GraphicPathMode
  closed: boolean
  placement: Point
  localPoints: Point[]
}

export function tryCommitGraphicPathDraft(draft: GraphicPathDraft, forceClose = false): { commit: GraphicPathCommit | null; reason: string } {
  const closed = draft.mode === 'polygon' || forceClose
  const result = canonicalizeGraphicPathFromWorld(draft.worldPoints, draft.mode, closed)
  if (!result.ok) return { commit: null, reason: result.reason }
  return {
    commit: {
      mode: draft.mode,
      closed: result.closed,
      placement: result.placement,
      localPoints: result.localPoints,
    },
    reason: '',
  }
}

/** Polygon closure: click near first vertex in world space. */
export function shouldClosePolygon(
  draft: GraphicPathDraft,
  world: Point,
  toleranceWorld: number,
): boolean {
  if (draft.mode !== 'polygon' || draft.worldPoints.length < 3) return false
  const first = draft.worldPoints[0]!
  return Math.hypot(world.x - first.x, world.y - first.y) <= toleranceWorld
}