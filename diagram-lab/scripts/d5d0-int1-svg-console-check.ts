/**
 * INT-1 — detect browser SVG path parse errors on load (toolbar icons, etc.).
 */

import type { ChildProcess } from 'node:child_process'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = process.env.INT1_VERIFY_ROOT ?? SCRIPT_ROOT
const MY_TEST2 = process.env.MY_TEST2_JSON ?? join(SCRIPT_ROOT, 'audit-evidence', 'my-test2.json')
const PORT = Number(process.env.INT1_CONSOLE_PORT ?? 41200 + Math.floor(Math.random() * 800))

const SVG_ERROR = /attribute d: Expected path command/i

async function waitForPreview(proc: ChildProcess): Promise<void> {
  const url = `http://127.0.0.1:${PORT}/`
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) {
        const html = await res.text()
        if (html.includes('3d4') || html.includes('3d5')) {
          throw new Error('preview HTML unexpectedly contains malformed path literals')
        }
        return
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes('malformed')) throw e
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
    await new Promise((r) => setTimeout(r, 500))
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage()
    page.on('console', (msg) => {
      const text = msg.text()
      if (SVG_ERROR.test(text) || (text.includes('<path>') && text.includes('attribute d'))) issues.push(text)
    })

    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' })
    await page.locator('input.file[type="file"]').first().setInputFiles({
      name: 'my-test2.json',
      mimeType: 'application/json',
      buffer: Buffer.from(json, 'utf8'),
    })
    await page.waitForTimeout(1000)
    const badDom = await page.evaluate(() =>
      [...document.querySelectorAll('path[d]')]
        .map((el) => el.getAttribute('d'))
        .filter((d): d is string => Boolean(d && /3d[0-9]/.test(d))),
    )
    if (badDom.length > 0) issues.push(`DOM malformed d: ${badDom.join(' | ')}`)
    await browser.close()
  } finally {
    await browser?.close().catch(() => undefined)
    stopPreviewServer(proc)
  }

  if (issues.length > 0) {
    console.error(`SVG/console issues (port ${PORT}, root ${ROOT}):\n` + issues.join('\n'))
    process.exit(1)
  }
  console.log(`d5d0-int1-svg-console-check ok (port ${PORT})`)
}

void main().catch((e) => {
  console.error(e)
  process.exit(1)
})