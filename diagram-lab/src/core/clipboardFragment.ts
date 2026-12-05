/**
 * UA1a-Fix1 — OS clipboard representation for native Diagram Lab fragment copy/paste.
 */
import type { Fragment } from './edit'

/** Chromium accepts custom MIME types on copy/paste via clipboardData. */
export const FRAGMENT_CLIPBOARD_MIME = 'application/vnd.diagram-lab.fragment+json'

/** Unlikely in user-authored text; prefixes the JSON fallback on text/plain. */
const MARKER = '\u2060DLFRAG1:'

export type ClipboardFragmentPayload = { v: 1; fragment: Fragment }

export function serializeFragmentForClipboard(fragment: Fragment): string {
  return JSON.stringify({ v: 1, fragment } satisfies ClipboardFragmentPayload)
}

export function parseFragmentJson(json: string): Fragment | null {
  try {
    const parsed = JSON.parse(json) as ClipboardFragmentPayload
    if (parsed?.v !== 1 || !parsed.fragment || !Array.isArray(parsed.fragment.blocks)) return null
    const paths = parsed.fragment.graphicPaths
    if (paths !== undefined && !Array.isArray(paths)) return null
    const strokes = parsed.fragment.strokes
    if (strokes !== undefined && !Array.isArray(strokes)) return null
    return parsed.fragment
  } catch {
    return null
  }
}

export function parseFragmentFromClipboardText(text: string): Fragment | null {
  if (!text.startsWith(MARKER)) return null
  return parseFragmentJson(text.slice(MARKER.length))
}

export function fragmentMarkerPlainText(json: string): string {
  return `${MARKER}${json}`
}

export function writeFragmentToDataTransfer(data: DataTransfer, fragment: Fragment): void {
  const json = serializeFragmentForClipboard(fragment)
  try {
    data.setData(FRAGMENT_CLIPBOARD_MIME, json)
  } catch {
    /* Some hosts reject unknown types; text/plain fallback remains. */
  }
  data.setData('text/plain', fragmentMarkerPlainText(json))
}

export function readFragmentFromDataTransfer(data: DataTransfer): Fragment | null {
  try {
    const custom = data.getData(FRAGMENT_CLIPBOARD_MIME)
    if (custom) {
      const parsed = parseFragmentJson(custom)
      if (parsed) return parsed
    }
  } catch {
    /* getData may throw when type is unavailable. */
  }
  const plain = data.getData('text/plain')
  if (plain) {
    const fromMarker = parseFragmentFromClipboardText(plain)
    if (fromMarker) return fromMarker
  }
  return null
}

export function clipboardClaimsFragment(data: DataTransfer): boolean {
  const types = [...data.types]
  if (types.includes(FRAGMENT_CLIPBOARD_MIME)) return true
  try {
    const plain = data.getData('text/plain')
    return plain.startsWith(MARKER)
  } catch {
    return false
  }
}

export function fragmentsStructurallyEqual(a: Fragment | null, b: Fragment | null): boolean {
  if (!a || !b) return false
  return serializeFragmentForClipboard(a) === serializeFragmentForClipboard(b)
}