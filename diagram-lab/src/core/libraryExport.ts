import { symbolFingerprint } from './compare'
import { createId, type DiagramDocument, type SymbolDefinition, type SymbolPort } from './document'
import { duplicateDefinition } from './library'
import { captureSymbolInstanceDefaults } from './symbolInstanceDefaults'

export type ExportBlockAsLibrarySymbolOptions = {
  portPolicy?: 'instance' | 'shared'
  categoryId?: string
}

/**
 * Map symbols whose lone background rect is inset (e.g. generic block 10,10,140,60) to full symbol bounds.
 * Side-aligned ports stay on the outer box; artwork and labels keep relative placement inside the body.
 */
export function normalizeSymbolBodyRect(symbol: SymbolDefinition): void {
  if (symbol.width <= 0 || symbol.height <= 0) return
  if (symbol.shapes.some((shape) => shape.kind === 'image')) return
  const rects = symbol.shapes.filter((shape) => shape.kind === 'rect')
  if (rects.length !== 1) return
  const body = rects[0]
  const fullBleed =
    body.x <= 1 && body.y <= 1 && body.width >= symbol.width - 2 && body.height >= symbol.height - 2
  if (fullBleed) return
  const ox = body.x
  const oy = body.y
  const sw = body.width
  const sh = body.height
  if (sw <= 0 || sh <= 0) return
  const mapX = (x: number) => ((x - ox) / sw) * symbol.width
  const mapY = (y: number) => ((y - oy) / sh) * symbol.height
  const mapSizeX = (value: number) => (value / sw) * symbol.width
  const mapSizeY = (value: number) => (value / sh) * symbol.height
  for (const shape of symbol.shapes) {
    if (shape.kind === 'rect' || shape.kind === 'ellipse' || shape.kind === 'image') {
      shape.x = mapX(shape.x)
      shape.y = mapY(shape.y)
      shape.width = mapSizeX(shape.width)
      shape.height = mapSizeY(shape.height)
      if (shape.kind === 'rect' && typeof shape.rx === 'number') {
        shape.rx = mapSizeX(shape.rx)
      }
    } else if (shape.kind === 'line') {
      shape.x1 = mapX(shape.x1)
      shape.y1 = mapY(shape.y1)
      shape.x2 = mapX(shape.x2)
      shape.y2 = mapY(shape.y2)
    } else if (shape.kind === 'polygon') {
      shape.points = shape.points.map((point) => ({ x: mapX(point.x), y: mapY(point.y) }))
    } else if (shape.kind === 'text') {
      shape.x = mapX(shape.x)
      shape.y = mapY(shape.y)
    }
  }
  for (const label of symbol.labels) {
    label.x = mapX(label.x)
    label.y = mapY(label.y)
  }
}

/** Scale symbol-local geometry when block size differs from the embedded definition. */
export function scaleSymbolGeometry(symbol: SymbolDefinition, sx: number, sy: number): void {
  if (!(sx > 0 && sy > 0) || (Math.abs(sx - 1) < 1e-6 && Math.abs(sy - 1) < 1e-6)) return
  for (const shape of symbol.shapes) {
    if (shape.kind === 'rect' || shape.kind === 'ellipse') {
      shape.x *= sx
      shape.y *= sy
      shape.width *= sx
      shape.height *= sy
      if (shape.kind === 'rect' && typeof shape.rx === 'number') shape.rx *= Math.min(sx, sy)
    } else if (shape.kind === 'line') {
      shape.x1 *= sx
      shape.y1 *= sy
      shape.x2 *= sx
      shape.y2 *= sy
    } else if (shape.kind === 'polygon') {
      shape.points = shape.points.map((point) => ({ x: point.x * sx, y: point.y * sy }))
    } else if (shape.kind === 'text') {
      shape.x *= sx
      shape.y *= sy
    } else if (shape.kind === 'image') {
      shape.x *= sx
      shape.y *= sy
      shape.width *= sx
      shape.height *= sy
    }
  }
  for (const label of symbol.labels) {
    label.x *= sx
    label.y *= sy
  }
}

function instancePortToSymbolPort(
  blockPort: DiagramDocument['ports'][number],
  template?: SymbolPort,
): SymbolPort {
  const id = createId('pin')
  const side = blockPort.side
  const t = blockPort.t ?? template?.t ?? 0.5
  const port: SymbolPort = {
    id,
    name: blockPort.name,
    side,
    t,
  }
  if (typeof blockPort.x === 'number' && typeof blockPort.y === 'number') {
    port.x = blockPort.x
    port.y = blockPort.y
  } else if (template?.x !== undefined && template.y !== undefined) {
    port.x = template.x
    port.y = template.y
  }
  if (blockPort.guideU !== undefined) port.u = blockPort.guideU
  else if (template?.u !== undefined) port.u = template.u
  if (template?.guideId) port.guideId = template.guideId
  if (template?.lead) port.lead = template.lead
  if (template?.leadGuideId) port.leadGuideId = template.leadGuideId
  const direction = blockPort.direction ?? template?.direction
  if (direction) port.direction = direction
  return port
}

/**
 * Build a new library SymbolDefinition from a configured block instance (L1a).
 * Does not mutate the sheet document.
 */
export function exportBlockAsLibrarySymbol(
  doc: DiagramDocument,
  blockId: string,
  symbolName: string,
  options?: ExportBlockAsLibrarySymbolOptions,
): { ok: true; symbol: SymbolDefinition } | { ok: false; reason: string } {
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block?.symbolId) return { ok: false, reason: 'This block is not a symbol instance.' }
  const base = doc.symbols.find((item) => item.id === block.symbolId)
  if (!base) return { ok: false, reason: 'The symbol definition is missing from this document.' }

  const trimmed = symbolName.trim()
  if (!trimmed) return { ok: false, reason: 'A symbol name is required.' }

  const copy = duplicateDefinition(base)
  copy.name = trimmed
  copy.categoryId = options?.categoryId ?? 'cat_user'
  copy.portPolicy = options?.portPolicy ?? 'instance'
  delete copy.libraryId
  delete copy.libraryVersion

  const sx = block.width / base.width
  const sy = block.height / base.height
  scaleSymbolGeometry(copy, sx, sy)
  copy.width = block.width
  copy.height = block.height
  normalizeSymbolBodyRect(copy)
  copy.instanceDefaults = captureSymbolInstanceDefaults(block)

  const suppressed = new Set(block.suppressedPins ?? [])
  const blockPorts = doc.ports.filter((port) => port.blockId === blockId)
  const nextPorts: SymbolPort[] = []
  for (const blockPort of blockPorts) {
    if (blockPort.symbolPortId && suppressed.has(blockPort.symbolPortId)) continue
    const template = blockPort.symbolPortId ? base.ports.find((pin) => pin.id === blockPort.symbolPortId) : undefined
    nextPorts.push(instancePortToSymbolPort(blockPort, template))
  }
  if (nextPorts.length > 0) copy.ports = nextPorts
  else copy.ports = copy.ports.map((pin) => ({ ...pin, id: createId('pin') }))

  copy.revision = 1
  copy.bodyChecksum = symbolFingerprint(copy, doc.assets ?? [])
  return { ok: true, symbol: copy }
}