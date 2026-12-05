/**
 * UA1c.1 Fix1 — stroke opacity survives fragment capture, paste, clipboard JSON, duplicate, export.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { emptyDocument } from '../src/core/edit'
import { parseDocument, serialize } from '../src/core/document'
import { parseProject } from '../src/core/project'
import {
  captureStrokeFragment,
  duplicateStrokes,
  pasteFragment,
  setStrokeAppearance,
} from '../src/core/edit'
import { inkPaintFromStroke } from '../src/core/strokeInkPaint'
import { parseFragmentJson, serializeFragmentForClipboard } from '../src/core/clipboardFragment'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE = join(ROOT, 'fixtures', 'ua1c1', 'paint-parity.diagram.json')

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg)
}

const project = parseProject(readFileSync(FIXTURE, 'utf8'))
let doc = documentById(project, project.rootDocumentId)!
const purple = doc.strokes.find((s) => s.id === 'stk_purple')!
assert(purple.opacity === 0.55, 'fixture purple opacity')

const dupIds = duplicateStrokes(doc, [purple.id], 120, 0)
const dup = doc.strokes.find((s) => s.id === dupIds[0])!
assert(dup.opacity === 0.55, 'duplicateStrokes preserves opacity')
assert(inkPaintFromStroke(dup)!.fillOpacity === 0.55, 'dup ink paint opacity')

const frag = captureStrokeFragment(doc, [purple.id])
const clip = parseFragmentJson(serializeFragmentForClipboard(frag))!
assert(clip.strokes?.[0]?.opacity === 0.55, 'clipboard JSON round-trip opacity')

const fresh = parseDocument(serialize(doc))
const pasted = pasteFragment(fresh, captureStrokeFragment(fresh, [purple.id]), 200, 0)
const pastedStroke = fresh.strokes.find((s) => s.id === pasted[0])!
assert(pastedStroke.opacity === 0.55, 'pasteFragment on reloaded doc preserves opacity')

setStrokeAppearance(doc, purple.id, { opacity: 0 })
const zeroDup = duplicateStrokes(doc, [purple.id], 0, 140)
assert(doc.strokes.find((s) => s.id === zeroDup[0])?.opacity === 0, 'opacity zero duplicate')

const exported = await exportSheetSvg(fresh, null)
const opacityAttrs = (exported.svg.match(/fill-opacity="0.55"/g) ?? []).length
assert(opacityAttrs >= 2, `export expected >=2 fill-opacity 0.55, got ${opacityAttrs}`)

// round-trip empty + paste from clipboard fragment
const blank = emptyDocument()
const fromClip = pasteFragment(blank, clip, 10, 10)
assert(blank.strokes.find((s) => s.id === fromClip[0])?.opacity === 0.55, 'paste from parsed clipboard fragment')

console.log('UA1c.1 stroke opacity clipboard regression: PASS')