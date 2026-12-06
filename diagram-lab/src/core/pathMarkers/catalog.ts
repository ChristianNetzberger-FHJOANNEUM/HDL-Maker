import type { PathMarkerShapeId } from '../document'

export type PathMarkerCatalogEntry = {
  id: PathMarkerShapeId
  viewBox: string
  refX: number
  refY: number
  /** Nominal markerWidth/Height when size param === 1 in strokeRelative mode. */
  baseStrokeRelativeSize: number
  /** Nominal markerWidth/Height when size param === 1 in absolute mode (diagram units). */
  baseAbsoluteSize: number
  /** World-space overflow from attachment point for paint bounds (approx). */
  boundsRadius: number
  /** SVG subtree (uses currentColor for stroke/fill). */
  content: string
}

const ARROW = 'M0,0 L6,3 L0,6 Z'

export const PATH_MARKER_CATALOG: Record<PathMarkerShapeId, PathMarkerCatalogEntry> = {
  arrowFilled: {
    id: 'arrowFilled',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 6,
    content: `<path d="${ARROW}" fill="currentColor"/>`,
  },
  arrowOpen: {
    id: 'arrowOpen',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 6,
    content: `<path d="${ARROW}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>`,
  },
  circle: {
    id: 'circle',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 5,
    content: `<circle cx="3" cy="3" r="2.6" fill="none" stroke="currentColor" stroke-width="1.1"/>`,
  },
  circleFilled: {
    id: 'circleFilled',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 5,
    content: `<circle cx="3" cy="3" r="2.8" fill="currentColor"/>`,
  },
  square: {
    id: 'square',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 5,
    content: `<rect x="0.5" y="0.5" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.1"/>`,
  },
  squareFilled: {
    id: 'squareFilled',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 5,
    content: `<rect x="0.3" y="0.3" width="5.4" height="5.4" fill="currentColor"/>`,
  },
  diamond: {
    id: 'diamond',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 5,
    content: `<path d="M3,0.4 L5.6,3 L3,5.6 L0.4,3 Z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>`,
  },
  diamondFilled: {
    id: 'diamondFilled',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 5,
    content: `<path d="M3,0.2 L5.8,3 L3,5.8 L0.2,3 Z" fill="currentColor"/>`,
  },
  bar: {
    id: 'bar',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 4,
    content: `<path d="M6,0.5 L6,5.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`,
  },
  barDouble: {
    id: 'barDouble',
    viewBox: '0 0 6 6',
    refX: 6,
    refY: 3,
    baseStrokeRelativeSize: 5,
    baseAbsoluteSize: 10,
    boundsRadius: 4,
    content: `<path d="M5.2,0.5 L5.2,5.5 M6.8,0.5 L6.8,5.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>`,
  },
}

export const PATH_MARKER_SHAPE_IDS = Object.keys(PATH_MARKER_CATALOG) as PathMarkerShapeId[]

export function isPathMarkerShapeId(value: string): value is PathMarkerShapeId {
  return Object.prototype.hasOwnProperty.call(PATH_MARKER_CATALOG, value)
}