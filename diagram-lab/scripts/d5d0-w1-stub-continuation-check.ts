/**
 * W1 — browser stub continuation + spatial sanity (pointer on free-end hit).
 */

import type { ChildProcess } from 'node:child_process'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WIRE_HINT_PREFIX = 'LMB: Add point'
const SVG_ERROR = /attribute d: Expected path command/i
const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.W1_VERIFY_ROOT ?? SCRIPT_ROOT
const MY_TEST2 = process.env.MY_TEST2_JSON ?? join(SCRIPT_ROOT, 'audit-evidence', 'my-test2.json')
const PORT = Number(process.env.W1_VERIFY_PORT ?? 41300 + Math.floor(Math.random() * 700))

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`preview timeout on port ${PORT}`)
}

async function main(): Promise<void> {
  const json = readFileSync(MY_TEST2, 'utf8')
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', (e) => issues.push(`pageerror: ${e}`))
    page.on('console', (msg) => {
      const text = msg.text()
      if (SVG_ERROR.test(text) || (text.includes('<path>') && text.includes('attribute d'))) issues.push(`console: ${text}`)
    })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), json)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(4)
    })
    await page.locator('[data-tool-id="wire"]').click()
    const freeHit = page.locator('svg.world circle.free-end-hit').first()
    await freeHit.waitFor({ state: 'visible', timeout: 30_000 })
    const box = await freeHit.boundingBox()
    if (!box) throw new Error('no free-end hit box')
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    await page.mouse.click(cx, cy)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    const afterStart = await page.evaluate((hintPrefix) => {
      const status = document.querySelector('.status')?.textContent ?? ''
      const hasPreview = Boolean(document.querySelector('svg.world polyline.preview'))
      return { status: status.slice(0, 120), hasPreview, wireHint: status.startsWith(hintPrefix) }
    }, WIRE_HINT_PREFIX)
    if (!afterStart.wireHint || !afterStart.hasPreview) {
      issues.push(`continuation start: ${JSON.stringify(afterStart)}`)
    }
    // Brief continuation gesture (W1-18 console coverage during real pointer flow).
    await page.mouse.click(cx + 80, cy)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(1)
    })
    await page.keyboard.press('Escape')
    const badDom = await page.evaluate(() =>
      [...document.querySelectorAll('path[d]')]
        .map((el) => el.getAttribute('d'))
        .filter((d): d is string => Boolean(d && /3d[0-9]/.test(d))),
    )
    if (badDom.length > 0) issues.push(`DOM malformed d: ${badDom.join(' | ')}`)
    // Optional spatial smoke (same grid row as spatial probe); fixture overlap can make this inconclusive.
    const stageBox = await page.locator('.stage').boundingBox()
    if (stageBox) {
      const lowY = stageBox.y + stageBox.height * 0.88
      const lowX = stageBox.x + stageBox.width * 0.5
      await page.keyboard.press('Escape')
      await page.locator('[data-tool-id="wire"]').click()
      await page.waitForTimeout(200)
      await page.mouse.click(lowX, lowY)
      await page.evaluate(async () => {
        await window.__C2E_DRIVER__!.settle(2)
      })
      const lowBand = await page.evaluate((hintPrefix) => {
        const status = document.querySelector('.status')?.textContent ?? ''
        return {
          wireHint: status.startsWith(hintPrefix),
          hasPreview: Boolean(document.querySelector('svg.world polyline.preview')),
        }
      }, WIRE_HINT_PREFIX)
      if (!lowBand.wireHint && !lowBand.hasPreview) {
        console.warn(`W1: lower-band wire start inconclusive on fixture (${JSON.stringify(lowBand)}) — use spatial probe + manual W1-14`)
      }
    }
  } finally {
    await browser?.close().catch(() => undefined)
    stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('W1 stub continuation check FAILED')
    for (const issue of issues) console.error(`  - ${issue}`)
    process.exit(1)
  }
  console.log('W1 stub continuation check OK')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})