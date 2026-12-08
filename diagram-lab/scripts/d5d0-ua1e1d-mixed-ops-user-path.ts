/**
 * UA1e.1d Gate 32b/c/d — mixed ops on `/` (real user path).
 */

import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import {
  assertMixedChrome,
  ensureSelectTool,
  loadProject,
  openProps,
  readSelectionSignature,
  settle,
  stageMarquee,
} from './lib/ua1e1cUserPathHelpers'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)
const entry = process.env.UA1E1_DEV_URL ?? `http://127.0.0.1:${PORT}/`
const usePreview = !process.env.UA1E1_DEV_URL

async function waitForPreview(proc: import('node:child_process').ChildProcess): Promise<void> {
  for (let i = 0; i < 80; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview exited')
    try {
      if ((await fetch(entry, { signal: AbortSignal.timeout(1200) })).ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

async function readStatus(page: import('playwright').Page): Promise<string> {
  return (await page.locator('p.status').first().textContent())?.trim() ?? ''
}

async function countRenderedObjects(page: import('playwright').Page): Promise<{ blocks: number; paths: number; strokes: number }> {
  return page.evaluate(() => ({
    blocks: document.querySelectorAll('.vue-flow__node').length,
    paths: new Set(
      [...document.querySelectorAll('[data-graphic-path-id]')].map((el) => el.getAttribute('data-graphic-path-id')),
    ).size,
    strokes: new Set(
      [...document.querySelectorAll('[data-stroke-id]')].map((el) => el.getAttribute('data-stroke-id')),
    ).size,
  }))
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: import('node:child_process').ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const { chromium } = await import('playwright')
    if (usePreview) {
      proc = spawnVitePreview(ROOT, PORT)
      await waitForPreview(proc)
    }
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    const url = usePreview ? entry : entry.endsWith('/') ? entry : `${entry}/`
    await page.goto(url, { waitUntil: 'networkidle' })
    if (usePreview) {
      await page.waitForLoadState('networkidle')
    } else {
      await settle(page, 300)
    }

    const foundation = buildUa1e1cFoundation()
    await loadProject(page, foundation.json, 'ua1e1d-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
    const sigBefore = await readSelectionSignature(page)
    if (!sigBefore.includes('block:') || !sigBefore.includes('graphicPath:') || !sigBefore.includes('stroke:')) {
      issues.push(`32b: mixed marquee incomplete (${sigBefore})`)
    }
    await assertMixedChrome(page, '32b-pre', issues)

    await page.keyboard.press('Control+c')
    await settle(page, 200)
    await page.keyboard.press('Control+v')
    await settle(page, 400)
    const sigPaste = await readSelectionSignature(page)
    if (sigPaste === sigBefore) issues.push('32b paste: selection ids unchanged from pre-copy marquee')
    await assertMixedChrome(page, '32b-paste', issues)

    await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
    await page.keyboard.press('Control+d')
    await settle(page, 350)
    const sigDup = await readSelectionSignature(page)
    if (sigDup.length < 3) issues.push(`32c duplicate: selection too small (${sigDup})`)
    await assertMixedChrome(page, '32c-dup', issues)

    const countAfterDup = await page.locator('[data-universal-selection-toolbar-count]').first().textContent()
    if (!countAfterDup?.match(/\d+/)) issues.push('32c toolbar counter missing')

    await page.locator('[data-universal-lock-all]').click()
    await settle(page, 200)
    await page.locator('[data-universal-unlock-all]').click()
    await settle(page, 200)

    await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
    const sigPreDelete = await readSelectionSignature(page)
    const blocksInMixed = sigPreDelete.split(',').filter((part) => part.startsWith('block:')).length
    if (blocksInMixed < 1) issues.push(`32d mixed selection needs blocks (${sigPreDelete})`)

    const objectCountsBefore = await countRenderedObjects(page)
    await page.keyboard.press('Delete')
    await settle(page, 350)
    const objectCountsAfterDelete = await countRenderedObjects(page)
    if (
      objectCountsAfterDelete.blocks >= objectCountsBefore.blocks &&
      objectCountsAfterDelete.paths >= objectCountsBefore.paths &&
      objectCountsAfterDelete.strokes >= objectCountsBefore.strokes
    ) {
      issues.push('32c partial delete: no rendered objects removed')
    }

    await page.keyboard.press('Control+z')
    await settle(page, 350)
    const objectCountsAfterUndo = await countRenderedObjects(page)
    if (
      objectCountsAfterUndo.blocks !== objectCountsBefore.blocks ||
      objectCountsAfterUndo.paths !== objectCountsBefore.paths ||
      objectCountsAfterUndo.strokes !== objectCountsBefore.strokes
    ) {
      issues.push('32f undo: sheet object counts not restored after mixed delete')
    }

    await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
    await page.locator('[data-universal-lock-all]').click()
    await settle(page, 200)
    await page.keyboard.press('Delete')
    await settle(page, 350)
    const statusLockedDel = await readStatus(page)
    if (!/locked|skipped|Skipped/i.test(statusLockedDel)) {
      issues.push(`32d all-locked delete: expected skip status got "${statusLockedDel}"`)
    }

    await page.keyboard.press('Control+y')
    await settle(page, 350)

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1d-mixed-ops-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1d-mixed-ops-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()