/**
 * UA1e.1c — hierarchyOpenSelectionSnapshot lifecycle (bench).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import { sampleProject, serializeProject } from '../src/core/project'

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

    const beforeOpen = await page.evaluate(() => window.__C2E_DRIVER__!.hierarchySnapshotProbe())
    if (beforeOpen.hasPending) issues.push('snapshot should be clear on load')

    await page.evaluate(async (box) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(
        { x1: 0, y1: 0, x2: 720, y2: 520 },
        {},
      )
    })
    await page.evaluate((blockId) => {
      const d = window.__C2E_DRIVER__!
      d.navigateOpenInstance(blockId)
      const pending = d.hierarchySnapshotProbe()
      if (pending.hasPending) throw new Error('snapshot not consumed after hierarchy open')
      d.navigateGoRoot()
    }, foundation.hierarchyBlockId)

    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), serializeProject(sampleProject()))
    await page.waitForTimeout(30)
    const afterSwitch = await page.evaluate(() => window.__C2E_DRIVER__!.hierarchySnapshotProbe())
    if (afterSwitch.hasPending) issues.push('snapshot must clear on project switch')

    const past = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (past < 0) issues.push('history probe failed')
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('d5d0-ua1e1c-snapshot-lifecycle-bench: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1c-snapshot-lifecycle-bench: PASS')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})