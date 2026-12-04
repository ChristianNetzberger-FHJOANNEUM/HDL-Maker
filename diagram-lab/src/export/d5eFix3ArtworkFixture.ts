/**
 * D5e.1-Fix3 — representative project for embedded artwork and export completeness (not BPSK-specific).
 */
import { base64ToBytes, inspectImageBytes } from '../core/assets'
import { setBlockDiagramRole } from '../core/arrangement'
import { setBlockStyle } from '../core/edit'
import { addComponent, createProject, documentById, type DiagramProject } from '../core/component'
import { emptyDocument } from '../core/edit'
import { linkPorts } from '../core/edit'
import { addImageAsset, defineSymbol, instantiateSymbol } from '../core/symbols'
import { createId, type DiagramDocument } from '../core/document'

/** Stable id for hierarchical export tests (set on child document). */
export const D5E_FIX3_CHILD_DOCUMENT_ID = 'doc_d5e_fix3_child'

const PNG_PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAABI0lEQVR4nO2ZOw7CMAyGewAO0IGRgbFzD8DMzEk4LIdhQIrakvoVp7YrS/9kQeIvOH6E4f54hdZg7oEOwOV6C6cEsFYCWCsBrIUAjNNc/ZofewJY21cA4zSH03G/wPPzLgoWQkvXNwwBAKreF4ZIAFWjdwDgpKtgvgDQWHcNQLysewz2daCEuOInj6sD/+eK1gdfIcR1iAXcHUB2ol4AxJdS3GJAAIJC05JVZC0GAsDK04153QVAv8pNAjBM5+J18EtMySqK3SW3yaMCAGlOtz3mhi4pjQKTlPqAAjP8DpQNsOdojxFxs111kJAAALNVi6PEGRrYkVeJ4bXUn09Q7yWtBLBWp/ef5Y75LuTPngDW9rP/P+BfCWCtBLDWCiCuwgN8ASkug06rqFkeAAAAAElFTkSuQmCC'

const JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8q3dpHZ3Ys7HJZjkk+tFFFN7iWx//2Q=='

const MPL_SVG = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="216" height="108" viewBox="0 0 216 108"><defs><clipPath id="p1"><rect width="216" height="108"/></clipPath></defs><g clip-path="url(#p1)"><path d="M10 54 C60 10, 150 90, 200 54" fill="none" stroke="#243140" stroke-width="2"/></g></svg>`

function storeAsset(doc: DiagramDocument, bytes: Uint8Array, filename: string, mime?: string) {
  const inspected = inspectImageBytes(bytes, filename, mime ?? '')
  if (!inspected.ok) throw new Error(inspected.message)
  const stored = addImageAsset(doc, inspected.draft)
  if (!stored.ok) throw new Error(stored.message)
  return stored.id
}

function imageSymbol(
  doc: DiagramDocument,
  name: string,
  assetId: string,
  width: number,
  height: number,
): string {
  const symId = defineSymbol(doc, {
    name,
    width,
    height,
    ports: [],
    shapes: [{ kind: 'image', assetId, x: 8, y: 8, width: width - 16, height: height - 16, lockAspect: true }],
  })
  return symId
}

/** Build in memory; serialize to fixtures/d5e-fix3 via scripts/d5e-materialize-fix3-fixture.ts */
export function buildD5eFix3ArtworkProject(): DiagramProject {
  let project = createProject('D5e Fix3 Artwork')
  const doc = documentById(project, project.rootDocumentId)!
  const pngBytes = base64ToBytes(PNG_PIXEL)
  const pngId = storeAsset(doc, pngBytes, 'fixture.png', 'image/png')
  const jpegBytes = base64ToBytes(JPEG_B64)
  const jpegId = storeAsset(doc, jpegBytes, 'fixture.jpg', 'image/jpeg')
  const mplBytes = new TextEncoder().encode(MPL_SVG)
  const mplId = storeAsset(doc, mplBytes, 'waveform.svg')

  const pngSym = imageSymbol(doc, 'PNG frame', pngId, 112, 80)
  const jpegSym = imageSymbol(doc, 'JPEG frame', jpegId, 96, 72)
  const plotSym = imageSymbol(doc, 'MPL plot', mplId, 160, 100)

  const frame = defineSymbol(doc, {
    name: 'Frame',
    width: 320,
    height: 200,
    ports: [],
    shapes: [{ kind: 'rect', x: 4, y: 4, width: 312, height: 192 }],
  })
  const frameBlock = instantiateSymbol(doc, frame, { x: 180, y: 120 }, 'Decoration')
  if (!frameBlock) throw new Error('frame')
  setBlockDiagramRole(doc, frameBlock, 'decorative')
  doc.blocks.find((b) => b.id === frameBlock)!.renderLayer = 'background'
  setBlockStyle(doc, frameBlock, {
    fill: '#8ec5ff',
    fillOpacity: 0.15,
    stroke: '#243140',
    strokeWidth: 1.5,
    strokePattern: 'dashed',
  })

  instantiateSymbol(doc, pngSym, { x: 240, y: 40 }, 'PNG')
  instantiateSymbol(doc, jpegSym, { x: 400, y: 40 }, 'JPEG')
  instantiateSymbol(doc, plotSym, { x: 240, y: 200 }, 'Plot A')
  instantiateSymbol(doc, plotSym, { x: 440, y: 200 }, 'Plot B')

  const mathId = createId('blk')
  doc.blocks.push({
    id: mathId,
    name: 'Offset',
    x: -60,
    y: 280,
    width: 140,
    height: 72,
    displayText: 'E = mc^2',
    textFormat: 'latex',
    displayTextOffset: { x: 6, y: -4 },
  })

  const mdId = createId('blk')
  doc.blocks.push({
    id: mdId,
    name: 'Notes',
    x: 120,
    y: 360,
    width: 160,
    height: 64,
    displayText: '**bold** and `code`',
    textFormat: 'markdown',
  })

  const leftId = defineSymbol(doc, {
    name: 'Source',
    width: 88,
    height: 56,
    ports: [{ name: 'out', side: 'right', t: 0.5 }],
    shapes: [{ kind: 'rect', x: 8, y: 8, width: 72, height: 40 }],
  })
  const sinkId = defineSymbol(doc, {
    name: 'Sink',
    width: 88,
    height: 56,
    ports: [{ name: 'in', side: 'left', t: 0.5 }],
    shapes: [{ kind: 'rect', x: 8, y: 8, width: 72, height: 40 }],
  })
  const src = instantiateSymbol(doc, leftId, { x: -20, y: 140 }, 'Src')
  const sink = instantiateSymbol(doc, sinkId, { x: 620, y: 140 }, 'Sink')
  if (!src || !sink) throw new Error('wire ends')
  const outPort = doc.ports.find((p) => p.blockId === src && p.name === 'out')
  const inPort = doc.ports.find((p) => p.blockId === sink && p.name === 'in')
  if (!outPort || !inPort) throw new Error('ports')
  linkPorts(doc, outPort.id, inPort.id, 'link')

  doc.strokes.push({
    id: 'stk_d5e_fix3',
    points: [
      { x: 80, y: 480, pressure: 0.35 },
      { x: 140, y: 450, pressure: 0.55 },
      { x: 220, y: 490, pressure: 0.4 },
    ],
    color: '#2c3a4a',
    size: 8,
  })

  const childDoc = emptyDocument()
  childDoc.id = D5E_FIX3_CHILD_DOCUMENT_ID
  const probeSym = defineSymbol(childDoc, {
    name: 'Probe',
    width: 100,
    height: 64,
    ports: [],
    shapes: [{ kind: 'ellipse', x: 10, y: 10, width: 80, height: 44 }],
  })
  instantiateSymbol(childDoc, probeSym, { x: 80, y: 60 }, 'Inner')

  const childComponent = addComponent(project, {
    name: 'ChildProbe',
    ports: [],
    implementation: { kind: 'diagram', document: childDoc },
  })
  if (!childComponent.ok) throw new Error(childComponent.message)
  project = childComponent.project

  addComponent(project, {
    name: 'FutureMedia',
    ports: [],
    implementation: { kind: 'interactive-media', extra: { note: 'static export policy test' } },
  })

  return project
}