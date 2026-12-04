import type { Block, BlockStyle, SymbolDefinition, SymbolInstanceDefaults } from './document'

function cloneStyle(style: BlockStyle): BlockStyle {
  return JSON.parse(JSON.stringify(style)) as BlockStyle
}

/** Capture reusable instance presentation from a configured block (L1a-Fix1). */
export function captureSymbolInstanceDefaults(block: Block): SymbolInstanceDefaults | undefined {
  const out: SymbolInstanceDefaults = {}
  if (block.style && Object.keys(block.style).length > 0) out.style = cloneStyle(block.style)
  if (block.showName === false) out.showName = false
  if (block.showPortNames === false) out.showPortNames = false
  const text = block.displayText?.trim()
  if (text) out.displayText = block.displayText
  if (block.showDisplayText === false) out.showDisplayText = false
  if (block.textFormat && block.textFormat !== 'plain') out.textFormat = block.textFormat
  if (typeof block.fontSize === 'number') out.fontSize = block.fontSize
  if (block.textAlign) out.textAlign = block.textAlign
  if (block.displayTextOffset && (block.displayTextOffset.x !== 0 || block.displayTextOffset.y !== 0)) {
    out.displayTextOffset = { ...block.displayTextOffset }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** Apply symbol defaults to a newly instantiated block. */
export function applySymbolInstanceDefaults(block: Block, defaults?: SymbolInstanceDefaults): void {
  if (!defaults) return
  if (defaults.style) block.style = cloneStyle(defaults.style)
  if (defaults.showName !== undefined) {
    if (defaults.showName) delete block.showName
    else block.showName = false
  }
  if (defaults.showPortNames !== undefined) {
    if (defaults.showPortNames) delete block.showPortNames
    else block.showPortNames = false
  }
  if (defaults.displayText !== undefined) {
    const trimmed = defaults.displayText.trim()
    if (trimmed) block.displayText = defaults.displayText
    else delete block.displayText
  }
  if (defaults.showDisplayText !== undefined) {
    if (defaults.showDisplayText) delete block.showDisplayText
    else block.showDisplayText = false
  }
  if (defaults.textFormat) block.textFormat = defaults.textFormat
  else if (defaults.displayText && !block.textFormat) delete block.textFormat
  if (defaults.fontSize !== undefined) block.fontSize = defaults.fontSize
  if (defaults.textAlign !== undefined) block.textAlign = defaults.textAlign
  if (defaults.displayTextOffset) block.displayTextOffset = { ...defaults.displayTextOffset }
}

/** Compare presentation defaults for regression tests (ignores symbol/block ids). */
export function sameInstanceDefaults(
  a: SymbolInstanceDefaults | undefined,
  b: SymbolInstanceDefaults | undefined,
): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

export function defaultSymbolNameFromBlock(block: Block): string {
  const text = block.displayText?.trim()
  if (text) {
    const first = text
      .split('\n')[0]
      ?.replace(/[*#_`]/g, '')
      .trim()
    if (first && first.length > 0 && first.length <= 64) return first
  }
  const logical = block.name.trim()
  if (logical && !/^U\d+$/i.test(logical) && logical.toLowerCase() !== 'generic block') return logical
  return 'Symbol'
}

/** Instance outline paint for port-less full-box rects (text box, decorative frames). */
export function symbolInstanceFlushBody(
  shapes: SymbolDefinition['shapes'] | null | undefined,
  portCount: number,
  symbolWidth: number,
  symbolHeight: number,
): boolean {
  if (!shapes || shapes.length !== 1 || shapes[0].kind !== 'rect') return false
  if (portCount > 0) return true
  const body = shapes[0]
  return body.x === 0 && body.y === 0 && body.width === symbolWidth && body.height === symbolHeight
}

export function palettePreviewFromSymbol(symbol: SymbolDefinition): {
  bodyFill: string | null | undefined
  bodyStroke: string | undefined
  showPortNames: boolean
  flushBody: boolean
  caption: string | null
} {
  const style = symbol.instanceDefaults?.style
  let bodyFill: string | null | undefined
  if (style) {
    if (style.fillTransparent) bodyFill = null
    else if (typeof style.fill === 'string' && style.fill.length > 0) bodyFill = style.fill
    else bodyFill = undefined
  }
  const bodyStroke = typeof style?.stroke === 'string' && style.stroke.length > 0 ? style.stroke : undefined
  const flushBody = symbol.shapes.length === 1 && symbol.shapes[0]?.kind === 'rect'
  const caption =
    symbol.instanceDefaults?.displayText && symbol.instanceDefaults.showDisplayText !== false
      ? symbol.instanceDefaults.displayText.split('\n')[0]?.replace(/[*#_`]/g, '').trim() ?? null
      : null
  return {
    bodyFill,
    bodyStroke,
    showPortNames: symbol.instanceDefaults?.showPortNames !== false,
    flushBody,
    caption: caption && caption.length > 0 ? caption : null,
  }
}