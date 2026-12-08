/**
 * UA1e.1d Gate 32 — mixed object ops bench (preview / driver).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'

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
    await page.waitForTimeout(40)

    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 0, y1: 0, x2: 720, y2: 520 }, {})
    })

    const kinds = await page.evaluate(() => {
      const refs = window.__C2E_DRIVER__!.getCanonicalSelectionRefs()
      const kinds = new Set(refs.map((r) => r.kind))
      return { count: refs.length, mixed: kinds.size > 1 }
    })
    if (!kinds.mixed || kinds.count < 3) issues.push(`expected mixed selection, got count=${kinds.count} mixed=${kinds.mixed}`)

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchCopySelection())
    const digest = await page.evaluate(() => window.__C2E_DRIVER__!.inMemoryClipboardDigest())
    const pastAfterCopy = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.clipPasteCount())
    if (pastAfterCopy !== past0) issues.push('copy must not add history')
    if (!digest) issues.push('copy must populate in-memory clip')

    const beforeDup = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!
      return {
        digest: d.inMemoryClipboardDigest(),
        pasteCount: d.clipPasteCount(),
        past: d.historyPast(),
        sig: d
          .getCanonicalSelectionRefs()
          .map((r) => `${r.kind}:${r.id}`)
          .sort()
          .join(','),
      }
    })
    await page.evaluate(() => window.__C2E_DRIVER__!.benchDuplicateSelection())
    const afterDup = await page.evaluate(() => {
      const d = window.__C2E_DRIVER__!
      return {
        digest: d.inMemoryClipboardDigest(),
        pasteCount: d.clipPasteCount(),
        past: d.historyPast(),
        sig: d
          .getCanonicalSelectionRefs()
          .map((r) => `${r.kind}:${r.id}`)
          .sort()
          .join(','),
      }
    })
    if (afterDup.digest !== beforeDup.digest) issues.push('duplicate must not change clip digest')
    if (afterDup.pasteCount !== beforeDup.pasteCount) issues.push('duplicate must not change clipPasteCount')
    if (afterDup.past !== beforeDup.past + 1) issues.push('duplicate must add exactly one history step')
    if (afterDup.sig === beforeDup.sig) issues.push('duplicate must change selection to new instances')

    await page.evaluate(() => window.__C2E_DRIVER__!.benchCopySelection())
    const pastLock0 = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchLockAll())
    const pastLock1 = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchLockAll())
    const pastLock2 = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastLock1 !== pastLock0 + 1) issues.push('lock-all must add one history step')
    if (pastLock2 !== pastLock1) issues.push('lock-all no-op when already locked')
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('d5d0-ua1e1d-gate32-bench: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1d-gate32-bench: PASS')
}

main()