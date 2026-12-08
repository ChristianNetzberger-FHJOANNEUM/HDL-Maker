/**
 * UA1e.1c view-memory scenarios VM2, VM4–VM9, VM11–VM12 (bench / c2e driver).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import { sampleProject, serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const MARQUEE = { x1: 0, y1: 0, x2: 720, y2: 520 }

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

async function settle(page: import('playwright').Page, ms = 20): Promise<void> {
  await page.waitForTimeout(ms)
}

async function clearSelection(page: import('playwright').Page): Promise<void> {
  await page.evaluate(async () => {
    const d = window.__C2E_DRIVER__!
    await d.selectBlocksByIndices([])
    await d.selectGraphicPathIds([])
    await d.selectStrokeIds([])
  })
}

async function main(): Promise<void> {
  const issues: string[] = []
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
    await settle(page, 40)

    const pastStart = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

    await page.evaluate(async (box) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(box, {})
    }, MARQUEE)

    // VM2
    await page.evaluate(async (blockId) => {
      const d = window.__C2E_DRIVER__!
      const parentSig = d
        .getCanonicalSelectionRefs()
        .map((r) => `${r.kind}:${r.id}`)
        .sort()
        .join(',')
      d.navigateOpenInstance(blockId)
      await d.selectBlocksByIndices([0])
      const childSig = d
        .getCanonicalSelectionRefs()
        .map((r) => `${r.kind}:${r.id}`)
        .sort()
        .join(',')
      d.navigateGoRoot()
      const parentBack = d
        .getCanonicalSelectionRefs()
        .map((r) => `${r.kind}:${r.id}`)
        .sort()
        .join(',')
      if (parentBack !== parentSig) throw new Error(`VM2 parent restore ${parentSig} vs ${parentBack}`)
      d.navigateOpenInstance(blockId)
      const childBack = d
        .getCanonicalSelectionRefs()
        .map((r) => `${r.kind}:${r.id}`)
        .sort()
        .join(',')
      if (childBack !== childSig) throw new Error(`VM2 child restore ${childSig} vs ${childBack}`)
      d.navigateGoRoot()
    }, foundation.hierarchyBlockId)

    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    await settle(page, 40)

    // VM4 — block-only
    await page.evaluate(async () => {
      const d = window.__C2E_DRIVER__!
      await d.selectBlocksByIndices([1])
      await d.selectGraphicPathIds([])
      await d.selectStrokeIds([])
    })
    let probe = await page.evaluate(() => window.__C2E_DRIVER__!.viewMemoryRoundTripProbe())
    if (!probe.ok) issues.push(`VM4 block-only: ${probe.reason}`)

    await page.evaluate(async (blockId) => {
      const d = window.__C2E_DRIVER__!
      for (const kind of ['graphicPath', 'stroke'] as const) {
        const doc = d.getDoc()
        const id = kind === 'graphicPath' ? doc.graphicPaths[0]?.id : doc.strokes[0]?.id
        if (!id) continue
        if (kind === 'graphicPath') await d.selectGraphicPathIds([id])
        else await d.selectStrokeIds([id])
        const before = d
          .getCanonicalSelectionRefs()
          .map((r) => `${r.kind}:${r.id}`)
          .sort()
          .join(',')
        if (!before.includes(`${kind}:`)) throw new Error(`VM5/VM6 ${kind} not selected`)
        d.navigateOpenInstance(blockId)
        d.navigateGoRoot()
        const after = d
          .getCanonicalSelectionRefs()
          .map((r) => `${r.kind}:${r.id}`)
          .sort()
          .join(',')
        if (after !== before) throw new Error(`VM5/VM6 ${kind} restore ${before} vs ${after}`)
      }
    }, foundation.hierarchyBlockId)

    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    await settle(page, 40)

    // VM7 — empty
    await clearSelection(page)
    await page.evaluate((blockId) => {
      const d = window.__C2E_DRIVER__!
      if (d.getCanonicalSelectionRefs().length !== 0) throw new Error('VM7 clear')
      d.navigateOpenInstance(blockId)
      if (d.getCanonicalSelectionRefs().length !== 0) throw new Error('VM7 child empty')
      d.navigateGoRoot()
      if (d.getCanonicalSelectionRefs().length !== 0) throw new Error('VM7 parent empty')
    }, foundation.hierarchyBlockId)

    await page.evaluate(() => {
      const path = window.__C2E_DRIVER__!.getDoc().graphicPaths[0]
      if (path) path.locked = true
    })
    await page.evaluate(async (box) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(box, { alt: true })
    }, MARQUEE)
  // VM8
    if (
      !(await page.evaluate(() =>
        window.__C2E_DRIVER__!.getCanonicalSelectionRefs().some((r) => r.kind === 'graphicPath'),
      ))
    ) {
      issues.push('VM8 locked path not in Alt selection')
    }
    probe = await page.evaluate(() => window.__C2E_DRIVER__!.viewMemoryRoundTripProbe())
    if (!probe.ok) issues.push(`VM8 memory: ${probe.reason}`)
    await page.evaluate(() => {
      const path = window.__C2E_DRIVER__!.getDoc().graphicPaths[0]
      if (path) path.locked = false
    })

    await page.evaluate(async (box) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(box, {})
    }, MARQUEE)
    await page.evaluate(() => window.__C2E_DRIVER__!.setViewport({ x: 42, y: 77, zoom: 1.25 }))
    const vpBefore = await page.evaluate(() => window.__C2E_DRIVER__!.getViewport())
    const hierVp = await page.evaluate(
      (blockId) => window.__C2E_DRIVER__!.viewMemoryHierarchyRoundTripProbe(blockId),
      foundation.hierarchyBlockId,
    )
    if (!hierVp.ok) issues.push(`VM9 selection: ${hierVp.reason}`)
    const vpAfter = await page.evaluate(() => window.__C2E_DRIVER__!.getViewport())
    if (Math.abs(vpAfter.x - vpBefore.x) > 0.5 || Math.abs(vpAfter.y - vpBefore.y) > 0.5) {
      issues.push(`VM9 viewport (${JSON.stringify(vpBefore)} vs ${JSON.stringify(vpAfter)})`)
    }

    await page.evaluate(async (box) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(box, {})
    }, MARQUEE)
    const vm11 = await page.evaluate((blockId) => {
      const d = window.__C2E_DRIVER__!
      d.navigateOpenInstance(blockId)
      d.navigateGoRoot()
      return !d.getCanonicalSelectionRefs().some(
        (r) => r.kind === 'block' && !d.getDoc().blocks.some((b) => b.id === r.id),
      )
    }, foundation.hierarchyBlockId)
    if (!vm11) issues.push('VM11 phantom block ref after restore')

    await page.evaluate(async (box) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(box, {})
    }, MARQUEE)
    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(sampleProject()))
    await settle(page, 30)
    if ((await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs().length)) !== 0) {
      issues.push('VM12 selection leak after project switch')
    }

    const pastEnd = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastEnd !== pastStart) issues.push(`navigation mutated history (${pastStart} -> ${pastEnd})`)
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('d5d0-ua1e1c-view-memory-vm-bench: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1c-view-memory-vm-bench: PASS')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})