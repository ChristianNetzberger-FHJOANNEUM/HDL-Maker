/**
 * Gate for docs/examples/a2-bpsk-demonstrator-2-full.diagram.json (+ PNG).
 * Does not modify artefacts. Project export only (same as sender ref).
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { parseProject, serializeProject } from '../src/core/project'
import { diagramPortMarkerVisibility } from '../src/core/portMarkerVisibility'
import { diagramArrowheadDefault } from '../src/core/wireArrowheads'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const jsonPath = join(root, 'docs/examples/a2-bpsk-demonstrator-2-full.diagram.json')
const pngPath = join(root, 'docs/diagram-lab-demos/a2-bpsk-demonstrator-2-full.png')

if (!existsSync(jsonPath)) {
  console.log('verify-bpsk2-full-ref: JSON not found — skip until full export is checked in.')
  process.exit(0)
}

if (!existsSync(pngPath)) {
  console.error('verify-bpsk2-full-ref: PNG missing at', pngPath)
  process.exit(1)
}

const raw = readFileSync(jsonPath, 'utf8')
if (!raw.includes('"rootDocumentId"')) {
  console.error('verify-bpsk2-full-ref: expected project wrapper (rootDocumentId)')
  process.exit(1)
}

const project = parseProject(raw)
const doc = documentById(project, project.rootDocumentId)
if (!doc) {
  console.error('verify-bpsk2-full-ref: root document missing')
  process.exit(1)
}

const round = parseProject(serializeProject(project))
const roundSheet = documentById(round, round.rootDocumentId)
if (!roundSheet || roundSheet.blocks.length !== doc.blocks.length) {
  console.error('verify-bpsk2-full-ref: project round-trip block count mismatch')
  process.exit(1)
}

const frameTexts = doc.blocks
  .filter((b) => b.diagramRole === 'decorative')
  .map((b) => b.displayText ?? '')
  .join('\n')

if (!/AWGN Channel/i.test(frameTexts)) {
  console.error('verify-bpsk2-full-ref: missing AWGN Channel frame title')
  process.exit(1)
}
if (!/Digital Transmitter/i.test(frameTexts) || !/Coherent BPSK Receiver/i.test(frameTexts)) {
  console.error('verify-bpsk2-full-ref: missing TX or RX frame titles')
  process.exit(1)
}

const labelTexts = doc.labels.map((l) => l.displayText ?? l.text ?? '').join(' ')
if (!labelTexts.includes('n(t)') || !labelTexts.includes('y(t)')) {
  console.error('verify-bpsk2-full-ref: expected wire labels n(t) and y(t)')
  process.exit(1)
}
if (!labelTexts.includes('r(t)') || !labelTexts.includes('s(t)')) {
  console.error('verify-bpsk2-full-ref: expected channel / TX signal labels')
  process.exit(1)
}

const hasBitSink = doc.blocks.some((b) => /bit sink/i.test(b.displayText ?? ''))
if (!hasBitSink) {
  console.error('verify-bpsk2-full-ref: expected Bit Sink block')
  process.exit(1)
}

const functionalCircles = doc.blocks.filter((b) => b.symbolId === 'sym_generic_circle' && b.diagramRole !== 'decorative')
if (functionalCircles.length < 3) {
  console.error('verify-bpsk2-full-ref: expected TX mixer, channel adder, RX mixer (generic circles)')
  process.exit(1)
}

if (doc.segments.length < 8) {
  console.error('verify-bpsk2-full-ref: expected full signal chain (segments)')
  process.exit(1)
}

console.log(
  `verify-bpsk2-full-ref: ok — blocks=${doc.blocks.length} ports=${doc.ports.length} segments=${doc.segments.length} labels=${doc.labels.length} arrows=${diagramArrowheadDefault(doc)} portMarkers=${diagramPortMarkerVisibility(doc)}`,
)