/**
 * UA1b.4 — browser smoke: stroke select, move preview, undo, multi-select domain.
 */

import type { ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { parseProject, serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')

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
    const json = serializeProject(parseProject(readFileSync(FIXTURE, 'utf8')))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await settle(page, 3)
    await page.locator('[data-tool-id="select"]').click()
    await settle(page, 1)

    const baseline = await page.evaluate(() => {
      const s = window.__C2E_DRIVER__!.getDoc().strokes?.[0]
      if (!s || s.points.length < 1) return null
      return { id: s.id, x0: s.points[0]!.x, y0: s.points[0]!.y, count: window.__C2E_DRIVER__!.getDoc().strokes?.length ?? 0 }
    })
    if (!baseline) issues.push('missing baseline stroke')

    const ink = page.locator('.ink').first()
    const box = await ink.boundingBox()
    if (!box) issues.push('ink bounding box missing')
    else {
      const cx = box.x + box.width / 2
      const cy = box.y + box.height / 2
      await page.mouse.move(cx, cy)
      await page.mouse.down({ button: 'left' })
      await page.mouse.move(cx + 60, cy + 40, { steps: 12 })
      await page.mouse.up({ button: 'left' })
      await settle(page, 2)
      const afterMove = await page.evaluate((id) => {
        const s = window.__C2E_DRIVER__!.getDoc().strokes?.find((item) => item.id === id)
        return s?.points[0]
      }, baseline!.id)
      if (!afterMove || Math.abs(afterMove.x - baseline!.x0) < 5) {
        issues.push('stroke body drag did not move first sample')
      }
      await page.keyboard.press('Control+Z')
      await settle(page, 2)
      const afterUndo = await page.evaluate((id) => {
        const s = window.__C2E_DRIVER__!.getDoc().strokes?.find((item) => item.id === id)
        return s?.points[0]
      }, baseline!.id)
      if (!afterUndo || Math.abs(afterUndo.x - baseline!.x0) > 0.5 || Math.abs(afterUndo.y - baseline!.y0) > 0.5) {
        issues.push('undo did not restore stroke position')
      }
    }

    const selectedInk = await page.locator('.ink.selected').count()
    if (selectedInk < 1) issues.push('expected selected ink after click-drag cycle')

    if (issues.length) {
      console.error('UA1b.4 stroke ops smoke FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1b.4 stroke ops smoke ok')
    }
  } finally {
    await browser?.close()
    if (proc) stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})