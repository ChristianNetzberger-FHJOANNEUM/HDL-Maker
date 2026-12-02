/**
 * OPT-4.1c.3-B — gesture-local idle presentation capture (deep-cloned, pre-preview).
 */

import {
  cloneFlowNodes,
  cloneLabelList,
  cloneWireList,
  type FlowNodeDescriptor,
  type LabelPresentation,
  type WirePresentation,
} from '../view/diagramPresentationBuild'

export type IdlePresentationCapture = {
  sheetId: string
  nodes: FlowNodeDescriptor[]
  wires: WirePresentation[]
  labels: LabelPresentation[]
}

let capture: IdlePresentationCapture | null = null

/** Store a deep clone so live presentation mutation cannot alias snapshot records. */
export function setIdlePresentationCaptureFromLive(
  sheetId: string,
  nodes: FlowNodeDescriptor[],
  wires: WirePresentation[],
  labels: LabelPresentation[],
): void {
  capture = {
    sheetId,
    nodes: cloneFlowNodes(nodes),
    wires: cloneWireList(wires),
    labels: cloneLabelList(labels),
  }
}

export function setIdlePresentationCapture(next: IdlePresentationCapture | null): void {
  capture = next
}

export function takeIdlePresentationCapture(sheetId: string): IdlePresentationCapture | null {
  if (!capture || capture.sheetId !== sheetId) return null
  const snap = capture
  capture = null
  return snap
}

export function clearIdlePresentationCapture(): void {
  capture = null
}

export function peekIdlePresentationCapture(): IdlePresentationCapture | null {
  return capture
}