import type { DiagramDocument } from './document'

/** A2-P7a — diagram-level port marker (filled circle) visibility. Hit targets stay active. */
export type PortMarkerVisibility = 'always' | 'interactive' | 'hidden'

export function diagramPortMarkerVisibility(doc: DiagramDocument): PortMarkerVisibility {
  const value = doc.presentation?.portMarkerVisibility
  return value === 'interactive' || value === 'hidden' ? value : 'always'
}

export function setDiagramPortMarkerVisibility(doc: DiagramDocument, value: PortMarkerVisibility): boolean {
  const current = diagramPortMarkerVisibility(doc)
  if (current === value) return false
  if (value === 'always') {
    if (doc.presentation?.portMarkerVisibility) {
      delete doc.presentation.portMarkerVisibility
      if (Object.keys(doc.presentation).length === 0) delete doc.presentation
    }
    return true
  }
  doc.presentation = { ...(doc.presentation ?? {}), portMarkerVisibility: value }
  return true
}

export type PortMarkerContext = {
  mode: PortMarkerVisibility
  blockSelected: boolean
  portId: string
  selectedPortId: string | null
  hoveredPortId: string | null
  /** Wire / port tool, wire draft, or port drag in progress. */
  wiringReveal: boolean
  /** Port under snap cursor while wiring (hidden mode). */
  snapPortId: string | null
  /** Port being dragged in port tool. */
  draggedPortId: string | null
}

/** Whether the filled port **marker** (not the hit disc) should paint. */
export function shouldShowPortMarker(ctx: PortMarkerContext): boolean {
  if (ctx.mode === 'always') return true
  const direct =
    ctx.portId === ctx.selectedPortId ||
    ctx.portId === ctx.hoveredPortId ||
    ctx.portId === ctx.snapPortId ||
    ctx.portId === ctx.draggedPortId
  if (ctx.mode === 'interactive') {
    if (ctx.wiringReveal) return true
    return ctx.blockSelected || direct
  }
  return direct
}