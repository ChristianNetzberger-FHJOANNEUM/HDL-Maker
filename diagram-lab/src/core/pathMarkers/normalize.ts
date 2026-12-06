import type { PathMarkerInstance, PathMarkerShapeId, PathMarkerSizeMode } from '../document'
import { isPathMarkerShapeId, PATH_MARKER_CATALOG } from './catalog'

export const MARKER_SIZE_STROKE_RELATIVE_MIN = 0.5
export const MARKER_SIZE_STROKE_RELATIVE_MAX = 24
export const MARKER_SIZE_ABSOLUTE_MIN = 2
export const MARKER_SIZE_ABSOLUTE_MAX = 64

export type NormalizedPathMarkerInstance = {
  shape: PathMarkerShapeId
  size: number
  sizeMode: PathMarkerSizeMode
}

export function normalizePathMarkerSizeMode(mode: PathMarkerSizeMode | undefined): PathMarkerSizeMode {
  return mode === 'absolute' ? 'absolute' : 'strokeRelative'
}

export function defaultMarkerSize(shape: PathMarkerShapeId, mode: PathMarkerSizeMode): number {
  const entry = PATH_MARKER_CATALOG[shape]
  return mode === 'absolute' ? entry.baseAbsoluteSize : entry.baseStrokeRelativeSize
}

export function clampMarkerSize(size: number, mode: PathMarkerSizeMode): number {
  if (!Number.isFinite(size) || size <= 0) return mode === 'absolute' ? MARKER_SIZE_ABSOLUTE_MIN : MARKER_SIZE_STROKE_RELATIVE_MIN
  if (mode === 'absolute') return Math.min(MARKER_SIZE_ABSOLUTE_MAX, Math.max(MARKER_SIZE_ABSOLUTE_MIN, size))
  return Math.min(MARKER_SIZE_STROKE_RELATIVE_MAX, Math.max(MARKER_SIZE_STROKE_RELATIVE_MIN, size))
}

/** Returns null when the instance is absent or invalid (treat as no marker). */
export function normalizePathMarkerInstance(
  raw: PathMarkerInstance | undefined | null,
): NormalizedPathMarkerInstance | null {
  if (!raw || typeof raw.shape !== 'string' || !isPathMarkerShapeId(raw.shape)) return null
  const sizeMode = normalizePathMarkerSizeMode(raw.sizeMode)
  const size = clampMarkerSize(
    typeof raw.size === 'number' ? raw.size : defaultMarkerSize(raw.shape, sizeMode),
    sizeMode,
  )
  return { shape: raw.shape, size, sizeMode }
}

export function mergePathMarkerInstance(
  existing: PathMarkerInstance | undefined,
  patch: Partial<PathMarkerInstance> | null,
): PathMarkerInstance | undefined {
  if (patch === null) return undefined
  const base = existing ? { ...existing } : ({} as PathMarkerInstance)
  if (patch.shape !== undefined) {
    if (!isPathMarkerShapeId(patch.shape)) return undefined
    base.shape = patch.shape
  }
  if (!base.shape || !isPathMarkerShapeId(base.shape)) return undefined
  if (patch.size !== undefined) {
    if (!Number.isFinite(patch.size)) delete base.size
    else base.size = patch.size
  }
  if (patch.sizeMode !== undefined) {
    if (patch.sizeMode !== 'absolute' && patch.sizeMode !== 'strokeRelative') delete base.sizeMode
    else base.sizeMode = patch.sizeMode
  }
  return base
}