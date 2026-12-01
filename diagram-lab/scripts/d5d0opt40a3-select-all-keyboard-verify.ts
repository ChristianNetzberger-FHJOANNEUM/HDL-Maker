/**
 * OPT-4.0-A3-Fix1 — real keyboard Select All ownership (Playwright).
 */

import { spawn, type ChildProcess } from 'node:child_process'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE = join(ROOT, 'fixtures/reference/my-test1-junction-waypoint-5block.json')
const OUT_DIR = join(ROOT, 'benchmark-results')
const PREVIEW_PORT = 4177
const PREVIEW_HOST = '127.0.0.1'

async function waitForPreview(proc: ChildProcess, url: string, ms = 120_000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (proc.exitCode !== null) throw new Error(`preview exited ${proc.exitCode}`)
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) })
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
  throw new Error('preview server did not become ready')
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true })
  const fixtureJson = readFileSync(FIXTURE, 'utf8')
  let preview: ChildProcess | null = null
  const stamp = new Date().toISOString().slice(0, 10)
  const cases: Array<{ id: string; passed: boolean; detail: string }> = []

  try {
    const { chromium } = await import('playwright')
    preview = spawn('npx', ['vite', 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT)], {
      cwd: ROOT,
      shell: true,
      stdio: 'pipe',
    })
    const base = `http://${PREVIEW_HOST}:${PREVIEW_PORT}/?benchmark&c2e=driver`
    await waitForPreview(preview, `http://${PREVIEW_HOST}:${PREVIEW_PORT}/`)

    const browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120_000 })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate((json) => window.__C2E_DRIVER__!.openProjectJson(json), fixtureJson)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await page.waitForTimeout(120)

    const modKey = process.platform === 'darwin' ? 'Meta' : 'Control'

    const read = async () => {
      return page.evaluate(() => ({
        blocks: window.__C2E_DRIVER__!.selectedBlockCount(),
        nativeSel: window.__C2E_DRIVER__!.nativeTextSelectionLength(),
      }))
    }

    // SA1a — canvas Select All
    await page.evaluate(() => window.__C2E_DRIVER__!.focusSelectAllZone('stage'))
    await page.keyboard.press(`${modKey}+a`)
    let snap = await read()
    cases.push({
      id: 'sa1a-canvas-blocks',
      passed: snap.blocks === 5,
      detail: `blocks=${snap.blocks} nativeSel=${snap.nativeSel}`,
    })
    cases.push({
      id: 'sa1a-no-native-text',
      passed: snap.nativeSel === 0,
      detail: `nativeSel=${snap.nativeSel}`,
    })

    // SA5a — props chrome
    await page.evaluate(() => window.__C2E_DRIVER__!.focusSelectAllZone('props-chrome'))
    await page.keyboard.press(`${modKey}+a`)
    snap = await read()
    cases.push({
      id: 'sa5a-props-chrome-no-native',
      passed: snap.nativeSel === 0,
      detail: `nativeSel=${snap.nativeSel}`,
    })

    // SA5b — inspector name input
    await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
    await page.waitForTimeout(80)
    const beforeBlocks = (await read()).blocks
    await page.evaluate(() => window.__C2E_DRIVER__!.focusSelectAllZone('inspector-name'))
    await page.keyboard.press(`${modKey}+a`)
    const field = await page.evaluate(() => window.__C2E_DRIVER__!.inspectorNameInputSelection())
    snap = await read()
    const fieldOk =
      field !== null && field.valueLength > 0 && field.start === 0 && field.end === field.valueLength
    cases.push({
      id: 'sa5b-inspector-field-select',
      passed: Boolean(fieldOk),
      detail: JSON.stringify(field),
    })
    cases.push({
      id: 'sa5b-diagram-unchanged',
      passed: snap.blocks === beforeBlocks,
      detail: `blocks=${snap.blocks}`,
    })

    // SA5c — palette chrome
    await page.evaluate(() => window.__C2E_DRIVER__!.focusSelectAllZone('palette-chrome'))
    await page.keyboard.press(`${modKey}+a`)
    snap = await read()
    cases.push({
      id: 'sa5c-palette-no-native',
      passed: snap.nativeSel === 0,
      detail: `nativeSel=${snap.nativeSel}`,
    })

    // SA8 — canvas Select All then Escape
    await page.evaluate(() => window.__C2E_DRIVER__!.focusSelectAllZone('stage'))
    await page.keyboard.press(`${modKey}+a`)
    await page.keyboard.press('Escape')
    snap = await read()
    cases.push({
      id: 'sa8-clears-blocks',
      passed: snap.blocks === 0,
      detail: `blocks=${snap.blocks}`,
    })
    cases.push({
      id: 'sa8-no-native-text',
      passed: snap.nativeSel === 0,
      detail: `nativeSel=${snap.nativeSel}`,
    })

    await browser.close()
  } finally {
    preview?.kill()
  }

  const failed = cases.filter((item) => !item.passed)
  const out = {
    id: 'd5d0-opt40a3-select-all-keyboard-verify',
    capturedAt: new Date().toISOString(),
    cases,
    passed: failed.length === 0,
  }
  const outPath = join(OUT_DIR, `d5d0opt40a3-select-all-keyboard-verify-${stamp}.json`)
  writeFileSync(outPath, JSON.stringify(out, null, 2))
  console.log(JSON.stringify(out, null, 2))
  if (failed.length) {
    console.error('FAILED:', failed.map((item) => item.id).join(', '))
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})