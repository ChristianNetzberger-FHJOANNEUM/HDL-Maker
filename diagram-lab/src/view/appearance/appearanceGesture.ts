import type { DiagramDocument } from '../../core/document'

/** Ephemeral stage opacity (D6) while a continuous control is capturing — cleared on commit/cancel. */
export type AppearanceLiveOpacityTarget =
  | { kind: 'path-stroke'; id: string }
  | { kind: 'path-fill'; id: string }
  | { kind: 'stroke'; id: string }
  | { kind: 'block-fill'; id: string }
  | { kind: 'block-stroke'; id: string }

/** Host hooks supplied by DiagramStage (sheet-local gestures + discrete transacts). */
export type AppearanceGestureHost = {
  isGesturing: () => boolean
  beginSheetLocal: (label: string) => boolean
  preview: (apply: (draft: DiagramDocument) => void) => void
  commitGesture: () => boolean
  cancelGesture: () => boolean
  transact: (label: string, apply: (draft: DiagramDocument) => void, message: string) => void
  setLiveOpacityPreview: (target: AppearanceLiveOpacityTarget, opacity: number | null) => void
  /** Clears all ephemeral live-opacity presentation entries (D10). */
  clearLiveOpacityPreviews: () => void
}

export type AppearanceContinuousGesture = {
  onPointerDown: (baselineKey: string) => void
  onInput: (apply: (draft: DiagramDocument) => void) => void
  onPointerUp: (currentKey: string) => void
  onKeydownEscape: () => void
}

export function createAppearanceContinuousGesture(host: AppearanceGestureHost, label: string): AppearanceContinuousGesture {
  let baselineKey: string | null = null
  let active = false
  let previewDirty = false

  const end = (currentKey: string): void => {
    if (!active && !previewDirty) return
    active = false
    const unchanged = baselineKey !== null && currentKey === baselineKey && !previewDirty
    previewDirty = false
    if (unchanged) host.cancelGesture()
    else host.commitGesture()
    baselineKey = null
  }

  return {
    onPointerDown: (key: string) => {
      if (host.isGesturing()) host.cancelGesture()
      if (!host.beginSheetLocal(label)) {
        active = false
        baselineKey = null
        return
      }
      baselineKey = key
      previewDirty = false
      active = true
    },
    onInput: (apply) => {
      if (!active && host.isGesturing()) host.cancelGesture()
      if (!active) {
        if (!host.beginSheetLocal(label)) return
        active = true
        previewDirty = false
        if (baselineKey === null) baselineKey = ''
      }
      previewDirty = true
      host.preview(apply)
    },
    onPointerUp: end,
    onKeydownEscape: () => {
      if (!active) return
      active = false
      baselineKey = null
      previewDirty = false
      host.cancelGesture()
    },
  }
}

export function appearanceDiscrete(
  host: AppearanceGestureHost,
  label: string,
  apply: (draft: DiagramDocument) => void,
  message: string,
  unchanged?: () => boolean,
): void {
  if (unchanged?.()) return
  if (host.isGesturing()) host.cancelGesture()
  host.transact(label, apply, message)
}