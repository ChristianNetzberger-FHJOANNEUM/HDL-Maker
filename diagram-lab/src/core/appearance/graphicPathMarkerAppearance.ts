import type {
  DiagramDocument,
  GraphicPath,
  PathMarkerInstance,
  PathMarkerShapeId,
  PathMarkerSizeMode,
} from '../document'
import { setGraphicPathStyle } from '../edit'
import {
  mergePathMarkerInstance,
  normalizePathMarkerInstance,
  normalizePathMarkerSizeMode,
  defaultMarkerSize,
} from '../pathMarkers/normalize'
import { type AppearanceScalar, scalarUniformValue, uniformScalar } from './appearanceScalar'

export type PathMarkerEndpoint = 'start' | 'end'

export type GraphicPathMarkerEndpointView = {
  endpointActive: boolean
  shape: AppearanceScalar<PathMarkerShapeId | 'none'>
  size: AppearanceScalar<number>
  sizeMode: AppearanceScalar<PathMarkerSizeMode>
}

function markerField(path: GraphicPath, endpoint: PathMarkerEndpoint): PathMarkerInstance | undefined | null {
  return endpoint === 'start' ? path.style?.markerStart : path.style?.markerEnd
}

function effectiveShape(path: GraphicPath, endpoint: PathMarkerEndpoint): PathMarkerShapeId | 'none' {
  const n = normalizePathMarkerInstance(markerField(path, endpoint))
  return n?.shape ?? 'none'
}

function effectiveSize(path: GraphicPath, endpoint: PathMarkerEndpoint): number {
  const n = normalizePathMarkerInstance(markerField(path, endpoint))
  if (!n) return defaultMarkerSize('arrowFilled', 'strokeRelative')
  return n.size
}

function effectiveSizeMode(path: GraphicPath, endpoint: PathMarkerEndpoint): PathMarkerSizeMode {
  const n = normalizePathMarkerInstance(markerField(path, endpoint))
  return normalizePathMarkerSizeMode(n?.sizeMode)
}

export function graphicPathMarkerEndpointActive(paths: readonly GraphicPath[], endpoint: PathMarkerEndpoint): boolean {
  return paths.length > 0 && paths.every((path) => normalizePathMarkerInstance(markerField(path, endpoint)) !== null)
}

export function buildGraphicPathMarkerEndpointView(
  paths: readonly GraphicPath[],
  endpoint: PathMarkerEndpoint,
): GraphicPathMarkerEndpointView {
  return {
    endpointActive: graphicPathMarkerEndpointActive(paths, endpoint),
    shape: uniformScalar(
      paths.map((path) => effectiveShape(path, endpoint)),
      (a, b) => a === b,
    ),
    size: uniformScalar(
      paths.map((path) => effectiveSize(path, endpoint)),
      (a, b) => Math.abs(a - b) < 0.0005,
    ),
    sizeMode: uniformScalar(
      paths.map((path) => effectiveSizeMode(path, endpoint)),
      (a, b) => a === b,
    ),
  }
}

export { scalarUniformValue }

function stylePatchForEndpoint(
  endpoint: PathMarkerEndpoint,
  value: PathMarkerInstance | null,
): { markerStart?: PathMarkerInstance | null; markerEnd?: PathMarkerInstance | null } {
  if (endpoint === 'start') return { markerStart: value }
  return { markerEnd: value }
}

function resolvedMarkerInstance(
  existing: PathMarkerInstance | undefined,
  patch: Partial<PathMarkerInstance> | null,
): PathMarkerInstance | null {
  if (patch === null) return null
  const merged = mergePathMarkerInstance(existing, patch)
  if (!merged) return null
  const normalized = normalizePathMarkerInstance(merged)
  if (!normalized) return null
  return {
    shape: normalized.shape,
    size: normalized.size,
    sizeMode: normalized.sizeMode,
  }
}

export function applyGraphicPathMarkerEndpoint(
  doc: DiagramDocument,
  pathIds: readonly string[],
  endpoint: PathMarkerEndpoint,
  patch: Partial<PathMarkerInstance> | null,
): void {
  for (const id of pathIds) {
    const path = doc.graphicPaths.find((item) => item.id === id)
    if (!path || path.closed) continue
    const existing = markerField(path, endpoint) ?? undefined
    const next = resolvedMarkerInstance(existing, patch)
    setGraphicPathStyle(doc, id, stylePatchForEndpoint(endpoint, next))
  }
}

export function applyGraphicPathMarkerShape(
  doc: DiagramDocument,
  pathIds: readonly string[],
  endpoint: PathMarkerEndpoint,
  shape: PathMarkerShapeId | 'none',
): void {
  if (shape === 'none') {
    applyGraphicPathMarkerEndpoint(doc, pathIds, endpoint, null)
    return
  }
  for (const id of pathIds) {
    const path = doc.graphicPaths.find((item) => item.id === id)
    if (!path || path.closed) continue
    const existing = markerField(path, endpoint) ?? undefined
    const prior = normalizePathMarkerInstance(existing)
    const patch: Partial<PathMarkerInstance> = prior
      ? { shape, size: prior.size, sizeMode: prior.sizeMode }
      : { shape }
    const next = resolvedMarkerInstance(existing ?? undefined, patch)
    setGraphicPathStyle(doc, id, stylePatchForEndpoint(endpoint, next))
  }
}

export function applyGraphicPathMarkerSize(
  doc: DiagramDocument,
  pathIds: readonly string[],
  endpoint: PathMarkerEndpoint,
  size: number,
): void {
  for (const id of pathIds) {
    const path = doc.graphicPaths.find((item) => item.id === id)
    if (!path || path.closed) continue
    const prior = normalizePathMarkerInstance(markerField(path, endpoint))
    if (!prior) continue
    applyGraphicPathMarkerEndpoint(doc, [id], endpoint, {
      shape: prior.shape,
      size,
      sizeMode: prior.sizeMode,
    })
  }
}

export function applyGraphicPathMarkerSizeMode(
  doc: DiagramDocument,
  pathIds: readonly string[],
  endpoint: PathMarkerEndpoint,
  sizeMode: PathMarkerSizeMode,
): void {
  for (const id of pathIds) {
    const path = doc.graphicPaths.find((item) => item.id === id)
    if (!path || path.closed) continue
    const prior = normalizePathMarkerInstance(markerField(path, endpoint))
    if (!prior) continue
    applyGraphicPathMarkerEndpoint(doc, [id], endpoint, {
      shape: prior.shape,
      size: prior.size,
      sizeMode,
    })
  }
}