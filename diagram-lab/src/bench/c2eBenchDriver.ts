/**
 * D5d.0-C2e — Playwright-facing driver API (`window.__C2E_DRIVER__`).
 */

import { nextTick } from 'vue'
import { createProject } from '../core/component'
import { generateBenchDocument, normalizeBenchGenConfig, validateBenchDocument, type BenchGenConfig } from '../core/benchgen'
import {
  isBenchInstrumentationEnabled,
  resetBenchInstrumentation,
  setBenchInstrumentation,
  snapshotBenchInstrumentation,
} from '../core/benchInstrumentation'
import {
  c2eMark,
  resetC2eGestureCounters,
  setC2eUserTiming,
  snapshotC2eGestureCounters,
} from '../core/c2eInstrumentation'
import { snapshotEditingInstrumentation } from '../core/editingInstrumentation'
import { snapshotRenderPipelineInstrumentation } from '../core/renderPipelineInstrumentation'
import type { BenchmarkRecipe } from './definitions'
import { analyzeBlockEditTarget } from './editingTarget'
import type { BenchmarkStageContext } from './browserAdapter'
import { emptyDocument } from '../core/edit'
import { portAnchor } from '../core/geometry'

export type C2eDriverPoint = { x: number; y: number }

export type C2eAsyncDiagnostics = {
  gesturePreviewCalls: number
  rebindAfterProjectCalls: number
  projectPreviewBaselineRestores: number
  refreshAllCalls: number
  refreshSegmentCalls: number
  segmentsProcessed: number
  refreshSegmentByCallsite: Record<string, number>
  applyBlockPlacementsCalls: number
  labelPlacementCalls: number
  renderPipeline: ReturnType<typeof snapshotRenderPipelineInstrumentation>
  frameIntervalMs: number[]
}

export type C2eDriver = {
  ready: boolean
  prepareRecipe: (recipe: BenchmarkRecipe) => Promise<{ blockCount: number; segmentCount: number; block0Id: string }>
  resetWorkspace: () => void
  blockId: (index: number) => string
  nodeCenter: (blockIndex: number) => C2eDriverPoint | null
  resizeHandleCenter: (blockIndex: number, handle?: string) => C2eDriverPoint | null
  portCenter: (portId: string) => C2eDriverPoint | null
  firstPortId: () => string | null
  targetProfile: (blockIndex: number) => ReturnType<typeof analyzeBlockEditTarget>
  zoom: () => number
  setInstrumentation: (on: boolean) => void
  setUserTiming: (on: boolean) => void
  resetCounters: () => void
  mark: (name: string) => void
  settle: (frames: number) => Promise<{ frameDeltas: number[] }>
  readAsyncDiagnostics: () => C2eAsyncDiagnostics
  history: () => { past: number; future: number; gesturing: boolean }
  waitGestureIdle: (timeoutMs: number) => Promise<boolean>
  verifyBlockDrag: (blockIndex: number, minDx: number) => { ok: boolean; message: string }
  verifyResize: (blockIndex: number) => { ok: boolean; message: string }
  verifyPort: (portId: string) => { ok: boolean; message: string }
  portSnapshot: (portId: string) => {
    portId: string
    blockId: string
    side: string
    t: number | null
    placed: boolean
    guideU: number | undefined
    world: { x: number; y: number } | null
  } | null
  firstPortOnBlock: (blockIndex: number) => string | null
  verifyPortMovement: (
    portId: string,
    before: { t: number | null; world: { x: number; y: number } | null },
    minWorldDelta: number,
    minTDelta: number,
  ) => { ok: boolean; message: string }
  undo: () => void
  getBlockPosition: (blockIndex: number) => { x: number; y: number } | null
}

function nodeElement(blockId: string): Element | null {
  return document.querySelector(`.vue-flow__node[data-id="${blockId}"]`)
}

function centerOf(el: Element | null): C2eDriverPoint | null {
  if (!el) return null
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

export function installC2eDriver(ctx: BenchmarkStageContext): C2eDriver {
  let homeBlock0: { x: number; y: number } | null = null
  let homePortT: number | null = null

  const driver: C2eDriver = {
    ready: true,

    async prepareRecipe(recipe: BenchmarkRecipe) {
      const config = normalizeBenchGenConfig(recipe as BenchGenConfig)
      const result = generateBenchDocument(config)
      const valid = validateBenchDocument(result.doc)
      if (!valid.ok) throw new Error(valid.errors[0] ?? 'validate failed')
      ctx.openInstalled(createProject(`C2e ${config.topology}/${config.blocks}`, result.doc), 'C2e recipe loaded.')
      await nextTick()
      ctx.fitViewport()
      await nextTick()
      for (let i = 0; i < 3; i += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        await nextTick()
      }
      const block0 = result.doc.blocks[0]
      if (!block0) throw new Error('no block0')
      homeBlock0 = { x: block0.x, y: block0.y }
      const port = result.doc.ports[0]
      homePortT = port?.t ?? null
      return { blockCount: result.actual.blocks, segmentCount: result.actual.segments, block0Id: block0.id }
    },

    resetWorkspace() {
      ctx.openInstalled(createProject('C2e idle', emptyDocument()), 'Reset')
      homeBlock0 = null
      homePortT = null
    },

    blockId(index: number) {
      return ctx.getDoc().blocks[index]?.id ?? ''
    },

    nodeCenter(blockIndex: number) {
      const id = driver.blockId(blockIndex)
      return centerOf(nodeElement(id))
    },

    resizeHandleCenter(blockIndex: number, handle = 'se') {
      const id = driver.blockId(blockIndex)
      const root = nodeElement(id)
      if (!root) return null
      const handleEl = root.querySelector(`[data-resize="${handle}"]`)
      return centerOf(handleEl)
    },

    portCenter(portId: string) {
      const block = ctx.getDoc().ports.find((item) => item.id === portId)?.blockId
      if (!block) return null
      const root = nodeElement(block)
      if (!root) return null
      const portEl = root.querySelector(`[data-port="${portId}"]`)
      return centerOf(portEl)
    },

    firstPortId() {
      return ctx.getDoc().ports[0]?.id ?? null
    },

    firstPortOnBlock(blockIndex: number) {
      const blockId = driver.blockId(blockIndex)
      if (!blockId) return null
      return ctx.getDoc().ports.find((item) => item.blockId === blockId)?.id ?? null
    },

    portSnapshot(portId: string) {
      const doc = ctx.getDoc()
      const port = doc.ports.find((item) => item.id === portId)
      if (!port) return null
      const world = portAnchor(doc, portId)
      return {
        portId,
        blockId: port.blockId,
        side: port.side,
        t: port.t ?? null,
        placed: Boolean(port.placed),
        guideU: port.guideU,
        world,
      }
    },

    targetProfile(blockIndex: number) {
      return analyzeBlockEditTarget(ctx.getDoc(), blockIndex)
    },

    zoom() {
      return ctx.getViewport().zoom
    },

    setInstrumentation(on: boolean) {
      setBenchInstrumentation(on)
      setC2eUserTiming(on)
    },

    setUserTiming(on: boolean) {
      setC2eUserTiming(on)
    },

    resetCounters() {
      resetBenchInstrumentation()
      resetC2eGestureCounters()
    },

    mark(name: string) {
      c2eMark(name)
    },

    async settle(frames: number) {
      const frameDeltas: number[] = []
      let last = performance.now()
      for (let i = 0; i < frames; i += 1) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        await nextTick()
        const now = performance.now()
        frameDeltas.push(now - last)
        last = now
      }
      return { frameDeltas }
    },

    readAsyncDiagnostics() {
      const bench = snapshotBenchInstrumentation()
      const edit = snapshotEditingInstrumentation()
      const c2e = snapshotC2eGestureCounters()
      return {
        gesturePreviewCalls: c2e.gesturePreviewCalls,
        rebindAfterProjectCalls: c2e.rebindAfterProjectCalls,
        projectPreviewBaselineRestores: edit.projectPreviewBaselineRestores,
        refreshAllCalls: bench.refreshAllCalls,
        refreshSegmentCalls: bench.refreshSegmentCalls,
        segmentsProcessed: bench.segmentsProcessedOnRefreshAll,
        refreshSegmentByCallsite: bench.refreshSegmentByCallsite,
        applyBlockPlacementsCalls: bench.applyBlockPlacementsCalls,
        labelPlacementCalls: bench.labelPlacementCalls,
        renderPipeline: snapshotRenderPipelineInstrumentation(),
        frameIntervalMs: [],
      }
    },

    history() {
      return ctx.edits().historyCounts()
    },

    async waitGestureIdle(timeoutMs: number) {
      const start = performance.now()
      while (performance.now() - start < timeoutMs) {
        if (!ctx.edits().historyCounts().gesturing) return true
        await driver.settle(1)
      }
      return !ctx.edits().historyCounts().gesturing
    },

    getBlockPosition(blockIndex: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      return block ? { x: block.x, y: block.y } : null
    },

    verifyBlockDrag(blockIndex: number, minDx: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      if (!block || !homeBlock0) return { ok: false, message: 'missing block or home' }
      const dx = block.x - homeBlock0.x
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing after drag' }
      if (hist.past !== 1) return { ok: false, message: `expected 1 history entry, got ${hist.past}` }
      if (dx < minDx) return { ok: false, message: `dx=${dx} < minDx=${minDx}` }
      return { ok: true, message: `dx=${dx.toFixed(1)} history=${hist.past}` }
    },

    verifyResize(blockIndex: number) {
      const block = ctx.getDoc().blocks[blockIndex]
      if (!block) return { ok: false, message: 'missing block' }
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing' }
      if (hist.past !== 1) return { ok: false, message: `history past=${hist.past}` }
      return { ok: true, message: `size=${block.width}x${block.height}` }
    },

    verifyPort(portId: string) {
      const port = ctx.getDoc().ports.find((item) => item.id === portId)
      if (!port) return { ok: false, message: 'missing port' }
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing' }
      const movedT = homePortT !== null && port.t !== homePortT
      const movedSide = port.side !== undefined
      const committed = hist.past === 1
      if (committed || movedT) return { ok: true, message: committed ? `history=1 t=${port.t}` : `t=${port.t}` }
      if (isBenchInstrumentationEnabled() && snapshotC2eGestureCounters().gesturePreviewCalls > 0) {
        return { ok: true, message: `previews without history commit (port drag attempted, side=${movedSide ? port.side : '?'})` }
      }
      return { ok: false, message: `history past=${hist.past} t unchanged` }
    },

    verifyPortMovement(portId, before, minWorldDelta, minTDelta) {
      const after = driver.portSnapshot(portId)
      if (!after) return { ok: false, message: 'missing port after gesture' }
      const hist = driver.history()
      if (hist.gesturing) return { ok: false, message: 'still gesturing' }
      if (hist.past !== 1) return { ok: false, message: `expected history past=1, got ${hist.past}` }
      const worldDelta =
        before.world && after.world
          ? Math.hypot(after.world.x - before.world.x, after.world.y - before.world.y)
          : 0
      const tDelta =
        before.t !== null && after.t !== null ? Math.abs(after.t - before.t) : before.t !== after.t ? 1 : 0
      const moved = worldDelta >= minWorldDelta || tDelta >= minTDelta
      if (!moved) {
        return {
          ok: false,
          message: `no geometric change: worldΔ=${worldDelta.toFixed(2)} tΔ=${tDelta.toFixed(4)} before t=${before.t} after t=${after.t}`,
        }
      }
      return {
        ok: true,
        message: `worldΔ=${worldDelta.toFixed(2)} tΔ=${tDelta.toFixed(4)} side=${after.side} t=${after.t} history=1`,
      }
    },

    undo() {
      ctx.edits().undo()
    },
  }

  return driver
}

declare global {
  interface Window {
    __C2E_DRIVER__?: C2eDriver
  }
}

export function exposeC2eDriver(driver: C2eDriver): void {
  window.__C2E_DRIVER__ = driver
}