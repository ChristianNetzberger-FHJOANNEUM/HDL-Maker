/**
 * OPT-4.1b — pure presentation builders shared by DiagramStage and headless regression.
 */

import {
  paintZIndex,
  sortedBlockIdsForPaint,
} from '../core/arrangement'
import type { DiagramProject } from '../core/component'
import { logicalPortName } from '../core/interface'
import {
  guidedPortLabelPlacement,
  labelPlacement,
  portAnchor,
  radialLeadSegment,
  resolveGuidedPortModel,
} from '../core/geometry'
import { labelText, isNameLabel } from '../core/nets'
import type { DiagramDocument, Point } from '../core/document'
import { blockTextFormat } from '../core/edit'
import {
  buildNetArrowAnalyses,
  segmentArrowMarkers,
  type NetArrowAnalysis,
} from '../core/wireArrowheads'
import { labelTextFormat } from '../core/nets'
import { labelDisplayTextAlign, wireLabelAnchorDx } from '../core/textTypography'
import type { MathRenderResult } from '../core/mathRender'
import type { FormattedTextResult } from '../core/formattedTextRender'
import type { EditorTool } from './interactionPolicy'
import type { Node } from '@vue-flow/core'

export type FlowNodeDescriptor = Node

export type WirePresentation = {
  id: string
  points: Point[]
  start: DiagramDocument['segments'][number]['start']
  end: DiagramDocument['segments'][number]['end']
  markerStart: string | boolean | undefined
  markerEnd: string | boolean | undefined
}

export type LabelPresentation = {
  id: string
  text: string
  format: string
  math: MathRenderResult | null
  formatted: FormattedTextResult | null
  plain: FormattedTextResult | null
  textAlign: string
  anchorDx: number
  inheritedOnly: boolean
  at: { x: number; y: number } | null
  fontSize: number | null
  visible: boolean
}

export type DiagramPresentationContext = {
  doc: DiagramDocument
  project: DiagramProject | null
  selected: ReadonlySet<string>
  tool: EditorTool
  resizing: boolean
  /** When set, this block shows resize handles for a uniform multi-select resize (non-formal groups only). */
  uniformAspectResizeAnchorId: string | null
  /** When set, member resize handles are suppressed (formal group selection). */
  formalGroupSelectionId: string | null
  portDragActive: boolean
  mathByBlock: ReadonlyMap<string, MathRenderResult>
  formattedByBlock: ReadonlyMap<string, FormattedTextResult>
  plainByBlock: ReadonlyMap<string, FormattedTextResult>
  mathByLabel: ReadonlyMap<string, MathRenderResult>
  formattedByLabel: ReadonlyMap<string, FormattedTextResult>
  plainByLabel: ReadonlyMap<string, FormattedTextResult>
  selectedPort: string | null
  visiblePortMarksForBlock: (blockId: string) => string[] | undefined
  /** UA1e.1b — suppress per-block resize handles while canonical selection is mixed-kind. */
  mixedKindSelectionActive?: boolean
}

export function buildFlowNodeForBlock(ctx: DiagramPresentationContext, blockId: string): FlowNodeDescriptor | null {
  const { doc, project, selected, tool, resizing, uniformAspectResizeAnchorId, formalGroupSelectionId, portDragActive, selectedPort } =
    ctx
  const block = doc.blocks.find((item) => item.id === blockId)
  if (!block) return null
  if (!block.componentId && block.name === 'Boundary' && !doc.ports.some((port) => port.blockId === block.id)) {
    return null
  }
  const symbol = block.symbolId ? doc.symbols.find((item) => item.id === block.symbolId) : undefined
  const zIndex = paintZIndex(doc, block.id)
  const mixedBodyMove =
    ctx.mixedKindSelectionActive === true &&
    selected.has(block.id) &&
    block.locked !== true &&
    tool === 'select' &&
    !resizing &&
    !portDragActive
  return {
    id: block.id,
    type: 'block',
    position: { x: block.x, y: block.y },
    class: mixedBodyMove ? 'mixed-body-move' : undefined,
    selectable: mixedBodyMove,
    data: {
      name: block.name,
      width: block.width,
      height: block.height,
      symbolWidth: symbol?.width,
      symbolHeight: symbol?.height,
      showName: block.showName !== false,
      showPortNames: block.showPortNames !== false,
      displayText: block.displayText ?? null,
      displayTextFormat: blockTextFormat(block),
      displayMath:
        blockTextFormat(block) === 'latex' ? ctx.mathByBlock.get(block.id) ?? null : null,
      displayFormatted:
        blockTextFormat(block) === 'markdown' ? ctx.formattedByBlock.get(block.id) ?? null : null,
      displayPlain:
        blockTextFormat(block) === 'plain' ? ctx.plainByBlock.get(block.id) ?? null : null,
      showDisplayText: block.showDisplayText !== false,
      displayTextOffsetX: block.displayTextOffset?.x ?? 0,
      displayTextOffsetY: block.displayTextOffset?.y ?? 0,
      nameOffsetX: block.nameOffset?.x ?? 0,
      nameOffsetY: block.nameOffset?.y ?? 0,
      appearance: block.style ?? null,
      ports: doc.ports
        .filter((port) => port.blockId === block.id)
        .map((port) => {
          const at = portAnchor(doc, port.id)
          const symbolPort = port.symbolPortId ? symbol?.ports.find((pin) => pin.id === port.symbolPortId) : undefined
          const guidedModel = symbol && !port.placed ? resolveGuidedPortModel(symbol, port, symbolPort) : null
          const guided = Boolean(guidedModel)
          const portName = logicalPortName(project, port)
          const label =
            guided && symbol && guidedModel
              ? guidedPortLabelPlacement(
                  symbol,
                  guidedModel.pin,
                  block.width,
                  block.height,
                  portName,
                  guidedModel.u,
                )
              : null
          return {
            ...port,
            name: portName,
            top: (at?.y ?? block.y) - block.y,
            left: (at?.x ?? block.x) - block.x,
            labelLeft: label?.x,
            labelTop: label?.y,
            missing: Boolean(port.symbolPortId && symbol && !symbol.ports.some((pin) => pin.id === port.symbolPortId)),
            guided,
          }
        }),
      leads: symbol
        ? doc.ports
            .filter((port) => port.blockId === block.id && !port.placed)
            .map((port) => {
              const symbolPort = port.symbolPortId ? symbol.ports.find((pin) => pin.id === port.symbolPortId) : undefined
              const model = resolveGuidedPortModel(symbol, port, symbolPort)
              if (!model) return null
              return radialLeadSegment(symbol, model.pin, block.width, block.height, model.u)
            })
            .filter((lead): lead is NonNullable<typeof lead> => lead !== null)
        : [],
      shapes: symbol ? symbol.shapes : null,
      labels: symbol ? symbol.labels : [],
      assets: doc.assets,
      selected: selected.has(block.id),
      handles:
        tool === 'select' &&
        !resizing &&
        !portDragActive &&
        !ctx.mixedKindSelectionActive &&
        block.locked !== true &&
        !formalGroupSelectionId &&
        ((selected.size === 1 && selected.has(block.id)) ||
          uniformAspectResizeAnchorId === block.id),
      locked: block.locked === true,
      portsLive: tool === 'select',
      selectedPort,
      visiblePortMarks: ctx.visiblePortMarksForBlock(block.id),
      mixedKindSelectionActive: ctx.mixedKindSelectionActive === true,
    },
    draggable:
      tool === 'select' &&
      !resizing &&
      !portDragActive &&
      !ctx.mixedKindSelectionActive &&
      block.locked !== true,
    connectable: false,
    style: {
      width: `${block.width}px`,
      height: `${block.height}px`,
      padding: 0,
      border: 'none',
      background: 'transparent',
      overflow: 'visible',
      zIndex,
    },
  }
}

export function buildAllFlowNodes(ctx: DiagramPresentationContext): FlowNodeDescriptor[] {
  const paintOrder = sortedBlockIdsForPaint(ctx.doc)
  return paintOrder.flatMap((blockId) => {
    const node = buildFlowNodeForBlock(ctx, blockId)
    return node ? [node] : []
  })
}

export function patchFlowNodeInPlace(target: FlowNodeDescriptor, next: FlowNodeDescriptor): void {
  target.position.x = next.position.x
  target.position.y = next.position.y
  if (next.style && typeof next.style === 'object' && target.style && typeof target.style === 'object') {
    Object.assign(target.style as object, next.style as object)
  }
  target.draggable = next.draggable
  target.selectable = next.selectable
  target.class = next.class
  const td = target.data as Record<string, unknown>
  const nd = next.data
  for (const key of Object.keys(nd)) {
    td[key] = nd[key]
  }
}

export function buildWireForSegment(
  doc: DiagramDocument,
  segmentId: string,
  analyses: Map<string, NetArrowAnalysis>,
): WirePresentation | null {
  const segment = doc.segments.find((item) => item.id === segmentId)
  if (!segment) return null
  const markers = segmentArrowMarkers(doc, segment, analyses)
  return {
    id: segment.id,
    points: [...segment.points],
    start: segment.start,
    end: segment.end,
    markerStart: markers.markerStart,
    markerEnd: markers.markerEnd,
  }
}

export function buildAllWires(doc: DiagramDocument): WirePresentation[] {
  const analyses = buildNetArrowAnalyses(doc)
  return doc.segments.map((segment) => buildWireForSegment(doc, segment.id, analyses)!)
}

export function patchWireInPlace(target: WirePresentation, next: WirePresentation): void {
  target.points.splice(0, target.points.length, ...next.points)
  target.start = next.start
  target.end = next.end
  target.markerStart = next.markerStart
  target.markerEnd = next.markerEnd
}

export function buildLabelForId(ctx: DiagramPresentationContext, labelId: string): LabelPresentation | null {
  const { doc } = ctx
  const label = doc.labels.find((item) => item.id === labelId)
  if (!label) return null
  const format = labelTextFormat(label)
  const text = labelText(doc, label)
  const fontSize = typeof label.fontSize === 'number' && label.fontSize > 0 ? label.fontSize : null
  const math = format === 'latex' ? ctx.mathByLabel.get(label.id) ?? null : null
  const formatted = format === 'markdown' ? ctx.formattedByLabel.get(label.id) ?? null : null
  const plainLayout =
    format === 'plain' && typeof label.displayText === 'string' ? ctx.plainByLabel.get(label.id) ?? null : null
  const textAlign = labelDisplayTextAlign(label)
  const layoutWidth =
    formatted?.ok ? formatted.width : math?.ok ? math.width : plainLayout?.ok ? plainLayout.width : 0
  const anchorDx = layoutWidth > 0 ? wireLabelAnchorDx(layoutWidth, textAlign) : 0
  const inheritedOnly = isNameLabel(label) && !label.displayText?.trim()
  return {
    id: label.id,
    text,
    format,
    math,
    formatted,
    plain: plainLayout,
    textAlign,
    anchorDx,
    inheritedOnly,
    at: labelPlacement(doc, label.id),
    fontSize,
    visible: label.visible !== false,
  }
}

export function buildAllLabels(ctx: DiagramPresentationContext): LabelPresentation[] {
  return ctx.doc.labels.map((label) => buildLabelForId(ctx, label.id)!)
}

export function patchLabelInPlace(target: LabelPresentation, next: LabelPresentation): void {
  target.text = next.text
  target.format = next.format
  target.math = next.math
  target.formatted = next.formatted
  target.plain = next.plain
  target.textAlign = next.textAlign
  target.anchorDx = next.anchorDx
  target.inheritedOnly = next.inheritedOnly
  target.at = next.at
  target.fontSize = next.fontSize
  target.visible = next.visible
}

export function cloneFlowNodes(nodes: FlowNodeDescriptor[]): FlowNodeDescriptor[] {
  return nodes.map((node) => ({
    ...node,
    position: { ...node.position },
    data: { ...node.data },
    style: { ...node.style },
  }))
}

export function cloneWireList(wires: WirePresentation[]): WirePresentation[] {
  return wires.map((wire) => ({ ...wire, points: [...wire.points] }))
}

export function cloneLabelList(labels: LabelPresentation[]): LabelPresentation[] {
  return labels.map((label) => ({ ...label, at: label.at ? { ...label.at } : null }))
}