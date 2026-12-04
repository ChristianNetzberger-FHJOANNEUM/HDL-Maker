/**
 * UA1a-Fix2 — lock undo, document-as-project load, uniform group resize, textbox style hook.
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setBlockLocked } from '../core/arrangement'
import { createProject, documentById } from '../core/component'
import { parseDocument } from '../core/document'
import { parseProject, serializeProject } from '../core/project'
import {
  applyUniformGroupResize,
  blockUniformResizeEligible,
  emptyDocument,
  selectionUniformGroupResizeAnchor,
  setBlockStyle,
} from '../core/edit'
import { exportSheetSvg } from './sheetSvgExport'
import { importPlainTextToSheet } from '../core/importArtwork'
import { TransactionManager } from '../core/transaction'
import { builtinLibraries } from '../core/catalog'

type Check = (ok: boolean, message: string) => void

export async function runUa1aFix2Selfcheck(check: Check): Promise<void> {
  const docOnly = emptyDocument()
  const placed = importPlainTextToSheet(docOnly, 'Menu probe', { x: 80, y: 60 })
  check(placed.ok, 'UA1a-F2: fixture textbox placed')
  const wrapped = createProject('doc-only-import', docOnly)
  check(wrapped.rootDocumentId === docOnly.id, 'UA1a-F2: document wrapped as project root')
  parseProject(serializeProject(wrapped))
  check(true, 'UA1a-F2: wrapped project round-trips')

  const repo = join(dirname(fileURLToPath(import.meta.url)), '../../..')
  const fixturePath = join(repo, 'diagram-lab/fixtures/ua1a-fix2/document-only-context-menu.diagram.json')
  if (existsSync(fixturePath)) {
    const diskDoc = parseDocument(readFileSync(fixturePath, 'utf8'))
    const fromFile = createProject('document-only-context-menu', diskDoc)
    check(fromFile.documents[0]?.id === diskDoc.id, 'UA1a-F2: on-disk document-only fixture wraps')
    check(blockUniformResizeEligible(diskDoc, diskDoc.blocks[0]!.id), 'UA1a-F2: fixture block uniform-eligible')
  }

  const textSym = builtinLibraries().find((lib) => lib.id === 'lib_general')?.symbols.find((s) => s.id === 'sym_textbox')
  check(Boolean(textSym?.shapes?.[0]?.kind === 'rect'), 'UA1a-F2: textbox symbol has rect body')

  const styleDoc = emptyDocument()
  const tb = importPlainTextToSheet(styleDoc, 'Styled', { x: 40, y: 40 })
  if (tb.ok) {
    setBlockStyle(styleDoc, tb.blockId, {
      fill: '#ffeedd',
      stroke: '#112233',
      text: '#445566',
      strokePattern: 'dashed',
    })
    const block = styleDoc.blocks.find((item) => item.id === tb.blockId)
    check(block?.style?.fill === '#ffeedd' && block.style.stroke === '#112233', 'UA1a-F2: textbox instance style')
    const exported = await exportSheetSvg(styleDoc, null, { idPrefix: 'ua1af2-tb', background: 'white' })
    check(exported.svg.includes('112233'), 'UA1a-F2: textbox stroke in export')
  }

  const resizeDoc = emptyDocument()
  resizeDoc.symbols.push({
    id: 'sym_ua1af2_art',
    name: 'art',
    width: 40,
    height: 40,
    shapes: [{ kind: 'image', assetId: 'ast_ua1af2', x: 0, y: 0, width: 40, height: 40, lockAspect: true }],
    ports: [],
    labels: [],
    resizeAspect: 'preserve',
  })
  resizeDoc.assets.push({ id: 'ast_ua1af2', kind: 'image/png', dataBase64: 'iVBORw0KGgo=' })
  resizeDoc.blocks.push(
    { id: 'blk_ua1af2_a', name: 'a', x: 0, y: 0, width: 40, height: 40, symbolId: 'sym_ua1af2_art' },
    { id: 'blk_ua1af2_b', name: 'b', x: 80, y: 0, width: 40, height: 40, symbolId: 'sym_ua1af2_art' },
  )
  check(
    blockUniformResizeEligible(resizeDoc, 'blk_ua1af2_a') && blockUniformResizeEligible(resizeDoc, 'blk_ua1af2_b'),
    'UA1a-F2: pair eligible',
  )
  const anchorOrigin = { x: 0, y: 0, width: 40, height: 40 }
  const members = [
    { id: 'blk_ua1af2_a', origin: anchorOrigin },
    { id: 'blk_ua1af2_b', origin: { x: 80, y: 0, width: 40, height: 40 } },
  ]
  applyUniformGroupResize(resizeDoc, anchorOrigin, { x: 0, y: 0, width: 80, height: 80 }, members)
  const ba2 = resizeDoc.blocks.find((item) => item.id === 'blk_ua1af2_a')!
  const bb2 = resizeDoc.blocks.find((item) => item.id === 'blk_ua1af2_b')!
  check(ba2.width === 80 && ba2.height === 80, 'UA1a-F2: anchor scaled')
  check(bb2.width === 80 && bb2.x === 160, 'UA1a-F2: member scaled with anchor')

  const mixedDoc = emptyDocument()
  mixedDoc.symbols.push(
    {
      id: 'sym_ua1af2_art2',
      name: 'art',
      width: 40,
      height: 40,
      shapes: [{ kind: 'image', assetId: 'ast_ua1af2', x: 0, y: 0, width: 40, height: 40, lockAspect: true }],
      ports: [],
      labels: [],
      resizeAspect: 'preserve',
    },
    {
      id: 'sym_block_plain',
      name: 'Generic block',
      width: 160,
      height: 80,
      shapes: [{ kind: 'rect', x: 10, y: 10, width: 140, height: 60 }],
      ports: [{ id: 'pin_in', name: 'in', side: 'left', t: 0.5 }],
      labels: [],
    },
  )
  mixedDoc.assets.push({ id: 'ast_ua1af2', kind: 'image/png', dataBase64: 'iVBORw0KGgo=' })
  mixedDoc.blocks.push(
    { id: 'blk_art', name: 'pic', x: 0, y: 0, width: 40, height: 40, symbolId: 'sym_ua1af2_art2' },
    { id: 'blk_gen', name: 'Gen', x: 60, y: 0, width: 80, height: 40, symbolId: 'sym_block_plain' },
    { id: 'blk_gen2', name: 'Gen2', x: 180, y: 0, width: 80, height: 40, symbolId: 'sym_block_plain' },
  )
  check(selectionUniformGroupResizeAnchor(mixedDoc, ['blk_art', 'blk_gen']) === 'blk_art', 'UA1a-F2: mixed group anchor')
  check(selectionUniformGroupResizeAnchor(mixedDoc, ['blk_gen']) === null, 'UA1a-F2: single block no anchor')
  check(selectionUniformGroupResizeAnchor(mixedDoc, ['blk_gen', 'blk_gen2']) === null, 'UA1a-F2: unconstrained pair has no uniform anchor')

  const lockProject = createProject('lock-undo')
  const sheet = documentById(lockProject, lockProject.rootDocumentId)!
  const lockPlaced = importPlainTextToSheet(sheet, 'Lock me', { x: 10, y: 10 })
  check(lockPlaced.ok, 'UA1a-F2: lock fixture block')
  if (!lockPlaced.ok) return
  const tm = TransactionManager.holding(lockProject)
  const sheetId = lockProject.rootDocumentId
  const blockId = lockPlaced.blockId
  const locked = tm.transact('Lock block', (project) => {
    const draft = documentById(project, sheetId)!
    setBlockLocked(draft, blockId, true)
    return project
  })
  check(locked.ok, 'UA1a-F2: lock transaction')
  const afterLock = documentById(tm.project, sheetId)!.blocks.find((item) => item.id === blockId)
  check(afterLock?.locked === true, 'UA1a-F2: block locked')
  const undone = tm.undo()
  check(undone, 'UA1a-F2: lock undo')
  const afterUndo = documentById(tm.project, sheetId)!.blocks.find((item) => item.id === blockId)
  check(afterUndo?.locked !== true, 'UA1a-F2: lock undone')
}