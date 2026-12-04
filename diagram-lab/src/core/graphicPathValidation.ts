import type { Point } from './document'

const EPS = 1e-6

export function pointsDistinct(points: Point[], minDistance = 0.5): boolean {
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      if (Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y) < minDistance) return false
    }
  }
  return true
}

export function removeConsecutiveDuplicates(points: Point[], minDistance = 0.5): Point[] {
  if (points.length === 0) return []
  const out: Point[] = [points[0]!]
  for (let i = 1; i < points.length; i += 1) {
    const prev = out[out.length - 1]!
    const cur = points[i]!
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) >= minDistance) out.push(cur)
  }
  return out
}

/** True when all points lie on one line (degenerate polygon). */
export function areCollinear(points: Point[]): boolean {
  if (points.length < 3) return true
  const [a, b, ...rest] = points
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < EPS) return true
  for (const p of rest) {
    const cross = Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx)
    if (cross / len > 0.5) return false
  }
  return true
}

export type GraphicPathMode = 'line' | 'polyline' | 'polygon'

export type PathValidationResult =
  | { ok: true; closed: boolean; localPoints: Point[]; placement: Point }
  | { ok: false; reason: string }

/**
 * Build canonical placement + local vertices from world-space draft points.
 * Placement origin = first vertex; no silent rebase on later edits.
 */
export function canonicalizeGraphicPathFromWorld(
  worldPoints: Point[],
  mode: GraphicPathMode,
  closed: boolean,
): PathValidationResult {
  const cleaned = removeConsecutiveDuplicates(worldPoints)
  if (cleaned.length === 0) return { ok: false, reason: 'No vertices.' }
  if (!cleaned.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) {
    return { ok: false, reason: 'Non-finite coordinates.' }
  }

  const placement = { x: cleaned[0]!.x, y: cleaned[0]!.y }
  const localPoints = cleaned.map((p) => ({ x: p.x - placement.x, y: p.y - placement.y }))

  if (mode === 'line') {
    if (localPoints.length !== 2) return { ok: false, reason: 'A line needs exactly two distinct vertices.' }
    if (Math.hypot(localPoints[1]!.x, localPoints[1]!.y) < 0.5) {
      return { ok: false, reason: 'Line vertices must be distinct.' }
    }
    return { ok: true, closed: false, localPoints, placement }
  }

  if (mode === 'polyline') {
    if (localPoints.length < 2) return { ok: false, reason: 'An open polyline needs at least two vertices.' }
    if (!pointsDistinct(localPoints)) return { ok: false, reason: 'Duplicate vertices.' }
    return { ok: true, closed: false, localPoints, placement }
  }

  if (localPoints.length < 3) return { ok: false, reason: 'A polygon needs at least three vertices.' }
  if (!pointsDistinct(localPoints)) return { ok: false, reason: 'Duplicate vertices.' }
  if (areCollinear(localPoints)) return { ok: false, reason: 'Polygon vertices must not be collinear.' }
  return { ok: true, closed: true, localPoints, placement }
}