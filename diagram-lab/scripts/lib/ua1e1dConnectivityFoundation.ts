/**
 * UA1e.1d Gate 32e — wired fixture (G1/G2 acceptance + decorative paths/strokes).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../../src/core/component'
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

  return {
    json: serializeProject(project),
    wiredBlockIds: [...wired.blockIds],
    w1BlockId: w1.id,
    w2BlockId: w2.id,
    hierarchyBlockId: u1?.id ?? null,
    graphicPathId,
    strokeId,
  }
}