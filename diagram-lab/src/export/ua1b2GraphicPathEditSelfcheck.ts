/**
 * UA1b.2 — graphic path geometry editing (pure model + export).
 */
import { addGraphicPath, applyGraphicPathSnapshot } from '../core/commands'
import { serialize, parseDocument } from '../core/document'
import { emptyDocument, resizeBoxProportional, resizeBoxUniform } from '../core/edit'
import { contentBounds } from '../core/navigate'
import { geometryBounds, paintBounds, worldVertices } from '../core/graphicPathGeometry'
import type { GraphicPathCommit } from '../core/graphicPathTool'
import {
  deleteVertexAt,
  insertVertexOnSegment,
  interactionBoundsBox,
  moveVertexWorld,
  validateVertexMove,
  resizeGraphicPathFromPointer,
  resizeHandlesForPath,
  snapshotGraphicPath,
  translateSnapshot,
} from '../core/graphicPathEdit'
import { exportSheetSvg } from './sheetSvgExport'

type Check = (ok: boolean, message: string) => void

function addFromWorld(
  doc: ReturnType<typeof emptyDocument>,
  world: { x: number; y: number }[],
  closed: boolean,
  mode: GraphicPathCommit['mode'],
) {
  const local = world.map((p) => ({ x: p.x - world[0]!.x, y: p.y - world[0]!.y }))
  return addGraphicPath(doc, {
    mode,
    closed,
    placement: { x: world[0]!.x, y: world[0]!.y },
    localPoints: local,
  })
}

export async function runUa1b2GraphicPathEditSelfcheck(check: Check): Promise<void> {
  const landscape = { x: 10, y: 20, width: 200, height: 80 }
  const r0 = landscape.width / landscape.height
  const prop = resizeBoxProportional(landscape, 'se', { x: 210, y: 100 }, false)
  check(Math.abs(prop.width / prop.height - r0) < 1e-6, 'resizeBoxProportional preserves landscape aspect')
  check(Math.abs(prop.width - prop.height) > 10, 'proportional is not square resize')
  const squareUniform = resizeBoxUniform(landscape, 'se', { x: 210, y: 100 }, false)
  check(
    Math.abs(squareUniform.width - squareUniform.height) < 1e-6,
    'resizeBoxUniform remains square (control)',
  )

  const doc = emptyDocument()
  const path = addFromWorld(
    doc,
    [
      { x: 100, y: 100 },
      { x: 200, y: 120 },
      { x: 180, y: 200 },
    ],
    false,
    'polyline',
  )
  const pathId = path.id
  const origin = snapshotGraphicPath(path)
  const moved = translateSnapshot(origin, 15, -10)
  check(applyGraphicPathSnapshot(doc, path.id, moved), 'translate applies')
  check(path.x === origin.x + 15 && path.y === origin.y - 10, 'placement delta only on move')
  check(
    JSON.stringify(path.points) === JSON.stringify(origin.points),
    'local vertices unchanged on whole-path move',
  )
  const styleStroke = path.style?.stroke
  const vtx = moveVertexWorld(moved, 1, { x: 220, y: 140 })
  check(!('reason' in vtx), 'vertex move valid')
  if (!('reason' in vtx)) {
    check(applyGraphicPathSnapshot(doc, path.id, vtx), 'vertex apply')
    check(path.x === moved.x && path.y === moved.y, 'placement unchanged on vertex move')
    const w = worldVertices(path)
    check(Math.hypot(w[1]!.x - 220, w[1]!.y - 140) < 1e-3, 'vertex at target world')
  }
  const beforeInsert = snapshotGraphicPath(path)
  const mid = { x: (worldVertices(path)[0]!.x + worldVertices(path)[1]!.x) / 2, y: (worldVertices(path)[0]!.y + worldVertices(path)[1]!.y) / 2 }
  const inserted = insertVertexOnSegment(beforeInsert, 0, mid)
  check(!('reason' in inserted), 'insert on segment')
  if (!('reason' in inserted)) {
    check(inserted.points.length === beforeInsert.points.length + 1, 'vertex count +1')
    applyGraphicPathSnapshot(doc, path.id, inserted)
  }
  const poly = addFromWorld(
    doc,
    [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 50 },
      { x: 0, y: 50 },
    ],
    true,
    'polygon',
  )
  const ps = snapshotGraphicPath(poly)
  const onClose = insertVertexOnSegment(ps, 3, { x: 25, y: 0 })
  check(!('reason' in onClose), 'insert on closing edge')
  const triangle = addFromWorld(
    doc,
    [
      { x: 300, y: 0 },
      { x: 350, y: 0 },
      { x: 325, y: 40 },
    ],
    true,
    'polygon',
  )
  const triSnap = snapshotGraphicPath(triangle)
  const rejectDel = deleteVertexAt(triSnap, 0)
  check('reason' in rejectDel, 'reject polygon vertex delete below 3')
  const open = addFromWorld(doc, [{ x: 10, y: 10 }, { x: 90, y: 10 }], false, 'line')
  const lineSnap = snapshotGraphicPath(open)
  const delEnd = deleteVertexAt(lineSnap, 1)
  check('reason' in delEnd, 'reject delete below 2 vertices')
  const h = addFromWorld(doc, [{ x: 0, y: 50 }, { x: 100, y: 50 }], false, 'line')
  const hSnap = snapshotGraphicPath(h)
  const hWorld = worldVertices(h)
  const ibox = interactionBoundsBox(h, 8)
  const handles = resizeHandlesForPath(h)
  check(handles.includes('e') && handles.includes('w') && !handles.includes('n'), 'horizontal line axis handles')
  const scaled = resizeGraphicPathFromPointer(
    hSnap,
    hWorld.map((p) => ({ ...p })),
    ibox,
    'e',
    { x: 150, y: 50 },
    false,
    8,
    false,
    8,
  )
  check(!('reason' in scaled), 'horizontal resize')
  if (!('reason' in scaled)) {
    applyGraphicPathSnapshot(doc, h.id, scaled)
    const hw = worldVertices(h)
    check(hw[1]!.x > hWorld[1]!.x && Math.abs(hw[1]!.y - hWorld[1]!.y) < 1e-2, 'horizontal scale preserves y')
  }
  const neg = addGraphicPath(doc, {
    mode: 'polyline',
    closed: false,
    placement: { x: 40, y: 40 },
    localPoints: [
      { x: -20, y: -5 },
      { x: 30, y: 10 },
    ],
  })
  check(neg.points[0]!.x < 0, 'negative local coords persist')
  const roundTrip = parseDocument(serialize(doc))
  const back = roundTrip.graphicPaths.find((item) => item.id === path.id)
  check(Boolean(back), 'save/reopen path')
  check(roundTrip.segments.length === doc.segments.length, 'electrical topology invariance')
  const exported = await exportSheetSvg(roundTrip, null)
  const svg = exported.svg
  check(!svg.includes('graphic-path-edit'), 'export omits edit overlay')
  check(svg.includes('<polyline') || svg.includes('<polygon'), 'export includes path geometry')
  check(Number.isFinite(contentBounds(roundTrip).width), 'content bounds finite')
  check(Number.isFinite(paintBounds(path).width), 'paint bounds finite')
  check(path.style?.stroke === styleStroke, 'style preserved through edits')
  check(path.id === pathId, 'stable object identity')
  const coinSnap = snapshotGraphicPath(path)
  const w1 = worldVertices(path)
  const onTop = validateVertexMove(coinSnap, 1, {
    x: coinSnap.points[0]!.x,
    y: coinSnap.points[0]!.y,
  })
  check(!onTop.ok, 'reject vertex move onto another vertex')
  if (!onTop.ok) {
    check(coinSnap.points.length === path.points.length, 'vertex count unchanged after rejected move')
  }

  const rect = addFromWorld(
    doc,
    [
      { x: 50, y: 50 },
      { x: 250, y: 50 },
      { x: 250, y: 130 },
      { x: 50, y: 130 },
    ],
    true,
    'polygon',
  )
  const rectSnap = snapshotGraphicPath(rect)
  const rectWorld = worldVertices(rect)
  const rectIbox = interactionBoundsBox(rect, 8)
  const aspect0 = rectIbox.width / rectIbox.height
  const propPath = resizeGraphicPathFromPointer(
    rectSnap,
    rectWorld.map((p) => ({ ...p })),
    rectIbox,
    'se',
    { x: rectIbox.x + rectIbox.width * 1.25, y: rectIbox.y + rectIbox.height * 1.25 },
    false,
    8,
    true,
    8,
  )
  check(!('reason' in propPath), 'uniform graphic path resize applies')
  if (!('reason' in propPath)) {
    applyGraphicPathSnapshot(doc, rect.id, propPath)
    const rectBounds = geometryBounds(rect)
    const aspect1 = rectBounds.width / rectBounds.height
    check(Math.abs(aspect1 - aspect0) < 0.05, 'graphic path proportional resize preserves aspect')
    check(rect.points.length === 4, 'vertex count after proportional resize')
  }
}