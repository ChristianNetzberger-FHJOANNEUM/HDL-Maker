/**
 * C2d.2 — opt-in render-pipeline counters (browser bench diagnostic pass only).
 * Uses the same enable gate as benchInstrumentation.
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

let stageViewportSetCalls = 0
let flowBridgeSetViewportCalls = 0
let flowBridgeViewportPublishCalls = 0
let computedWorldStyleEval = 0
let computedFlowNodesEval = 0
let computedWiresEval = 0
let computedLabelsEval = 0
let blockNodeUpdateCalls = 0
let longTaskCount = 0
let longTaskDurationMs = 0

export type RenderPipelineInstrumentationSnapshot = {
  stageViewportSetCalls: number
  flowBridgeSetViewportCalls: number
  flowBridgeViewportPublishCalls: number
  computedWorldStyleEval: number
  computedFlowNodesEval: number
  computedWiresEval: number
  computedLabelsEval: number
  blockNodeUpdateCalls: number
  longTaskCount: number
  longTaskDurationMs: number
}

export function resetRenderPipelineInstrumentation(): void {
  stageViewportSetCalls = 0
  flowBridgeSetViewportCalls = 0
  flowBridgeViewportPublishCalls = 0
  computedWorldStyleEval = 0
  computedFlowNodesEval = 0
  computedWiresEval = 0
  computedLabelsEval = 0
  blockNodeUpdateCalls = 0
  longTaskCount = 0
  longTaskDurationMs = 0
}

export function snapshotRenderPipelineInstrumentation(): RenderPipelineInstrumentationSnapshot {
  return {
    stageViewportSetCalls,
    flowBridgeSetViewportCalls,
    flowBridgeViewportPublishCalls,
    computedWorldStyleEval,
    computedFlowNodesEval,
    computedWiresEval,
    computedLabelsEval,
    blockNodeUpdateCalls,
    longTaskCount,
    longTaskDurationMs,
  }
}

function gated(): boolean {
  return isBenchInstrumentationEnabled()
}

export function recordStageViewportSet(): void {
  if (!gated()) return
  stageViewportSetCalls += 1
}

export function recordFlowBridgeSetViewport(): void {
  if (!gated()) return
  flowBridgeSetViewportCalls += 1
}

export function recordFlowBridgeViewportPublish(): void {
  if (!gated()) return
  flowBridgeViewportPublishCalls += 1
}

export function recordWorldStyleComputedEval(): void {
  if (!gated()) return
  computedWorldStyleEval += 1
}

export function recordFlowNodesComputedEval(): void {
  if (!gated()) return
  computedFlowNodesEval += 1
}

export function recordWiresComputedEval(): void {
  if (!gated()) return
  computedWiresEval += 1
}

export function recordLabelsComputedEval(): void {
  if (!gated()) return
  computedLabelsEval += 1
}

export function recordBlockNodeUpdate(): void {
  if (!gated()) return
  blockNodeUpdateCalls += 1
}

export function recordLongTask(durationMs: number): void {
  if (!gated()) return
  longTaskCount += 1
  longTaskDurationMs += durationMs
}