/**
 * Shared UA1e.1c regression fixtures (Gate 31, 31b, view-memory).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../../src/core/component'
import { BLOCK_TEMPLATES, linkPorts, addPortAt, placeTemplate } from '../../src/core/edit'
import { openAsDiagram } from '../../src/core/interface'
import { parseProject, serializeProject } from '../../src/core/project'
import { sheetTabKeyForDocument } from '../../src/core/sheetTabs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')

export type Ua1e1cFoundation = {
  json: string
  hierarchyBlockId: string
  projectId: string
  rootDocumentId: string
  childDocumentId: string
}

export function buildUa1e1cFoundation(): Ua1e1cFoundation {
  const project = parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))
  const sheet = project.documents[0]
  if (!sheet) throw new Error('ua1b3 sheet missing')
  const idA = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const idB = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const blockA = sheet.blocks.find((block) => block.id === idA)
  const blockB = sheet.blocks.find((block) => block.id === idB)
  if (blockA) {
    blockA.x = 80
    blockA.y = 220
  }
  if (blockB) {
    blockB.x = 460
    blockB.y = 220
  }
  const outPort = addPortAt(sheet, idA, 'right', 0.5)
  const inPort = addPortAt(sheet, idB, 'left', 0.5)
  if (outPort && inPort) linkPorts(sheet, outPort, inPort, 'sig_ua1e1c')
  const strokes = parseProject(readFileSync(UA1B4_FIXTURE, 'utf8')).documents[0]?.strokes ?? []
  sheet.strokes = strokes.map((stroke) => ({ ...stroke }))
  const opened = openAsDiagram(project, project.rootDocumentId, idA)
  if (!opened.ok) throw new Error(opened.message ?? 'open-as for hierarchy block failed')
  const childSheet = documentById(opened.project, opened.value.documentId)
  if (childSheet) placeTemplate(childSheet, BLOCK_TEMPLATES[0]!, false)
  return {
    json: serializeProject(opened.project),
    hierarchyBlockId: idA,
    projectId: opened.project.id,
    rootDocumentId: opened.project.rootDocumentId,
    childDocumentId: opened.value.documentId,
  }
}

export function buildUa1e1cTwoTabFoundation(): { json: string; rootTabKey: string; secondTabKey: string } {
  const base = parseProject(buildUa1e1cFoundation().json)
  const first = base.documents[0]
  if (!first) throw new Error('sheet0 missing')
  const second = structuredClone(first)
  second.id = `${first.id}_tab_b`
  second.name = `${first.name} (tab B)`
  base.documents.push(second)
  return {
    json: serializeProject(base),
    rootTabKey: sheetTabKeyForDocument(base.id, first.id),
    secondTabKey: sheetTabKeyForDocument(base.id, second.id),
  }
}