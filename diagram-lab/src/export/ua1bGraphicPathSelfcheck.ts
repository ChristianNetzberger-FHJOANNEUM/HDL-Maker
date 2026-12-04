/**
 * UA1b.1 — graphic path model, migration, geometry, export smoke.
 */
import { addGraphicPath, removeGraphicPath } from '../core/commands'
import { serialize, parseDocument, SCHEMA_VERSION, SUPPORTED_DIAGRAM_SCHEMA_VERSIONS } from '../core/document'
import { emptyDocument } from '../core/edit'
import { contentBounds } from '../core/navigate'
import {
  geometryBounds,
  graphicPathAtPoint,
  hitToleranceWorld,
  paintBounds,
  worldVertices,
} from '../core/graphicPathGeometry'
import { canonicalizeGraphicPathFromWorld } from '../core/graphicPathValidation'
import type { GraphicPathCommit } from '../core/graphicPathTool'
import { exportSheetSvg } from './sheetSvgExport'

type Check = (ok: boolean, message: string) => void

export async function runUa1bGraphicPathSelfcheck(check: Check): Promise<void> {
  check(SCHEMA_VERSION === 2, 'schema version 2')
  check(SUPPORTED_DIAGRAM_SCHEMA_VERSIONS.includes(1), 'v1 supported on parse')

  const v1Json = JSON.stringify({
    schemaVersion: 1,
    id: 'doc_v1',
    blocks: [],
    symbols: [],
    assets: [],
    ports: [],
    nets: [],
    junctions: [],
    segments: [],
    labels: [],
    strokes: [],
    groups: [],
    extensions: {},
  })
  const migrated = parseDocument(v1Json)
  check(migrated.schemaVersion === 2, 'v1 upgrades to v2 in memory')
  check(migrated.graphicPaths.length === 0, 'v1 graphicPaths default empty')
  check(serialize(migrated).includes('"schemaVersion":2'), 'serialize writes v2')

  let threw = false
  try {
    parseDocument(JSON.stringify({ schemaVersion: 99, id: 'x', blocks: [] }))
  } catch {
    threw = true
  }
  check(threw, 'unsupported schema throws')

  const doc = emptyDocument()
  const commit: GraphicPathCommit = {
    mode: 'line',
    closed: false,
    placement: { x: 10, y: 20 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 40, y: 30 },
    ],
  }
  const path = addGraphicPath(doc, commit)
  check(path.style?.stroke === '#243140', 'persisted default stroke')
  const world = worldVertices(path)
  check(world[1]!.x === 50 && world[1]!.y === 50, 'world vertices')

  const hLine = canonicalizeGraphicPathFromWorld(
    [
      { x: 0, y: 100 },
      { x: 80, y: 100 },
    ],
    'line',
    false,
  )
  check(hLine.ok === true, 'horizontal line valid')
  if (hLine.ok) {
    const horizontal = {
      ...path,
      id: 'gph_h',
      x: hLine.placement.x,
      y: hLine.placement.y,
      points: hLine.localPoints,
      closed: false,
    }
    const gb = geometryBounds(horizontal)
    check(gb.height === 0, 'geometry bounds zero height for horizontal line')
    const pb = paintBounds(horizontal)
    check(pb.height > 0, 'paint bounds non-zero height')
  }

  const tri = canonicalizeGraphicPathFromWorld(
    [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 30, y: 50 },
    ],
    'polygon',
    true,
  )
  check(tri.ok === true, 'triangle polygon')

  const col = canonicalizeGraphicPathFromWorld(
    [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
    ],
    'polygon',
    true,
  )
  check(col.ok === false, 'collinear polygon rejected')

  const tol = hitToleranceWorld(2, 16, 1.4)
  check(tol < 10 && tol > 7, 'hit tolerance scales with zoom')
  const pick = graphicPathAtPoint(doc, { x: 30, y: 32 }, 1)
  check(pick?.id === path.id, 'pick path along segment')

  const onlyPath = emptyDocument()
  addGraphicPath(onlyPath, {
    mode: 'line',
    closed: false,
    placement: { x: -20, y: 5 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
  })
  const fit = contentBounds(onlyPath)
  check(fit.width > 50, 'contentBounds includes path-only sheet')

  removeGraphicPath(doc, path.id)
  const roundTrip = parseDocument(serialize(doc))
  check(roundTrip.graphicPaths.length === 0, 'round trip delete')

  addGraphicPath(doc, commit)
  const exported = await exportSheetSvg(doc, null)
  check(exported.svg.includes('data-layer="graphic"'), 'export graphic layer')
  check(exported.svg.includes('polyline'), 'export polyline')
  check(!exported.svg.includes('graphic-path-hit'), 'no hit geometry in export')
}