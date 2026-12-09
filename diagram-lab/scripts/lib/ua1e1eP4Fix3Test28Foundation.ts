/**
 * UA1e.1e P4 Fix-3 — user test28 layout (G1/G2 + artwork; locked paths/strokes).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseProject, serializeProject } from '../../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const FIXTURE = join(ROOT, 'export-artifacts', 'ua1e1e-manual', 'wired-connectivity.project.json')

export type Ua1e1eP4Fix3Test28Foundation = {
  json: string
  u1BlockId: string
  w1BlockId: string
  w2BlockId: string
  extBlockId: string
  gfxAId: string
  gfxBId: string
  graphicPathIds: string[]
  strokeIds: string[]
  childDocumentId: string
}

export function buildUa1e1eP4Fix3Test28Foundation(): Ua1e1eP4Fix3Test28Foundation {
  const project = parseProject(readFileSync(FIXTURE, 'utf8'))
  const sheet = project.documents.find((d) => d.id === 'doc_g1g2')
  if (!sheet) throw new Error('test28 root sheet missing')
  for (const path of sheet.graphicPaths) path.locked = true
  for (const stroke of sheet.strokes) stroke.locked = true
  const u1 = sheet.blocks.find((b) => b.name === 'U1')
  const w1 = sheet.blocks.find((b) => b.name === 'W1')
  const w2 = sheet.blocks.find((b) => b.name === 'W2')
  const ext = sheet.blocks.find((b) => b.name === 'Ext')
  const gfxA = sheet.blocks.find((b) => b.name === 'GfxA')
  const gfxB = sheet.blocks.find((b) => b.name === 'GfxB')
  if (!u1 || !w1 || !w2 || !ext || !gfxA || !gfxB) throw new Error('test28 blocks missing')
  const childDocumentId = project.components.find((c) => c.id === u1.componentId)?.implementation.documentId
  if (!childDocumentId) throw new Error('U1 child document missing')
  return {
    json: serializeProject(project),
    u1BlockId: u1.id,
    w1BlockId: w1.id,
    w2BlockId: w2.id,
    extBlockId: ext.id,
    gfxAId: gfxA.id,
    gfxBId: gfxB.id,
    graphicPathIds: sheet.graphicPaths.map((p) => p.id),
    strokeIds: sheet.strokes.map((s) => s.id),
    childDocumentId,
  }
}