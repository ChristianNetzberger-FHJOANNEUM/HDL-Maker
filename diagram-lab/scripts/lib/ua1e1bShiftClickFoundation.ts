/**
 * UA1e.1b-style layout — blocks separated from path/stroke hits (Gate 30 / Fix-2 shift-click).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../../src/core/component'
import { BLOCK_TEMPLATES, placeTemplate } from '../../src/core/edit'
import { parseProject, serializeProject } from '../../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')

export type Ua1e1bShiftClickFoundation = {
  json: string
  blockAId: string
  blockBId: string
  graphicPathId: string
  strokeId: string
}

export function buildUa1e1bShiftClickFoundation(): Ua1e1bShiftClickFoundation {
  const project = parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))
  const sheet = project.documents[0]
  if (!sheet) throw new Error('ua1b3 sheet missing')
  const idA = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const idB = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const blockA = sheet.blocks.find((block) => block.id === idA)
  const blockB = sheet.blocks.find((block) => block.id === idB)
  if (blockA) {
    blockA.x = 80
    blockA.y = 200
  }
  if (blockB) {
    blockB.x = 420
    blockB.y = 200
  }
  const strokes = parseProject(readFileSync(UA1B4_FIXTURE, 'utf8')).documents[0]?.strokes ?? []
  sheet.strokes = strokes.map((stroke) => ({ ...stroke }))
  const graphicPathId = sheet.graphicPaths[0]?.id
  const strokeId = sheet.strokes[0]?.id
  if (!graphicPathId || !strokeId) throw new Error('shift-click foundation artwork missing')
  const root = documentById(project, project.rootDocumentId)
  if (!root) throw new Error('root missing')
  return {
    json: serializeProject(project),
    blockAId: idA,
    blockBId: idB,
    graphicPathId,
    strokeId,
  }
}