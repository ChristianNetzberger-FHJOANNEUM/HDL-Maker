/**
 * Copy OPT-4.1c diagnostic overlay onto a checkpoint worktree (41a baseline).
 * Does not copy 4.1b production modules (geometry, scoped publish, etc.).
 */

import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC_ROOT = join(HERE, '..')
const targetRoot = process.argv[2]
if (!targetRoot) {
  console.error('usage: node opt41c2-apply-diagnostic-overlay.mjs <worktree-diagram-lab-parent>')
  process.exit(1)
}

const TARGET = join(targetRoot, 'diagram-lab')
const FILES = [
  'src/core/previewAttributionTiming.ts',
  'src/core/blockNodeAttribution.ts',
  'src/core/presentationPublicationInstrumentation.ts',
  'src/bench/opt41c1Attribution.ts',
  'src/bench/opt41c2Comparison.ts',
  'src/bench/c2eBenchDriver.ts',
  'src/view/BlockNode.vue',
  'scripts/d5d0opt41c2-runner.ts',
]

for (const rel of FILES) {
  cpSync(join(SRC_ROOT, rel), join(TARGET, rel))
  console.log(`copied ${rel}`)
}

const stagePath = join(TARGET, 'src/view/DiagramStage.vue')
let stage = readFileSync(stagePath, 'utf8')
if (!stage.includes('previewAttributionTiming')) {
  if (stage.includes('getBlockPlacementPreviewMovedIds')) {
    stage = stage.replace(
      "import { getBlockPlacementPreviewMovedIds, setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'",
      `import { getBlockPlacementPreviewMovedIds, setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'\nimport {\n  beginPreviewAttributionSample,\n  recordPreviewAttributionPhase,\n} from '../core/previewAttributionTiming'`,
    )
  } else {
    stage = stage.replace(
      "import { setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'",
      `import { setBlockPlacementPreviewMovedIds } from '../core/gestureGeometryContext'\nimport {\n  beginPreviewAttributionSample,\n  recordPreviewAttributionPhase,\n} from '../core/previewAttributionTiming'`,
    )
  }
  stage = stage.replace(
    `  preview(apply: (draft: DiagramDocument) => void): void {
    const manager = ensureProjectTransactions()
    const sheetId = activeSheetId()
    if (!manager || gestureLatch.isClosing) return
    recordGesturePreviewCall()
    manager.preview((proj) => {
      const sheet = documentById(proj, sheetId)
      if (sheet) apply(sheet)
    })
    // Preview restores a fresh project graph from baseline — rebind doc to the live sheet.
    rebindAfterProject()
  },`,
    `  preview(apply: (draft: DiagramDocument) => void): void {
    const manager = ensureProjectTransactions()
    const sheetId = activeSheetId()
    if (!manager || gestureLatch.isClosing) return
    recordGesturePreviewCall()
    const tPreview0 = performance.now()
    beginPreviewAttributionSample()
    manager.preview((proj) => {
      const sheet = documentById(proj, sheetId)
      if (sheet) apply(sheet)
    })
    rebindAfterProject()
    recordPreviewAttributionPhase('preview.syncTotal', performance.now() - tPreview0)
  },`,
  )
  writeFileSync(stagePath, stage)
  console.log('patched DiagramStage.vue preview timing (41a rebind path)')
} else if (!stage.includes('beginPreviewAttributionSample')) {
  stage = stage.replace(
    /preview\(apply: \(draft: DiagramDocument\) => void\): void \{[^]*?rebindAfterProject\(\)\s*\n\s*\},/,
    `preview(apply: (draft: DiagramDocument) => void): void {
    const manager = ensureProjectTransactions()
    const sheetId = activeSheetId()
    if (!manager || gestureLatch.isClosing) return
    recordGesturePreviewCall()
    const tPreview0 = performance.now()
    beginPreviewAttributionSample()
    manager.preview((proj) => {
      const sheet = documentById(proj, sheetId)
      if (sheet) apply(sheet)
    })
    rebindAfterProject()
    recordPreviewAttributionPhase('preview.syncTotal', performance.now() - tPreview0)
  },`,
  )
  writeFileSync(stagePath, stage)
  console.log('patched DiagramStage.vue preview body (41a)')
}

const wirePath = join(TARGET, 'src/core/wireArrowheads.ts')
if (existsSync(wirePath)) {
  let wire = readFileSync(wirePath, 'utf8')
  if (!wire.includes('previewAttributionTiming')) {
    wire = wire.replace(
      "import type { DiagramDocument, DiagramPresentation, Endpoint, Segment } from './document'",
      `import type { DiagramDocument, DiagramPresentation, Endpoint, Segment } from './document'\nimport { timePreviewAttributionPhase } from './previewAttributionTiming'`,
    )
  }
  if (!wire.includes('buildNetArrowAnalysesCore')) {
    wire = wire.replace(
      'export function buildNetArrowAnalyses(doc: DiagramDocument): Map<string, NetArrowAnalysis> {',
      `export function buildNetArrowAnalyses(doc: DiagramDocument): Map<string, NetArrowAnalysis> {
  return timePreviewAttributionPhase('presentation.netArrow', () => buildNetArrowAnalysesCore(doc))
}

function buildNetArrowAnalysesCore(doc: DiagramDocument): Map<string, NetArrowAnalysis> {`,
    )
  }
  if (!wire.includes('resetNetArrowAnalysisInstrumentation')) {
    wire += `

export function resetNetArrowAnalysisInstrumentation(): void {}

export function snapshotNetArrowAnalysisInstrumentation(): { buildCalls: number } {
  return { buildCalls: 0 }
}
`
  }
  writeFileSync(wirePath, wire)
  console.log('patched wireArrowheads.ts (41a net-arrow timing only)')
}