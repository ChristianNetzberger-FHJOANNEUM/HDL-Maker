/**
 * UA1a — Artwork Reference Project (built in memory; materialize via script).
 */
import { setBlockDiagramRole } from '../core/arrangement'
import { base64ToBytes } from '../core/assets'
import { createProject, documentById, type DiagramProject } from '../core/component'
import type { DiagramDocument } from '../core/document'
import { addGraphicPath, addStroke } from '../core/commands'
import { emptyDocument, linkPorts, setBlockStyle } from '../core/edit'
import { importArtworkToSheet, importPlainTextToSheet } from '../core/importArtwork'
import { defineSymbol, instantiateSymbol } from '../core/symbols'

const PNG_PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAABI0lEQVR4nO2ZOw7CMAyGewAO0IGRgbFzD8DMzEk4LIdhYIrakvoVp7YrS/9kQeIvOH6E4f54hdZg7oEOwOV6C6cEsFYCWCsBrIUAjNNc/ZofewJY21cA4zSH03G/wPPzLgoWQkvXNwwBAKreF4ZIAFWjdwDgpKtgvgDQWHcNQLysewz2daCEuOInj6sD/+eK1gdfIcR1iAXcHUB2ol4AxJdS3GJAAIJC05JVZC0GAsDK04153QVAv8pNAjBM5+J18EtMySqK3SW3yaMCAGlOtz3mhi4pjQKTlPqAAjP8DpQNsOdojxFxs111kJAAALNVi6PEGRrYkVeJ4bXUn09Q7yWtBLBWp/ef5Y75LuTPngDW9rP/P+BfCWCtBLDWCiCuwgN8ASkug06rqFkeAAAAAElFTkSuQmCC'

const JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8q3dpHZ3Ys7HJZjkk+tFFFN7iWx//2Q=='

const MPL_SVG = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="216" height="108" viewBox="0 0 216 108"><defs><clipPath id="p1"><rect width="216" height="108"/></clipPath></defs><g clip-path="url(#p1)"><path d="M10 54 C60 10, 150 90, 200 54" fill="none" stroke="#243140" stroke-width="2"/><text x="12" y="20" font-size="12" fill="#243140">UA1a plot</text></g></svg>`

export const UA1A_REFERENCE_PROJECT_NAME = 'UA1a Artwork Reference'

export function buildUa1aArtworkReferenceProject(): DiagramProject {
  const root = emptyDocument()
  root.id = 'doc_ua1a_artwork_ref'
  const project = createProject(UA1A_REFERENCE_PROJECT_NAME, root)
  const doc = documentById(project, project.rootDocumentId)!

  const pngBytes = base64ToBytes(PNG_PIXEL)
  const jpegBytes = base64ToBytes(JPEG_B64)
  const svgBytes = new TextEncoder().encode(MPL_SVG)

  const png1 = importArtworkToSheet(doc, pngBytes, 'screenshot.png', 'image/png', { x: 220, y: 150 })
  if (!png1.ok) throw new Error(png1.message)
  const png2 = importArtworkToSheet(doc, pngBytes, 'screenshot.png', 'image/png', { x: 400, y: 300 })
  if (!png2.ok) throw new Error(png2.message)
  if (png1.assetId !== png2.assetId) throw new Error('UA1a ref: PNG dedup expected')

  const jpeg = importArtworkToSheet(doc, jpegBytes, 'photo.jpg', 'image/jpeg', { x: 540, y: 160 })
  if (!jpeg.ok) throw new Error(jpeg.message)

  const plot = importArtworkToSheet(doc, svgBytes, 'matplotlib-waveform.svg', 'image/svg+xml', { x: 260, y: 360 })
  if (!plot.ok) throw new Error(plot.message)

  resizeBlock(doc, png2.blockId, 0.7)
  resizeBlock(doc, jpeg.blockId, 1.2)

  const text = importPlainTextToSheet(doc, 'Plain clipboard note on the sheet.', { x: 120, y: 460 })
  if (!text.ok) throw new Error(text.message)

  const frameId = defineSymbol(doc, {
    name: 'Frame',
    width: 300,
    height: 180,
    ports: [],
    shapes: [{ kind: 'rect', x: 4, y: 4, width: 292, height: 172 }],
  })
  const frameBlock = instantiateSymbol(doc, frameId, { x: 60, y: 70 }, 'Frame')
  if (!frameBlock) throw new Error('frame block')
  setBlockDiagramRole(doc, frameBlock, 'decorative')
  const frame = doc.blocks.find((b) => b.id === frameBlock)!
  frame.renderLayer = 'background'
  setBlockStyle(doc, frameBlock, {
    fill: '#dce8f5',
    fillOpacity: 0.35,
    stroke: '#243140',
    strokeWidth: 1.5,
    strokePattern: 'dashed',
  })

  const pngSym = symbolForAsset(doc, png1.assetId)
  instantiateSymbol(doc, pngSym, { x: 320, y: 100 }, 'Overlap')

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
  const src = instantiateSymbol(doc, leftId, { x: 520, y: 400 }, 'Src')
  const sink = instantiateSymbol(doc, sinkId, { x: 720, y: 400 }, 'Sink')
  if (!src || !sink) throw new Error('wire ends')
  const outPort = doc.ports.find((p) => p.blockId === src && p.name === 'out')
  const inPort = doc.ports.find((p) => p.blockId === sink && p.name === 'in')
  if (!outPort || !inPort) throw new Error('ports')
  linkPorts(doc, outPort.id, inPort.id, 'link')

  const pngBlock = doc.blocks.find((b) => b.id === png1.blockId)

  addGraphicPath(doc, {
    mode: 'line',
    closed: false,
    placement: { x: 80, y: 200 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 160, y: 0 },
    ],
  })
  addGraphicPath(doc, {
    mode: 'line',
    closed: false,
    placement: { x: 80, y: 240 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
    ],
  })
  addGraphicPath(doc, {
    mode: 'line',
    closed: false,
    placement: { x: 700, y: 420 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 120, y: -40 },
    ],
  })
  addGraphicPath(doc, {
    mode: 'polyline',
    closed: false,
    placement: { x: 40, y: 520 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 80, y: 60 },
      { x: 140, y: 60 },
    ],
  })
  addGraphicPath(doc, {
    mode: 'polygon',
    closed: true,
    placement: { x: 620, y: 80 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 90, y: 0 },
      { x: 45, y: 70 },
    ],
  })
  addGraphicPath(doc, {
    mode: 'polygon',
    closed: true,
    placement: { x: 480, y: 48 },
    localPoints: [
      { x: 0, y: 30 },
      { x: 70, y: 0 },
      { x: 140, y: 30 },
      { x: 110, y: 90 },
      { x: 30, y: 90 },
    ],
  })
  addGraphicPath(doc, {
    mode: 'line',
    closed: false,
    placement: { x: -120, y: 380 },
    localPoints: [
      { x: 0, y: 0 },
      { x: 200, y: 40 },
    ],
  })
  if (pngBlock) {
    addGraphicPath(doc, {
      mode: 'line',
      closed: false,
      placement: { x: pngBlock.x, y: pngBlock.y },
      localPoints: [
        { x: -pngBlock.width * 0.35, y: 0 },
        { x: pngBlock.width * 0.35, y: 0 },
      ],
    })
  }
  addGraphicPath(doc, {
    mode: 'line',
    closed: false,
    placement: { x: frame.x, y: frame.y },
    localPoints: [
      { x: -frame.width * 0.3, y: -frame.height * 0.2 },
      { x: frame.width * 0.3, y: frame.height * 0.2 },
    ],
  })

  addStroke(doc, [
    { x: 100, y: 30, pressure: 0.4 },
    { x: 140, y: 50, pressure: 0.55 },
    { x: 200, y: 35, pressure: 0.45 },
    { x: 260, y: 55, pressure: 0.35 },
  ])

  return project
}

function symbolForAsset(doc: DiagramDocument, assetId: string): string {
  for (const candidate of doc.symbols) {
    if (candidate.ports.length > 0) continue
    const shape = candidate.shapes[0]
    if (shape?.kind === 'image' && shape.assetId === assetId) return candidate.id
  }
  throw new Error(`symbol for asset ${assetId}`)
}

function resizeBlock(doc: DiagramDocument, blockId: string, scale: number): void {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return
  block.width = Math.max(48, Math.round(block.width * scale))
  block.height = Math.max(48, Math.round(block.height * scale))
}