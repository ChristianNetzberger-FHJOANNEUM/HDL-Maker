/**
 * UA1a — shared artwork import for clipboard, file, and drag-and-drop.
 */
import { setBlockDiagramRole } from './arrangement'
import { base64ToBytes, inspectImageBytes, type AssetDraft } from './assets'
import { builtinLibraries } from './catalog'
import type { DiagramDocument, Point } from './document'
import { setBlockFields } from './edit'
import { placeLibrarySymbol } from './library'
import { addImageAsset, defineSymbol, instantiateSymbol } from './symbols'

export const ARTWORK_FRAME_PAD = 8
export const ARTWORK_MAX_LONG_EDGE = 480
export const ARTWORK_MIN_LONG_EDGE = 48

export type ImportArtworkFailure = { ok: false; message: string }
export type ImportArtworkSuccess = { ok: true; blockId: string; assetId: string; reusedAsset: boolean }
export type ImportArtworkResult = ImportArtworkSuccess | ImportArtworkFailure

export function fitArtworkBlockSize(naturalWidth: number, naturalHeight: number): {
  blockWidth: number
  blockHeight: number
  shapeWidth: number
  shapeHeight: number
} {
  const nw = naturalWidth > 0 ? naturalWidth : 120
  const nh = naturalHeight > 0 ? naturalHeight : 80
  const long = Math.max(nw, nh)
  const scale = Math.min(1, ARTWORK_MAX_LONG_EDGE / long)
  const shapeWidth = Math.max(ARTWORK_MIN_LONG_EDGE, Math.round(nw * scale))
  const shapeHeight = Math.max(ARTWORK_MIN_LONG_EDGE, Math.round(nh * scale))
  const blockWidth = shapeWidth + ARTWORK_FRAME_PAD * 2
  const blockHeight = shapeHeight + ARTWORK_FRAME_PAD * 2
  return { blockWidth, blockHeight, shapeWidth, shapeHeight }
}

function symbolForSingleAsset(doc: DiagramDocument, assetId: string, layout: ReturnType<typeof fitArtworkBlockSize>): string {
  for (const candidate of doc.symbols) {
    if (candidate.ports.length > 0) continue
    if (candidate.shapes.length !== 1) continue
    const shape = candidate.shapes[0]
    if (shape?.kind === 'image' && shape.assetId === assetId) return candidate.id
  }
  const symbolId = defineSymbol(doc, {
    name: 'Artwork',
    width: layout.blockWidth,
    height: layout.blockHeight,
    ports: [],
    shapes: [
      {
        kind: 'image',
        assetId,
        x: ARTWORK_FRAME_PAD,
        y: ARTWORK_FRAME_PAD,
        width: layout.shapeWidth,
        height: layout.shapeHeight,
        lockAspect: true,
      },
    ],
  })
  const symbol = doc.symbols.find((item) => item.id === symbolId)
  if (symbol) symbol.resizeAspect = 'preserve'
  return symbolId
}

function blockOriginForCenter(at: Point, width: number, height: number): Point {
  return { x: at.x - width / 2, y: at.y - height / 2 }
}

export function importArtworkToSheet(
  doc: DiagramDocument,
  bytes: Uint8Array,
  filename: string,
  claimedType: string,
  at: Point,
  options?: { instanceName?: string },
): ImportArtworkResult {
  const inspected = inspectImageBytes(bytes, filename, claimedType)
  if (!inspected.ok) return inspected
  const draft: AssetDraft = inspected.draft
  const stored = addImageAsset(doc, draft)
  if (!stored.ok) return stored
  const naturalWidth = draft.width && draft.width > 0 ? draft.width : 120
  const naturalHeight = draft.height && draft.height > 0 ? draft.height : 80
  const layout = fitArtworkBlockSize(naturalWidth, naturalHeight)
  const symbolId = symbolForSingleAsset(doc, stored.id, layout)
  const origin = blockOriginForCenter(at, layout.blockWidth, layout.blockHeight)
  const name = options?.instanceName?.trim() || draft.name.replace(/\.[^.]+$/, '') || 'Artwork'
  const blockId = instantiateSymbol(doc, symbolId, origin, name, {
    diagramRole: 'decorative',
    renderLayer: 'foreground',
  })
  if (!blockId) return { ok: false, message: 'The artwork could not be placed on the sheet.' }
  setBlockDiagramRole(doc, blockId, 'decorative')
  return { ok: true, blockId, assetId: stored.id, reusedAsset: stored.reused }
}

export function importArtworkBase64ToSheet(
  doc: DiagramDocument,
  dataBase64: string,
  filename: string,
  claimedType: string,
  at: Point,
): ImportArtworkResult {
  try {
    const bytes = base64ToBytes(dataBase64)
    return importArtworkToSheet(doc, bytes, filename, claimedType, at)
  } catch {
    return { ok: false, message: 'The image data could not be read.' }
  }
}

export type ImportPlainTextResult = { ok: true; blockId: string } | { ok: false; message: string }

/** Plain external clipboard text → decorative textbox block (existing sym_textbox). */
export function importPlainTextToSheet(doc: DiagramDocument, text: string, at: Point): ImportPlainTextResult {
  const trimmed = text.replace(/\r\n/g, '\n')
  if (!trimmed.trim()) return { ok: false, message: 'The clipboard text is empty.' }
  const libraries = builtinLibraries()
  const general = libraries.find((item) => item.id === 'lib_general')
  const textbox = general?.symbols.find((item) => item.id === 'sym_textbox')
  if (!textbox) return { ok: false, message: 'The text box symbol is not available.' }
  const layoutW = Math.min(360, Math.max(120, textbox.width + Math.min(160, trimmed.length * 2)))
  const origin = blockOriginForCenter(at, layoutW, textbox.height)
  const placed = placeLibrarySymbol(doc, textbox, origin, 'Note', [], {
    diagramRole: 'decorative',
    renderLayer: 'foreground',
  })
  if (!placed.ok) return placed
  const block = doc.blocks.find((item) => item.id === placed.blockId)
  if (block) {
    block.width = layoutW
    setBlockFields(doc, placed.blockId, { displayText: trimmed, textFormat: 'plain' })
  }
  setBlockDiagramRole(doc, placed.blockId, 'decorative')
  return { ok: true, blockId: placed.blockId }
}

export function clipboardHasImage(data: DataTransfer | null): boolean {
  if (!data) return false
  if ([...(data.files ?? [])].some((file) => file.type.startsWith('image/'))) return true
  return [...data.items].some((item) => item.kind === 'file' && item.type.startsWith('image/'))
}

export async function readClipboardImageBytes(data: DataTransfer): Promise<{ bytes: Uint8Array; name: string; type: string } | null> {
  const fileItem = [...data.items].find((item) => item.kind === 'file' && item.type.startsWith('image/'))
  if (fileItem) {
    const file = fileItem.getAsFile()
    if (file) {
      return { bytes: new Uint8Array(await file.arrayBuffer()), name: file.name || 'clipboard.png', type: file.type }
    }
  }
  const fromFiles = [...data.files].find((file) => file.type.startsWith('image/'))
  if (fromFiles) {
    return { bytes: new Uint8Array(await fromFiles.arrayBuffer()), name: fromFiles.name || 'clipboard.png', type: fromFiles.type }
  }
  return null
}