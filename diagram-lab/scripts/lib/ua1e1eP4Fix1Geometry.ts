/**
 * UA1e.1e P4 Fix-1 — canonical vs visible geometry helpers (headless + DOM).
 */

import type { DiagramDocument } from '../../src/core/document'
import { worldVertices } from '../../src/core/graphicPathGeometry'

function centroid(points: Array<{ x: number; y: number }>): { x: number; y: number } {
  if (points.length === 0) return { x: 0, y: 0 }
  let sx = 0
  let sy = 0
  for (const p of points) {
    sx += p.x
    sy += p.y
  }
  return { x: sx / points.length, y: sy / points.length }
}

export function blockCenter(doc: DiagramDocument, blockId: string): { x: number; y: number } {
  const block = doc.blocks.find((b) => b.id === blockId)
  if (!block) throw new Error(`block ${blockId} missing`)
  return { x: block.x + block.width / 2, y: block.y + block.height / 2 }
}

export function graphicPathCenter(doc: DiagramDocument, pathId: string): { x: number; y: number } {
  const path = doc.graphicPaths.find((p) => p.id === pathId)
  if (!path) throw new Error(`graphicPath ${pathId} missing`)
  return centroid(worldVertices(path))
}

export function strokeCenter(doc: DiagramDocument, strokeId: string): { x: number; y: number } {
  const stroke = doc.strokes.find((s) => s.id === strokeId)
  if (!stroke) throw new Error(`stroke ${strokeId} missing`)
  return centroid(stroke.points)
}

export function translationDelta(
  from: { x: number; y: number },
  to: { x: number; y: number },
): { dx: number; dy: number } {
  return { dx: to.x - from.x, dy: to.y - from.y }
}

export function assertUniformTranslation(
  issues: string[],
  label: string,
  deltas: Array<{ dx: number; dy: number }>,
  expectedDx: number,
  expectedDy: number,
  tolerance = 0.75,
): void {
  for (let i = 0; i < deltas.length; i += 1) {
    const d = deltas[i]!
    if (Math.abs(d.dx - expectedDx) > tolerance || Math.abs(d.dy - expectedDy) > tolerance) {
      issues.push(`${label}: translation[${i}] (${d.dx.toFixed(2)},${d.dy.toFixed(2)}) expected (${expectedDx},${expectedDy})`)
    }
  }
  if (deltas.length >= 2) {
    const d0 = deltas[0]!
    for (let i = 1; i < deltas.length; i += 1) {
      const di = deltas[i]!
      if (Math.abs(di.dx - d0.dx) > tolerance || Math.abs(di.dy - d0.dy) > tolerance) {
        issues.push(`${label}: non-uniform Δ across kinds (0 vs ${i})`)
        break
      }
    }
  }
}

/** In-browser: visible path center from rendered polyline/polygon (world SVG coords). */
export const visibleGraphicPathCenterFn = (pathId: string) => {
  const el = document.querySelector<SVGGeometryElement>(
    `.graphic-path[data-graphic-path-id="${pathId}"], polyline.graphic-path[data-graphic-path-id="${pathId}"]`,
  )
  if (!el) return null
  const raw = el.getAttribute('points')
  if (!raw) return null
  const pts = raw
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [xs, ys] = pair.split(',')
      return { x: Number(xs), y: Number(ys) }
    })
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
  if (pts.length === 0) return null
  let sx = 0
  let sy = 0
  for (const p of pts) {
    sx += p.x
    sy += p.y
  }
  return { x: sx / pts.length, y: sy / pts.length }
}

export const visibleStrokeCenterFromPathFn = (strokeId: string) => {
  const el = document.querySelector<SVGPathElement>(`path.ink[data-stroke-id="${strokeId}"]`)
  if (!el) return null
  try {
    const box = el.getBBox()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  } catch {
    return null
  }
}

export const selectionChromeCenterFn = (kind: 'graphicPath' | 'stroke', id: string) => {
  const sel =
    kind === 'graphicPath'
      ? `[data-graphic-path-selection-chrome][data-graphic-path-id="${id}"] rect.object-selection-frame`
      : `[data-stroke-selection-chrome][data-stroke-id="${id}"] rect.object-selection-frame`
  const rect = document.querySelector<SVGRectElement>(sel)
  if (!rect) return null
  const x = Number(rect.getAttribute('x'))
  const y = Number(rect.getAttribute('y'))
  const w = Number(rect.getAttribute('width'))
  const h = Number(rect.getAttribute('height'))
  if (![x, y, w, h].every(Number.isFinite)) return null
  return { x: x + w / 2, y: y + h / 2 }
}