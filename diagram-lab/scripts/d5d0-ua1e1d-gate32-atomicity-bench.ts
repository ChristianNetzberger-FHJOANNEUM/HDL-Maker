/**
 * UA1e.1d Gate 32f/g — atomic rollback + no-op probes (Node + preview driver).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { parseProject, serializeProject } from '../src/core/project'
import { TransactionManager } from '../src/core/transaction'
import {
  captureSelectionForCopy,
  planDelete,
  planDuplicate,
  planLockUnlock,
  planPaste,
} from '../src/core/universalObjectOperations'
import { normalizeRefs } from '../src/core/universalSelection'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import { structuralConnectivityDigest } from './lib/ua1e1dConnectivityDigest'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

function runNodeProbes(issues: string[]): void {
  const json = buildUa1e1cFoundation().json
  const project = parseProject(json)
  const root = documentById(project, project.rootDocumentId)!
  const mgr = TransactionManager.holding(project)
  const before = serializeProject(mgr.project)
  const connBefore = structuralConnectivityDigest(root)

  const refs = normalizeRefs([
    { kind: 'block', id: root.blocks[0]!.id },
    { kind: 'graphicPath', id: root.graphicPaths[0]!.id },
  ])
  const fragment = captureSelectionForCopy(root, refs)
  const plan = planPaste(root, fragment, 40, 40)
  if (plan.kind !== 'mutate') {
    issues.push('32f: planPaste missing')
    return
  }
  const tx = mgr.transact('rollback probe', (proj) => {
    const sheet = documentById(proj, proj.rootDocumentId)!
    plan.apply(sheet)
    return { ok: false as const, message: 'UA1e.1d probe abort' }
  })
  if (tx.ok) issues.push('32f: transact abort should fail')
  const rootAfter = documentById(mgr.project, mgr.project.rootDocumentId)!
  if (serializeProject(mgr.project) !== before) issues.push('32f: live project changed after abort')
  if (structuralConnectivityDigest(rootAfter) !== connBefore) issues.push('32f: connectivity changed after abort')

  const nested = mgr.transact('outer', () => {
    const inner = mgr.transact('inner', (p) => p)
    if (inner.ok) issues.push('32f: nested transact must fail')
    return mgr.project
  })
  if (!nested.ok) issues.push('32f: outer transact unexpected fail')

  const emptyDel = planDelete(root, [])
  if (emptyDel.kind !== 'noop') issues.push('32g: empty delete must noop')
  const emptyDup = planDuplicate(root, [])
  if (emptyDup.kind !== 'noop') issues.push('32g: empty duplicate must noop')
  const lockDraft = parseProject(serializeProject(mgr.project))
  const lockRoot = documentById(lockDraft, lockDraft.rootDocumentId)!
  const lockFirst = planLockUnlock(lockRoot, refs, true)
  if (lockFirst.kind !== 'mutate') {
    issues.push('32g: lock plan missing')
  } else {
    lockFirst.apply(lockRoot)
    const lockAgain = planLockUnlock(lockRoot, refs, true)
    if (lockAgain.kind !== 'noop') issues.push('32g: lock-again must noop when already locked')
    const unlockFirst = planLockUnlock(lockRoot, refs, false)
    if (unlockFirst.kind !== 'mutate') issues.push('32g: unlock plan missing')
    else {
      unlockFirst.apply(lockRoot)
      const unlockAgain = planLockUnlock(lockRoot, refs, false)
      if (unlockAgain.kind !== 'noop') issues.push('32g: unlock-again must noop')
    }
  }
  const badPaste = planPaste(root, { blocks: [], ports: [], nets: [], junctions: [], segments: [], labels: [] }, 0, 0)
  if (badPaste.kind !== 'noop') issues.push('32g: empty paste must noop')
}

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
    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), buildUa1e1cFoundation().json)
    await page.waitForTimeout(40)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 0, y1: 0, x2: 720, y2: 520 }, {})
    })

    const rollback = await page.evaluate(() => window.__C2E_DRIVER__!.atomicMixedOpRollbackProbe())
    if (!rollback.ok) issues.push(`32f driver rollback: ${JSON.stringify(rollback)}`)

    await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!
      d.setSelectedBlockIds([])
      void d.selectGraphicPathIds([])
      void d.selectStrokeIds([])
    })
    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchDeleteSelection())
    const pastDelEmpty = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastDelEmpty !== past0) issues.push('32g: delete with empty selection added history')

    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 0, y1: 0, x2: 720, y2: 520 }, {})
    })
    const pastMixed = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchLockAll())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchLockAll())
    const pastLockDup = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastLockDup !== pastMixed + 1) issues.push('32g: lock-all no-op stack wrong')

    await page.evaluate(() => window.__C2E_DRIVER__!.benchUnlockAll())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchUnlockAll())
    const pastUnlockDup = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastUnlockDup !== pastMixed + 2) issues.push('32g: unlock-all no-op stack wrong')
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
}

async function main(): Promise<void> {
  const issues: string[] = []
  runNodeProbes(issues)
  await runDriverProbes(issues)
  if (issues.length) {
    console.error('d5d0-ua1e1d-gate32-atomicity-bench: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1d-gate32-atomicity-bench: PASS')
}

main()