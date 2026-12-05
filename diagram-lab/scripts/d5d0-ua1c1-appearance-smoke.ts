/**
 * UA1c.1 — browser smoke: stage SVG attrs match persisted appearance (not CSS theme only).
 */

import type { ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { parseProject, serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const FIXTURE = join(ROOT, 'fixtures', 'ua1c1', 'paint-parity.diagram.json')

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
    await settle(page, 4)

    const stagePaint = await page.evaluate(() => {
      const openLine = document.querySelector(
        'polyline.graphic-path[data-graphic-path-id], polyline.graphic-path',
      ) as SVGPolylineElement | null
      const lines = [...document.querySelectorAll('polyline.graphic-path, polygon.graphic-path')]
      const open =
        lines.find((el) => {
          const parent = el.parentElement
          return parent?.querySelector(`polyline.graphic-path-hit`)
        }) ?? lines[0]
      const inkPurple = [...document.querySelectorAll('path.ink')].find((el) => {
        const fill = el.getAttribute('fill')
        return fill === '#8e44ad'
      }) as SVGPathElement | null
      const picked = (open ?? openLine) as SVGGraphicsElement | null
      return {
        pathStroke: picked?.getAttribute('stroke'),
        pathWidth: picked?.getAttribute('stroke-width'),
        pathOpacity: picked?.getAttribute('stroke-opacity'),
        inkFill: inkPurple?.getAttribute('fill'),
        inkOpacity: inkPurple?.getAttribute('fill-opacity'),
      }
    })

    if (stagePaint.pathStroke !== '#c0392b') issues.push(`stage path stroke expected #c0392b got ${stagePaint.pathStroke}`)
    if (stagePaint.pathWidth !== '3') issues.push(`stage path width expected 3 got ${stagePaint.pathWidth}`)
    if (stagePaint.pathOpacity !== '0.75') issues.push(`stage path opacity expected 0.75 got ${stagePaint.pathOpacity}`)
    if (stagePaint.inkFill !== '#8e44ad') issues.push(`stage ink fill expected #8e44ad got ${stagePaint.inkFill}`)
    if (stagePaint.inkOpacity !== '0.55') issues.push(`stage ink opacity expected 0.55 got ${stagePaint.inkOpacity}`)

    if (issues.length > 0) {
      console.error('UA1c.1 appearance smoke FAILED:\n' + issues.map((i) => `  - ${i}`).join('\n'))
      process.exitCode = 1
    } else {
      console.log('UA1c.1 appearance smoke PASS')
    }
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})