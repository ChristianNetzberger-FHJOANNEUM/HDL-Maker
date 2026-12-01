/**
 * OPT-4.1c.1 — per-block BlockNode update attribution (diagnostic).
 */

import { isBenchInstrumentationEnabled } from './benchInstrumentation'

let attributionEnabled = false
const updatesByBlock = new Map<string, number>()
let totalUpdates = 0

export function setBlockNodeAttributionEnabled(on: boolean): void {
  attributionEnabled = on
  if (!on) resetBlockNodeAttribution()
}

export function resetBlockNodeAttribution(): void {
  updatesByBlock.clear()
  totalUpdates = 0
}

export function recordBlockNodeUpdateForBlock(blockId: string | undefined): void {
  if (!attributionEnabled || !isBenchInstrumentationEnabled()) return
  totalUpdates += 1
  if (!blockId) return
  updatesByBlock.set(blockId, (updatesByBlock.get(blockId) ?? 0) + 1)
}

export function snapshotBlockNodeAttribution(): {
  total: number
  distinctBlocks: number
  byBlockId: Record<string, number>
  topBlocks: { blockId: string; count: number }[]
  histogram: { blockId: string; count: number }[]
} {
  const byBlockId: Record<string, number> = {}
  for (const [id, count] of updatesByBlock) byBlockId[id] = count
  const topBlocks = [...updatesByBlock.entries()]
    .map(([blockId, count]) => ({ blockId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20)
  const histogram = [...updatesByBlock.entries()]
    .map(([blockId, count]) => ({ blockId, count }))
    .sort((a, b) => b.count - a.count || a.blockId.localeCompare(b.blockId))
  return {
    total: totalUpdates,
    distinctBlocks: updatesByBlock.size,
    byBlockId,
    topBlocks,
    histogram,
  }
}