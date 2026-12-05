/**
 * UA1b.2-Fix1 — freehand live preview, commit, persistence after tool change.
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { emptyDocument } from '../src/core/edit'
import { createProject } from '../src/core/component'
import { serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 80; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

async function settle(page: import('playwright').Page, frames = 2): Promise<void> {
  await page.evaluate(async (n) => {
    await window.__C2E_DRIVER__!.settle(n)
  }, frames)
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
    const json = serializeProject(createProject('Freehand regression', emptyDocument()))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await settle(page, 3)
    await page.locator('[data-tool-id="freehand"]').click()
    await settle(page, 1)
    const stage = page.locator('.stage')
    const box = await stage.boundingBox()
    if (!box) throw new Error('stage box missing')
    const sx = box.x + box.width * 0.35
    const sy = box.y + box.height * 0.4
    await page.mouse.move(sx, sy)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) {
      await page.mouse.move(sx + i * 18, sy + Math.sin(i) * 12)
      await settle(page, 1)
    }
    const live = await page.evaluate(() => {
      const el = document.querySelector('svg.world path.ink.live') as SVGPathElement | null
      return el ? { ok: (el.getAttribute('d')?.length ?? 0) > 20 } : { ok: false }
    })
    if (!live.ok) issues.push('missing live freehand preview during drag')
    await page.mouse.up()
    await settle(page, 2)
    const strokeCount = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes?.length ?? 0)
    if (strokeCount !== 1) issues.push(`expected 1 stroke after release, got ${strokeCount}`)
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 2)
    const afterTool = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc().strokes?.length ?? 0)
    if (afterTool !== 1) issues.push(`stroke lost after tool switch (${afterTool})`)
  const liveGone = await page.locator('svg.world path.ink.live').count()
    if (liveGone > 0) issues.push('live preview still visible after commit')

    if (issues.length > 0) {
      console.error('Freehand regression: FAIL')
      for (const item of issues) console.error(`  - ${item}`)
      process.exitCode = 1
      return
    }
    console.log('Freehand regression: PASS')
  } finally {
    await browser?.close().catch(() => {})
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})