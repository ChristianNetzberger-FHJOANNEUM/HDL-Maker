import { imageAssetIds } from './assets'
import type { DiagramDocument, ImageAsset, SymbolDefinition } from './document'
import { emptyDocument } from './edit'
import { cloneSymbol } from './library'

/** Isolated library-symbol edit buffer (L2a-Fix2). Does not mutate embedded sheet definitions. */
export type LibrarySymbolEditDraft = {
  symbol: SymbolDefinition
  assets: ImageAsset[]
  dirty: boolean
}

export function librarySymbolEditDraft(symbol: SymbolDefinition, libraryAssets: ImageAsset[]): LibrarySymbolEditDraft {
  const copy = cloneSymbol(symbol)
  const needed = new Set(imageAssetIds(copy.shapes))
  const assets = libraryAssets
    .filter((asset) => needed.has(asset.id))
    .map((asset) => JSON.parse(JSON.stringify(asset)) as ImageAsset)
  return { symbol: copy, assets, dirty: false }
}

export function scratchDocumentForDraft(draft: LibrarySymbolEditDraft): DiagramDocument {
  const doc = emptyDocument()
  doc.symbols.push(cloneSymbol(draft.symbol))
  doc.assets = [...draft.assets]
  return doc
}

export function pullDraftFromScratch(draft: LibrarySymbolEditDraft, doc: DiagramDocument): void {
  const symbol = doc.symbols[0]
  if (!symbol) return
  draft.symbol = cloneSymbol(symbol)
  draft.assets = [...(doc.assets ?? [])]
  draft.dirty = true
}