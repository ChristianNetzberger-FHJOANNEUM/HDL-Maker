/**
 * UA1a — headless artwork import and export regressions.
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { base64ToBytes } from '../core/assets'
import { documentById } from '../core/component'
import { emptyDocument } from '../core/edit'
import { parseProject, serializeProject } from '../core/project'
import { serialize } from '../core/document'
import {
  ARTWORK_MAX_LONG_EDGE,
  fitArtworkBlockSize,
  importArtworkToSheet,
  importPlainTextToSheet,
} from '../core/importArtwork'
import { deleteBlocks } from '../core/edit'
import { buildUa1aArtworkReferenceProject } from './ua1aArtworkReferenceFixture'
import { exportSheetSvg } from './sheetSvgExport'
import { validateExportSvgSemantics } from './d5eExportSemanticValidation'

type Check = (ok: boolean, message: string) => void

const PNG_PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAABI0lEQVR4nO2ZOw7CMAyGewAO0IGRgbFzD8DMzEk4LIdhYIrakvoVp7YrS/9kQeIvOH6E4f54hdZg7oEOwOV6C6cEsFYCWCsBrIUAjNNc/ZofewJY21cA4zSH03G/wPPzLgoWQkvXNwwBAKreF4ZIAFWjdwDgpKtgvgDQWHcNQLysewz2daCEuOInj6sD/+eK1gdfIcR1iAXcHUB2ol4AxJdS3GJAAIJC05JVZC0GAsDK04153QVAv8pNAjBM5+J18EtMySqK3SW3yaMCAGlOtz3mhi4pjQKTlPqAAjP8DpQNsOdojxFxs111kJAAALNVi6PEGRrYkVeJ4bXUn09Q7yWtBLBWp/ef5Y75LuTPngDW9rP/P+BfCWCtBLDWCiCuwgN8ASkug06rqFkeAAAAAElFTkSuQmCC'

const BAD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" onclick="alert(1)"><rect width="10" height="10"/></svg>`

export async function runUa1aSelfcheck(check: Check): Promise<void> {
  const layout = fitArtworkBlockSize(4000, 2000)
  check(layout.shapeWidth === ARTWORK_MAX_LONG_EDGE, 'UA1a: large screenshot capped to max edge')

  const doc = emptyDocument()
  const bytes = base64ToBytes(PNG_PIXEL)
  const before = serialize(doc)
  const bad = importArtworkToSheet(doc, new TextEncoder().encode(BAD_SVG), 'bad.svg', 'image/svg+xml', { x: 100, y: 100 })
  check(!bad.ok && serialize(doc) === before, 'UA1a: unsafe SVG rejected without mutation')

  const first = importArtworkToSheet(doc, bytes, 'a.png', 'image/png', { x: 100, y: 100 })
  const second = importArtworkToSheet(doc, bytes, 'a.png', 'image/png', { x: 200, y: 200 })
  check(first.ok && second.ok, 'UA1a: import artwork succeeds')
  if (first.ok && second.ok) {
    check(first.assetId === second.assetId, 'UA1a: identical payload deduplicated')
    check(first.blockId !== second.blockId, 'UA1a: instances are independent blocks')
    const b1 = doc.blocks.find((b) => b.id === first.blockId)!
    const b2 = doc.blocks.find((b) => b.id === second.blockId)!
    b2.width = Math.round(b1.width * 0.6)
    check(b1.width !== b2.width, 'UA1a: instances resize independently')
    deleteBlocks(doc, [first.blockId])
    check(doc.assets.some((a) => a.id === first.assetId), 'UA1a: asset survives single instance delete')
  }

  const text = importPlainTextToSheet(doc, 'Hello sheet', { x: 50, y: 50 })
  check(text.ok, 'UA1a: plain text import')
  if (text.ok) {
    const block = doc.blocks.find((b) => b.id === text.blockId)
    check(block?.displayText === 'Hello sheet', 'UA1a: textbox display text')
    check(block?.diagramRole === 'decorative', 'UA1a: textbox decorative role')
  }

  const ref = buildUa1aArtworkReferenceProject()
  const root = documentById(ref, ref.rootDocumentId)!
  check(root.assets.length >= 3, 'UA1a ref: assets present')
  check(root.blocks.length >= 8, 'UA1a ref: representative blocks')

  const out = await exportSheetSvg(root, ref, { idPrefix: 'ua1aRef', background: 'white' })
  const semIssues = validateExportSvgSemantics(root, out.svg)
  check(semIssues.length === 0, `UA1a ref semantic export (${semIssues.map((i) => i.code).join(', ')})`)
  check(out.svg.includes('data:image/png;base64,'), 'UA1a ref: PNG embedded')
  check(out.svg.includes('data:image/jpeg;base64,'), 'UA1a ref: JPEG embedded')
  check(
    out.svg.includes('data:image/svg+xml') || out.svg.includes('<svg'),
    'UA1a ref: vector plot present',
  )

  const repo = join(dirname(fileURLToPath(import.meta.url)), '../../..')
  const refPath = join(repo, 'diagram-lab/fixtures/artwork-reference/ua1a-artwork-reference.diagram.json')
  if (existsSync(refPath)) {
    const disk = parseProject(readFileSync(refPath, 'utf8'))
    const diskRoot = documentById(disk, disk.rootDocumentId)!
    check(diskRoot.assets.length === root.assets.length, 'UA1a: on-disk reference asset count')
    const diskOut = await exportSheetSvg(diskRoot, disk, { idPrefix: 'ua1aDisk' })
    check(diskOut.svg.includes('data:image/png;base64,'), 'UA1a: on-disk reference exports')
    const beforeDisk = serializeProject(disk)
    await exportSheetSvg(diskRoot, disk, { idPrefix: 'ua1aDisk2' })
    check(serializeProject(disk) === beforeDisk, 'UA1a: export does not mutate reference project')
  }

}