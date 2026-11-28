/**
 * Optional gate after docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json is checked in.
 * Does not modify the file. Accepts diagram export or project export (Lab Save).
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { parseDocument, serialize, type DiagramDocument } from '../src/core/document'
import { diagramPortMarkerVisibility } from '../src/core/portMarkerVisibility'
import { diagramArrowheadDefault } from '../src/core/wireArrowheads'
import { parseProject, serializeProject } from '../src/core/project'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const jsonPath = join(root, 'docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json')
const pngPath = join(root, 'docs/diagram-lab-demos/a2-bpsk-demonstrator-2-sender.png')

if (!existsSync(jsonPath)) {
  console.log('verify-bpsk2-sender-ref: JSON not found — skip until user checks in sender export.')
  process.exit(0)
}

if (!existsSync(pngPath)) {
  console.error('verify-bpsk2-sender-ref: PNG missing at', pngPath)
  process.exit(1)
}

const raw = readFileSync(jsonPath, 'utf8')
let doc: DiagramDocument
let wrapper: 'diagram' | 'project' = 'diagram'

if (raw.includes('"rootDocumentId"')) {
  wrapper = 'project'
  const project = parseProject(raw)
  const sheet = documentById(project, project.rootDocumentId)
  if (!sheet) {
    console.error('verify-bpsk2-sender-ref: root document missing')
    process.exit(1)
  }
  doc = sheet
  const round = parseProject(serializeProject(project))
  const roundSheet = documentById(round, round.rootDocumentId)
  if (!roundSheet || roundSheet.blocks.length !== doc.blocks.length) {
    console.error('verify-bpsk2-sender-ref: project round-trip block count mismatch')
    process.exit(1)
  }
} else {
  doc = parseDocument(raw)
  const round = parseDocument(serialize(doc))
  if (round.blocks.length !== doc.blocks.length) {
    console.error('verify-bpsk2-sender-ref: round-trip block count mismatch')
    process.exit(1)
  }
}

if (diagramPortMarkerVisibility(doc) !== 'hidden') {
  console.warn(`verify-bpsk2-sender-ref: note portMarkerVisibility=${diagramPortMarkerVisibility(doc)} (screenshot used hidden)`)
}

const hasMixer = doc.blocks.some((b) => /mixer/i.test(b.name))
if (!hasMixer) {
  console.error('verify-bpsk2-sender-ref: expected a block named Mixer')
  process.exit(1)
}

const nameOffset = doc.blocks.find((b) => /mixer/i.test(b.name))?.nameOffset
if (!nameOffset) {
  console.warn('verify-bpsk2-sender-ref: Mixer has no nameOffset (P7b may still be default anchor)')
}

console.log(
  `verify-bpsk2-sender-ref: ok — wrapper=${wrapper} blocks=${doc.blocks.length} ports=${doc.ports.length} arrows=${diagramArrowheadDefault(doc)} portMarkers=${diagramPortMarkerVisibility(doc)}`,
)