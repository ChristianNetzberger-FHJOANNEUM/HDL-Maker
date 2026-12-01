/**
 * OPT-4.1b — incremental presentation publication during block-placement previews.
 */

import { triggerRef, type Ref, type ShallowRef } from 'vue'
import { computeBlockPlacementPresentationClosure } from '../core/presentationClosureLocal'
import { timePreviewAttributionPhase } from '../core/previewAttributionTiming'
import {
  recordFlowNodePresentationPatch,
  recordLabelPresentationPatch,
  recordScopedPresentationPublish,
  recordWirePresentationPatch,
} from '../core/presentationPublicationInstrumentation'
import { netArrowAnalysesForOrdinaryBlockPlacementPreview } from '../core/gestureSemanticNetArrow'
import {
  buildFlowNodeForBlock,
  buildLabelForId,
  buildWireForSegment,
  cloneFlowNodes,
  cloneLabelList,
  cloneWireList,
  patchFlowNodeInPlace,
  patchLabelInPlace,
  patchWireInPlace,
  type DiagramPresentationContext,
  type FlowNodeDescriptor,
  type LabelPresentation,
  type WirePresentation,
} from './diagramPresentationBuild'

export type ScopedPresentationBuckets = {
  active: Ref<boolean>
  flowNodes: ShallowRef<FlowNodeDescriptor[]>
  wires: ShallowRef<WirePresentation[]>
  labels: ShallowRef<LabelPresentation[]>
}

export function resetScopedPresentation(buckets: ScopedPresentationBuckets): void {
  buckets.active.value = false
  buckets.flowNodes.value = []
  buckets.wires.value = []
  buckets.labels.value = []
}

export function captureScopedPresentationFromFull(
  buckets: ScopedPresentationBuckets,
  fullNodes: FlowNodeDescriptor[],
  fullWires: WirePresentation[],
  fullLabels: LabelPresentation[],
): void {
  buckets.flowNodes.value = cloneFlowNodes(fullNodes)
  buckets.wires.value = cloneWireList(fullWires)
  buckets.labels.value = cloneLabelList(fullLabels)
  buckets.active.value = true
}

export function publishScopedBlockPlacementPreview(
  buckets: ScopedPresentationBuckets,
  ctx: DiagramPresentationContext,
  movedBlockIds: ReadonlySet<string>,
): void {
  recordScopedPresentationPublish()
  timePreviewAttributionPhase('presentation.scopedPatch', () => {
    const closure = timePreviewAttributionPhase('presentation.closure', () =>
      computeBlockPlacementPresentationClosure(ctx.doc, movedBlockIds),
    )
    const analyses = timePreviewAttributionPhase('presentation.netArrow', () =>
      netArrowAnalysesForOrdinaryBlockPlacementPreview(ctx.doc, { ordinaryBlockPlacementPreview: true }),
    )

    const blockIndex = new Map(buckets.flowNodes.value.map((node, index) => [node.id, index]))
    for (const blockId of closure.blockIds) {
      const next = buildFlowNodeForBlock(ctx, blockId)
      if (!next) continue
      const index = blockIndex.get(blockId)
      if (index === undefined) continue
      patchFlowNodeInPlace(buckets.flowNodes.value[index]!, next)
      recordFlowNodePresentationPatch()
    }
    triggerRef(buckets.flowNodes)

    const wireIndex = new Map(buckets.wires.value.map((wire, index) => [wire.id, index]))
    for (const segmentId of closure.segmentIds) {
      const next = buildWireForSegment(ctx.doc, segmentId, analyses)
      if (!next) continue
      const index = wireIndex.get(segmentId)
      if (index === undefined) continue
      patchWireInPlace(buckets.wires.value[index]!, next)
      recordWirePresentationPatch()
    }
    triggerRef(buckets.wires)

    const labelIndex = new Map(buckets.labels.value.map((label, index) => [label.id, index]))
    for (const labelId of closure.labelIds) {
      const next = buildLabelForId(ctx, labelId)
      if (!next) continue
      const index = labelIndex.get(labelId)
      if (index === undefined) continue
      patchLabelInPlace(buckets.labels.value[index]!, next)
      recordLabelPresentationPatch()
    }
    triggerRef(buckets.labels)
  })
}