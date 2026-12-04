/**
 * UA1a-Fix2-Fix1 — unified formal-group resize modes, textbox border transparency, text colour in plain SVG.
 */
import { createId } from '../core/document'
import { closedBodyPaintFromStyle } from '../core/blockStylePaint'
import {
  applyFreeGroupResize,
  applyUniformGroupResize,
  emptyDocument,
  groupResizeMode,
  setBlockStyle,
} from '../core/edit'
import { importPlainTextToSheet } from '../core/importArtwork'
import { renderPlainDisplayText } from '../core/formattedTextRender'
import { exportSheetSvg } from './sheetSvgExport'

type Check = (ok: boolean, message: string) => void

function addRectBlock(
  doc: ReturnType<typeof emptyDocument>,
  id: string,
  symbolId: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  doc.blocks.push({ id, name: id, x, y, width: w, height: h, symbolId })
}

export async function runUa1aFix2Fix1Selfcheck(check: Check): Promise<void> {
  const borderPaint = closedBodyPaintFromStyle({
    stroke: '#112233',
    strokeOpacity: 0,
    strokePattern: 'solid',
  })
  check(borderPaint.hideStroke === true, 'UA1a-F2F1: stroke opacity 0 hides border')

  const patternNone = closedBodyPaintFromStyle({ stroke: '#112233', strokePattern: 'none' })
  check(patternNone.hideStroke === true, 'UA1a-F2F1: stroke pattern none hides border')

  const plainColor = await renderPlainDisplayText('Colour probe', { em: 12, color: '#aabbcc' })
  check(plainColor.ok && plainColor.svg.includes('#aabbcc'), 'UA1a-F2F1: plain display text uses instance colour')

  const styleDoc = emptyDocument()
  const placed = importPlainTextToSheet(styleDoc, 'Tinted', { x: 20, y: 20 })
  if (placed.ok) {
    setBlockStyle(styleDoc, placed.blockId, {
      stroke: '#112233',
      strokePattern: 'none',
      text: '#554433',
    })
    const exported = await exportSheetSvg(styleDoc, null, { idPrefix: 'ua1af2f1', background: 'white' })
    check(!exported.svg.includes('stroke="#112233"') || exported.svg.includes('stroke="none"'), 'UA1a-F2F1: transparent border export')
    check(exported.svg.includes('#554433'), 'UA1a-F2F1: text colour in export')
  }

  const uniformDoc = emptyDocument()
  uniformDoc.symbols.push({
    id: 'sym_img',
    name: 'img',
    width: 40,
    height: 40,
    shapes: [{ kind: 'image', assetId: 'ast_x', x: 0, y: 0, width: 40, height: 40, lockAspect: true }],
    ports: [],
    labels: [],
    resizeAspect: 'preserve',
  })
  uniformDoc.assets.push({
    id: 'ast_x',
    name: 'x',
    mime: 'image/png',
    data: 'iVBORw0KGgo=',
    width: 1,
    height: 1,
    checksum: 'x',
  })
  addRectBlock(uniformDoc, 'b1', 'sym_img', 0, 0, 40, 40)
  addRectBlock(uniformDoc, 'b2', 'sym_img', 50, 0, 40, 40)
  addRectBlock(uniformDoc, 'b3', 'sym_img', 100, 0, 40, 40)
  uniformDoc.groups.push({
    id: createId('grp'),
    name: 'pics',
    blockIds: ['b1', 'b2', 'b3'],
  })
  check(groupResizeMode(uniformDoc, ['b1', 'b2', 'b3']) === 'uniform', 'UA1a-F2F1: three-image group uniform mode')

  const originUniform = { x: 0, y: 0, width: 140, height: 40 }
  const membersUniform = [
    { id: 'b1', origin: { x: 0, y: 0, width: 40, height: 40 } },
    { id: 'b2', origin: { x: 50, y: 0, width: 40, height: 40 } },
    { id: 'b3', origin: { x: 100, y: 0, width: 40, height: 40 } },
  ]
  applyUniformGroupResize(uniformDoc, originUniform, { x: 0, y: 0, width: 280, height: 80 }, membersUniform)
  const ub3 = uniformDoc.blocks.find((item) => item.id === 'b3')!
  check(ub3.width === 80 && ub3.x === 200, 'UA1a-F2F1: uniform group scale from bounds anchor')

  const freeDoc = emptyDocument()
  freeDoc.symbols.push({
    id: 'sym_rect',
    name: 'block',
    width: 80,
    height: 40,
    shapes: [{ kind: 'rect', x: 0, y: 0, width: 80, height: 40 }],
    ports: [{ id: 'p1', name: 'in', side: 'left', t: 0.5 }],
    labels: [],
  })
  addRectBlock(freeDoc, 'f1', 'sym_rect', 0, 0, 80, 40)
  addRectBlock(freeDoc, 'f2', 'sym_rect', 100, 0, 80, 40)
  freeDoc.groups.push({ id: createId('grp'), name: 'blocks', blockIds: ['f1', 'f2'] })
  check(groupResizeMode(freeDoc, ['f1', 'f2']) === 'free', 'UA1a-F2F1: functional-only group free XY mode')

  const originFree = { x: 0, y: 0, width: 180, height: 40 }
  const membersFree = [
    { id: 'f1', origin: { x: 0, y: 0, width: 80, height: 40 } },
    { id: 'f2', origin: { x: 100, y: 0, width: 80, height: 40 } },
  ]
  applyFreeGroupResize(freeDoc, originFree, { x: 0, y: 0, width: 360, height: 80 }, membersFree)
  const ff2 = freeDoc.blocks.find((item) => item.id === 'f2')!
  check(ff2.width === 160 && ff2.x === 200, 'UA1a-F2F1: free XY group scale')

  const mixedDoc = emptyDocument()
  mixedDoc.symbols.push(
    {
      id: 'sym_img2',
      name: 'img',
      width: 40,
      height: 40,
      shapes: [{ kind: 'image', assetId: 'ast_x', x: 0, y: 0, width: 40, height: 40, lockAspect: true }],
      ports: [],
      labels: [],
      resizeAspect: 'preserve',
    },
    {
      id: 'sym_rect2',
      name: 'block',
      width: 80,
      height: 40,
      shapes: [{ kind: 'rect', x: 0, y: 0, width: 80, height: 40 }],
      ports: [],
      labels: [],
    },
  )
  mixedDoc.assets.push({
    id: 'ast_x',
    name: 'x',
    mime: 'image/png',
    data: 'iVBORw0KGgo=',
    width: 1,
    height: 1,
    checksum: 'x',
  })
  addRectBlock(mixedDoc, 'm1', 'sym_img2', 0, 0, 40, 40)
  addRectBlock(mixedDoc, 'm2', 'sym_rect2', 60, 0, 80, 40)
  mixedDoc.groups.push({ id: createId('grp'), name: 'mixed', blockIds: ['m1', 'm2'] })
  check(groupResizeMode(mixedDoc, ['m1', 'm2']) === 'uniform', 'UA1a-F2F1: mixed group uniform when artwork present')
  check(groupResizeMode(mixedDoc, ['m2', 'm1']) === 'uniform', 'UA1a-F2F1: member order irrelevant')
}