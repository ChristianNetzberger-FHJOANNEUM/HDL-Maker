/**
 * UA1e.1d Gate 32 — clipboard fidelity, invalid paste, locked sources, appearance/geometry preservation.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { captureSelectionForCopy, planPaste } from '../src/core/universalObjectOperations'
import { DUPLICATE_OFFSET, pasteFragment, setGraphicPathStyle } from '../src/core/edit'
import { parseProject } from '../src/core/project'
import { normalizeRefs } from '../src/core/universalSelection'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'
import { structuralConnectivityDigest } from './lib/ua1e1dConnectivityDigest'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 80; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1200) })).ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

function runNodeFragmentProbes(issues: string[]): void {
  const json = buildUa1e1cFoundation().json
  const project = parseProject(json)
  const sheet = documentById(project, project.rootDocumentId)!
  const path0 = sheet.graphicPaths[0]!
  const stroke0 = sheet.strokes[0]!
  setGraphicPathStyle(sheet, path0.id, {
    strokeOpacity: 0.62,
    markerStart: { shape: 'circleFilled', size: 8, sizeMode: 'absolute' },
    markerEnd: { shape: 'arrowFilled', size: 10, sizeMode: 'strokeRelative' },
  })
  stroke0.opacity = 0.41
  const refs = normalizeRefs([
    { kind: 'block', id: sheet.blocks[0]!.id },
    { kind: 'graphicPath', id: path0.id },
    { kind: 'stroke', id: stroke0.id },
  ])
  const frag = captureSelectionForCopy(sheet, refs)
  if (!frag) {
    issues.push('fidelity: mixed capture failed')
    return
  }
  const pathSnap = {
    x: path0.x,
    y: path0.y,
    style: JSON.stringify(path0.style),
  }
  const strokeOpacitySnap = stroke0.opacity
  const pressureSnap = stroke0.points.map((p) => p.pressure ?? null)
  if (planPaste(sheet, null, 0, 0).kind !== 'noop') issues.push('fidelity: null paste must noop')
  if (
    planPaste(sheet, { blocks: [], ports: [], nets: [], junctions: [], segments: [], labels: [] }, 0, 0).kind !==
    'noop'
  ) {
    issues.push('fidelity: empty fragment paste must noop')
  }
  const draft = parseProject(json)
  const draftSheet = documentById(draft, draft.rootDocumentId)!
  const created = pasteFragment(draftSheet, frag, DUPLICATE_OFFSET, DUPLICATE_OFFSET)
  if (created.length < 3) issues.push('fidelity: paste created too few ids')
  const pathId = created.find((id) => draftSheet.graphicPaths.some((p) => p.id === id))
  const strokeId = created.find((id) => draftSheet.strokes.some((s) => s.id === id))
  const pastedPath = pathId ? draftSheet.graphicPaths.find((p) => p.id === pathId) : null
  const pastedStroke = strokeId ? draftSheet.strokes.find((s) => s.id === strokeId) : null
  if (pastedPath) {
    if (JSON.stringify(pastedPath.style) !== pathSnap.style) issues.push('fidelity: path style not preserved')
    if (pastedPath.style.strokeOpacity !== 0.62) issues.push('fidelity: path strokeOpacity not preserved')
    if (pastedPath.x !== pathSnap.x + DUPLICATE_OFFSET || pastedPath.y !== pathSnap.y + DUPLICATE_OFFSET) {
      issues.push('fidelity: path position offset mismatch on heterogeneous paste')
    }
    const ms = pastedPath.style.markerStart
    const me = pastedPath.style.markerEnd
    if (ms?.shape !== 'circleFilled' || me?.shape !== 'arrowFilled') {
      issues.push('fidelity: path marker attributes not preserved')
    }
  }
  if (pastedStroke) {
    const pp = pastedStroke.points.map((p) => p.pressure ?? null)
    if (JSON.stringify(pp) !== JSON.stringify(pressureSnap)) issues.push('fidelity: stroke pressure not preserved')
    if (pastedStroke.opacity !== strokeOpacitySnap) issues.push('fidelity: stroke opacity not preserved')
  }
  const blockId = created.find((id) => draftSheet.blocks.some((b) => b.id === id))
  const block = blockId ? draftSheet.blocks.find((b) => b.id === blockId) : null
  const srcBlock = sheet.blocks[0]!
  if (block && (block.x !== srcBlock.x + DUPLICATE_OFFSET || block.y !== srcBlock.y + DUPLICATE_OFFSET)) {
    issues.push('fidelity: heterogeneous paste offset mismatch on block')
  }
}

async function runDriverProbes(issues: string[]): Promise<void> {
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })

    const foundation = buildUa1e1cFoundation()
    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 0, y1: 0, x2: 720, y2: 520 }, {})
    })

    await page.evaluate(() => window.__C2E_DRIVER__!.benchLockAll())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchCopySelection())
    const lockedSources = await page.evaluate(() => {
      const doc = window.__C2E_DRIVER__!.getDoc()
      return {
        blocks: doc.blocks.filter((b) => b.locked === true).length,
        paths: doc.graphicPaths.filter((p) => p.locked === true).length,
        strokes: doc.strokes.filter((s) => s.locked === true).length,
      }
    })
    if (lockedSources.blocks < 1 || lockedSources.paths < 1 || lockedSources.strokes < 1) {
      issues.push(`fidelity: locked sources incomplete ${JSON.stringify(lockedSources)}`)
    }

    const beforeDup = await page.evaluate(() => ({
      pasteCount: window.__C2E_DRIVER__!.clipPasteCount(),
      digest: window.__C2E_DRIVER__!.inMemoryClipboardDigest(),
    }))
    await page.evaluate(() => window.__C2E_DRIVER__!.benchDuplicateSelection())
    const afterDup = await page.evaluate(() => {
      const doc = window.__C2E_DRIVER__!.getDoc()
      const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
      const unlockedCopies = refs.every((r) => {
        if (r.kind === 'block') return doc.blocks.find((b) => b.id === r.id)?.locked !== true
        if (r.kind === 'graphicPath') return doc.graphicPaths.find((p) => p.id === r.id)?.locked !== true
        return doc.strokes.find((s) => s.id === r.id)?.locked !== true
      })
      return {
        pasteCount: window.__C2E_DRIVER__!.clipPasteCount(),
        digest: window.__C2E_DRIVER__!.inMemoryClipboardDigest(),
        unlockedCopies,
        sourcesStillLocked:
          doc.blocks.some((b) => b.locked === true) &&
          doc.graphicPaths.some((p) => p.locked === true) &&
          doc.strokes.some((s) => s.locked === true),
      }
    })
    if (!afterDup.unlockedCopies) issues.push('fidelity: duplicate copies must be unlocked')
    if (!afterDup.sourcesStillLocked) issues.push('fidelity: locked sources must remain locked after duplicate')
    if (afterDup.pasteCount !== beforeDup.pasteCount) issues.push('fidelity: duplicate must not change clipPasteCount')
    if (afterDup.digest !== beforeDup.digest) issues.push('fidelity: duplicate must not change clip digest')

    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 0, y1: 0, x2: 720, y2: 520 }, {})
    })
    await page.evaluate(() => window.__C2E_DRIVER__!.benchLockAll())
    const pastLocked = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchDeleteSelection())
    const pastAfterAllLockedDelete = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastAfterAllLockedDelete !== pastLocked) issues.push('fidelity: all-locked delete must not add history')

    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    const pastEmpty = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchPasteSelection())
    const pastAfterInvalidPaste = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastAfterInvalidPaste !== pastEmpty) issues.push('fidelity: empty clipboard paste must not add history')

    const wired = buildUa1e1dConnectivityFoundation()
    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), wired.json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 24, y1: 24, x2: 860, y2: 640 }, {})
    })
    const digest0 = await page.evaluate(() => window.__C2E_DRIVER__!.structuralConnectivityDigest())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchDuplicateSelection())
    const digestDup = await page.evaluate(() => window.__C2E_DRIVER__!.structuralConnectivityDigest())
    if (digestDup === digest0) issues.push('fidelity: wired duplicate must change topology')
    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    const digestUndo = await page.evaluate(() => window.__C2E_DRIVER__!.structuralConnectivityDigest())
    if (digestUndo !== digest0) issues.push('fidelity: wired undo must restore connectivity digest')
    await page.evaluate(() => window.__C2E_DRIVER__!.benchRedo())
    const digestRedo = await page.evaluate(() => window.__C2E_DRIVER__!.structuralConnectivityDigest())
    if (digestRedo !== digestDup) issues.push('fidelity: wired redo must restore post-duplicate topology')
    const groupNames = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().groups.map((g) => g.name).sort())
    if (!groupNames.includes('Wired')) issues.push('fidelity: wired group missing after redo')
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
}

async function main(): Promise<void> {
  const issues: string[] = []
  runNodeFragmentProbes(issues)
  await runDriverProbes(issues)
  if (issues.length) {
    console.error('d5d0-ua1e1d-gate32-fidelity-bench: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1d-gate32-fidelity-bench: PASS')
}

main()