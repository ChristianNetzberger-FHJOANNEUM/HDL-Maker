/**
 * UA1a-Fix2-Fix2 — group-drag preview doc sync, continuous border opacity, textbox free resize.
 */
import { builtinLibraries } from '../core/catalog'
import { closedBodyPaintFromStyle } from '../core/blockStylePaint'
import {
  blockUniformResizeEligible,
  emptyDocument,
  resizeBox,
  setBlockFields,
  setBlockStyle,
  symbolResizePreservesAspect,
} from '../core/edit'
import { importPlainTextToSheet } from '../core/importArtwork'
import { renderPlainDisplayText } from '../core/formattedTextRender'
import { placeLibrarySymbol } from '../core/library'
import { createProject, documentById } from '../core/component'
import { moveBlocksGroup } from '../core/geometry'
import { setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'
import { TransactionManager } from '../core/transaction'
import { exportSheetSvg } from './sheetSvgExport'

type Check = (ok: boolean, message: string) => void

export async function runUa1aFix2Fix2Selfcheck(check: Check): Promise<void> {
  for (const opacity of [0, 0.25, 0.5, 0.75, 1]) {
    const paint = closedBodyPaintFromStyle({ stroke: '#102030', strokeOpacity: opacity, strokePattern: 'solid' })
    if (opacity <= 0) {
      check(paint.hideStroke === true, `UA1a-F2F2: stroke opacity ${opacity} hides border`)
      continue
    }
    check(paint.hideStroke !== true, `UA1a-F2F2: stroke opacity ${opacity} keeps border`)
    check(paint.stroke === '#102030', `UA1a-F2F2: stroke colour preserved at ${opacity}`)
    if (opacity < 1) check(paint.strokeOpacity === opacity, `UA1a-F2F2: strokeOpacity attribute ${opacity}`)
    else check(paint.strokeOpacity === undefined, `UA1a-F2F2: full opacity omits strokeOpacity attr`)
  }

  const gen = builtinLibraries().find((lib) => lib.id === 'lib_general')!
  const textSym = gen.symbols.find((item) => item.id === 'sym_textbox')!
  const circle = gen.symbols.find((item) => item.id === 'sym_generic_circle')!
  check(!symbolResizePreservesAspect(textSym), 'UA1a-F2F2: textbox catalog not aspect-preserved')
  check(symbolResizePreservesAspect(circle), 'UA1a-F2F2: generic circle still preserved')

  const tbDoc = emptyDocument()
  const placed = importPlainTextToSheet(tbDoc, 'Wide', { x: 10, y: 10 })
  check(placed.ok, 'UA1a-F2F2: textbox placed')
  if (placed.ok) {
    setBlockFields(tbDoc, placed.blockId, { width: 160, height: 48 })
    check(!blockUniformResizeEligible(tbDoc, placed.blockId), 'UA1a-F2F2: textbox not uniform-resize eligible')
    const block = tbDoc.blocks.find((item) => item.id === placed.blockId)!
    const widened = resizeBox(
      { x: block.x, y: block.y, width: block.width, height: block.height },
      'e',
      { x: block.x + block.width + 80, y: block.y },
      false,
      8,
    )
    check(widened.width === 240 && widened.height === 48, 'UA1a-F2F2: textbox horizontal resize stays non-square')
    const tall = resizeBox(
      { x: block.x, y: block.y, width: block.width, height: block.height },
      's',
      { x: block.x, y: block.y + block.height + 40 },
      false,
      8,
    )
    check(tall.width === 160 && tall.height === 88, 'UA1a-F2F2: textbox vertical resize independent')
  }

  const styleDoc = emptyDocument()
  const styled = importPlainTextToSheet(styleDoc, 'Fade', { x: 0, y: 0 })
  if (styled.ok) {
    setBlockStyle(styleDoc, styled.blockId, { stroke: '#334455', strokeOpacity: 0.35 })
    const exported = await exportSheetSvg(styleDoc, null, { idPrefix: 'ua1af2f2-op', background: 'white' })
    check(exported.svg.includes('stroke-opacity="0.35"'), 'UA1a-F2F2: export stroke-opacity 0.35')
  }

  const libDoc = emptyDocument()
  const fromLib = placeLibrarySymbol(libDoc, textSym, { x: 0, y: 0 })
  check(fromLib.ok, 'UA1a-F2F2: place library textbox')
  if (fromLib.ok) {
    const emb = libDoc.symbols.find((item) => item.id === textSym.id)
    check(!symbolResizePreservesAspect(emb), 'UA1a-F2F2: embedded textbox symbol free resize')
  }

  const colorProbe = await renderPlainDisplayText('ok', { em: 12, color: '#112233' })
  check(colorProbe.ok, 'UA1a-F2F2: plain colour render still ok')

  const dragDoc = emptyDocument()
  dragDoc.blocks.push(
    { id: 'g_a', name: 'A', x: 10, y: 10, width: 40, height: 40 },
    { id: 'g_b', name: 'B', x: 60, y: 10, width: 40, height: 40 },
  )
  const dragProject = createProject('group-drag-preview', dragDoc)
  const sheetId = dragProject.rootDocumentId
  const tm = TransactionManager.holding(dragProject)
  tm.begin('Move blocks', { activeDocumentId: sheetId, previewRestore: 'sheet-local' })
  setBlockPlacementPreviewMovedIds(new Set(['g_a', 'g_b']))
  tm.preview((proj) => {
    const sheet = documentById(proj, sheetId)!
    moveBlocksGroup(
      sheet,
      new Map([
        ['g_a', { x: 30, y: 22 }],
        ['g_b', { x: 80, y: 22 }],
      ]),
    )
  })
  const live = documentById(tm.project, sheetId)!
  const movedA = live.blocks.find((item) => item.id === 'g_a')!
  const movedB = live.blocks.find((item) => item.id === 'g_b')!
  check(movedA.x === 30 && movedB.x === 80, 'UA1a-F2F2: group preview updates all member model positions')
  tm.cancel()
}