/**
 * UA1a-Fix1 — clipboard fragment ownership (simulated DataTransfer; not OS integration).
 */
import { emptyDocument } from '../core/edit'
import { captureFragment, pasteFragment, placeTemplate, type Fragment } from '../core/edit'
import {
  clipboardClaimsFragment,
  fragmentMarkerPlainText,
  parseFragmentFromClipboardText,
  readFragmentFromDataTransfer,
  serializeFragmentForClipboard,
  writeFragmentToDataTransfer,
} from '../core/clipboardFragment'
import { clipboardHasImage } from '../core/importArtwork'

type Check = (ok: boolean, message: string) => void

class MockDataTransfer implements DataTransfer {
  private store = new Map<string, string>()
  files: FileList = [] as unknown as FileList
  items: DataTransferItemList = [] as unknown as DataTransferItemList
  dropEffect: DataTransfer['dropEffect'] = 'none'
  effectAllowed: DataTransfer['effectAllowed'] = 'uninitialized'
  types: readonly string[] = []

  clearData(format?: string): void {
    if (format) this.store.delete(format)
    else this.store.clear()
    this.syncTypes()
  }

  getData(format: string): string {
    return this.store.get(format) ?? ''
  }

  setData(format: string, data: string): void {
    this.store.set(format, data)
    this.syncTypes()
  }

  setDragImage(): void {}

  private syncTypes(): void {
    this.types = [...this.store.keys()]
  }
}

function simulateExternalText(data: MockDataTransfer, text: string): void {
  data.setData('text/plain', text)
}

function simulateExternalImageFlag(data: MockDataTransfer): void {
  Object.defineProperty(data, 'types', { value: ['Files', 'text/plain'], configurable: true })
  Object.defineProperty(data, 'files', {
    value: [{ type: 'image/png', name: 'shot.png' }],
    configurable: true,
  })
}

function resolvePasteKind(data: DataTransfer): 'fragment' | 'image' | 'text' | 'none' {
  if (readFragmentFromDataTransfer(data)) return 'fragment'
  if (clipboardHasImage(data)) return 'image'
  const plain = data.getData('text/plain')
  if (plain.trim().length > 0 && !parseFragmentFromClipboardText(plain)) return 'text'
  return 'none'
}

export function runUa1aFix1Selfcheck(check: Check): void {
  const doc = emptyDocument()
  const blockId = placeTemplate(doc, { name: 'Process', width: 200, height: 120 }, false)
  const fragment = captureFragment(doc, [blockId])
  const xfer = new MockDataTransfer()
  writeFragmentToDataTransfer(xfer, fragment)
  check(clipboardClaimsFragment(xfer), 'F1: fragment MIME/marker written')
  const read = readFragmentFromDataTransfer(xfer)
  check(Boolean(read && read.blocks.length === 1), 'F1: fragment round-trip')

  const external = new MockDataTransfer()
  simulateExternalText(external, 'Signal Processing')
  check(resolvePasteKind(external) === 'text', 'F1-01 setup external text')

  const afterNativeCopy = new MockDataTransfer()
  writeFragmentToDataTransfer(afterNativeCopy, fragment)
  check(resolvePasteKind(afterNativeCopy) === 'fragment', 'F1-01 native copy overrides stale text on clipboard')

  const imgThenNative = new MockDataTransfer()
  simulateExternalImageFlag(imgThenNative)
  writeFragmentToDataTransfer(imgThenNative, fragment)
  check(resolvePasteKind(imgThenNative) === 'fragment', 'F1-02 native copy overrides stale image')

  const nativeThenImg = new MockDataTransfer()
  simulateExternalImageFlag(nativeThenImg)
  check(resolvePasteKind(nativeThenImg) === 'image', 'F1-03 external image after native replaced clipboard')

  const nativeThenText = new MockDataTransfer()
  simulateExternalText(nativeThenText, 'Obsidian note')
  check(resolvePasteKind(nativeThenText) === 'text', 'F1-04 external text after native')

  const markerOnly = fragmentMarkerPlainText(serializeFragmentForClipboard(fragment))
  check(parseFragmentFromClipboardText(markerOnly) !== null, 'F1: text/plain marker fallback')

  const pasted = pasteFragment(doc, fragment, 20, 20)
  check(pasted.length === 1, 'F1-05 fragment paste creates block')

  const markerText = parseFragmentFromClipboardText('Hello')
  check(markerText === null, 'F1-07 plain text not mistaken for fragment')

  const empty = new MockDataTransfer()
  check(resolvePasteKind(empty) === 'none', 'F1-12 empty clipboard is none')

  const artworkDoc = emptyDocument()
  const artFrag = captureFragment(artworkDoc, [blockId])
  check(artFrag.blocks[0]?.symbolId === fragment.blocks[0]?.symbolId, 'F1-09 fragment retains symbol refs')
}