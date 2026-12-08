/**
 * UA1e.1d Gate 32e — wired fixture (G1/G2 acceptance + decorative paths/strokes).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../../src/core/component'
import type { DiagramDocument } from '../../src/core/document'
import { portAnchor } from '../../src/core/geometry'
import { parseProject, serializeProject } from '../../src/core/project'
import { g1g2AcceptanceProject } from '../../src/core/g1g2Acceptance'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')

export type Ua1e1dConnectivityFoundation = {
  json: string
  wiredBlockIds: string[]
  w1BlockId: string
  w2BlockId: string
  hierarchyBlockId: string | null
  graphicPathId: string
  strokeId: string
  /** P3 bench: bus fan-out junction */
  junctionId: string
  doglegSegmentId: string
  freeStubSegmentId: string
  labeledSegmentId: string
  externalSegmentId: string
}

/** P3-only augmentations on the G1/G2 wired sheet (dogleg + sticky free-end probe). */
function augmentConnectivityFoundationForP3(root: DiagramDocument, w2BlockId: string): {
  junctionId: string
  doglegSegmentId: string
  freeStubSegmentId: string
  labeledSegmentId: string
  externalSegmentId: string
} {
  const junction = root.junctions[0]
  if (!junction) throw new Error('P3 augment: junction missing')

  const segW1j = root.segments.find((s) => s.id === 'seg_w1_j')
  if (!segW1j || segW1j.points.length < 2) throw new Error('P3 augment: seg_w1_j missing')
  const [ea, eb] = [segW1j.points[0]!, segW1j.points[segW1j.points.length - 1]!]
  const midX = (ea.x + eb.x) / 2
  segW1j.points = [
    { ...ea },
    { x: midX, y: ea.y },
    { x: midX, y: eb.y },
    { ...eb },
  ]

  const segStub = root.segments.find((s) => s.id === 'seg_stub')
  if (!segStub || segStub.end.kind !== 'free') throw new Error('P3 augment: seg_stub free end missing')
  const w2In = root.ports.find((p) => p.blockId === w2BlockId && (p.symbolPortId === 'pinL' || p.name === 'in'))
  const w2Anchor = w2In ? portAnchor(root, w2In.id) : null
  if (w2Anchor) {
    const sticky = { x: w2Anchor.x - 14, y: w2Anchor.y + 6 }
    segStub.points = [segStub.points[0]!, sticky]
    segStub.end = { kind: 'free', x: sticky.x, y: sticky.y }
  }

  return {
    junctionId: junction.id,
    doglegSegmentId: segW1j.id,
    freeStubSegmentId: segStub.id,
    labeledSegmentId: 'seg_w1_j',
    externalSegmentId: 'seg_ext',
  }
}

export function buildUa1e1dConnectivityFoundation(): Ua1e1dConnectivityFoundation {
  const project = parseProject(serializeProject(g1g2AcceptanceProject()))
  const root = documentById(project, project.rootDocumentId)
  if (!root) throw new Error('32e root sheet missing')

  const paths = parseProject(readFileSync(UA1B3_FIXTURE, 'utf8')).documents[0]?.graphicPaths ?? []
  const strokes = parseProject(readFileSync(UA1B4_FIXTURE, 'utf8')).documents[0]?.strokes ?? []
  root.graphicPaths = paths.map((p) => ({ ...p }))
  root.strokes = strokes.map((s) => ({ ...s, points: s.points.map((pt) => ({ ...pt })) }))

  const wired = root.groups.find((g) => g.name === 'Wired')
  if (!wired || wired.blockIds.length < 2) throw new Error('32e Wired group missing')
  const w1 = root.blocks.find((b) => b.name === 'W1')
  const w2 = root.blocks.find((b) => b.name === 'W2')
  if (!w1 || !w2) throw new Error('32e W1/W2 blocks missing')
  const u1 = root.blocks.find((b) => b.name === 'U1') ?? null
  const graphicPathId = root.graphicPaths[0]?.id
  const strokeId = root.strokes[0]?.id
  if (!graphicPathId || !strokeId) throw new Error('32e decorative ids missing')

  const p3 = augmentConnectivityFoundationForP3(root, w2.id)

  return {
    json: serializeProject(project),
    wiredBlockIds: [...wired.blockIds],
    w1BlockId: w1.id,
    w2BlockId: w2.id,
    hierarchyBlockId: u1?.id ?? null,
    graphicPathId,
    strokeId,
    ...p3,
  }
}