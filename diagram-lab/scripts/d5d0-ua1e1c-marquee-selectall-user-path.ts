/**
 * Gate 31b — UA1e.1c marquee + Ctrl+A on regular `/` entry (no benchmark driver).
 */

import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { BLOCK_TEMPLATES, placeTemplate } from '../src/core/edit'
import { parseProject, serializeProject } from '../src/core/project'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const UA1B3_FIXTURE = join(ROOT, 'fixtures', 'ua1b3', 'graphic-path-ops.diagram.json')
const UA1B4_FIXTURE = join(ROOT, 'fixtures', 'ua1b4', 'stroke-ops.diagram.json')
const PORT = 41820 + Math.floor(Math.random() * 400)

function foundationProjectJson(): string {
  const project = parseProject(readFileSync(UA1B3_FIXTURE, 'utf8'))
  const sheet = project.documents[0]
  if (!sheet) throw new Error('ua1b3 sheet missing')
  const idA = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const idB = placeTemplate(sheet, BLOCK_TEMPLATES[0]!, false)
  const blockA = sheet.blocks.find((block) => block.id === idA)
  const blockB = sheet.blocks.find((block) => block.id === idB)
  if (blockA) {
    blockA.x = 80
    blockA.y = 220
  }
  if (blockB) {
    blockB.x = 460
    blockB.y = 220
  }
  const strokes = parseProject(readFileSync(UA1B4_FIXTURE, 'utf8')).documents[0]?.strokes ?? []
  sheet.strokes = strokes.map((stroke) => ({ ...stroke }))
  return serializeProject(project)
}

async function waitForPreview(proc: import('node:child_process').ChildProcess): Promise<void> {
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

async function settle(page: import('playwright').Page, ms = 150): Promise<void> {
  await page.waitForTimeout(ms)
}

async function loadProject(page: import('playwright').Page, json: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'ua1e1c-marquee-'))
  const path = join(dir, 'foundation.project.json')
  writeFileSync(path, json, 'utf8')
  await page.locator('input.file').first().setInputFiles(path)
  await settle(page, 450)
}

async function ensureSelectTool(page: import('playwright').Page): Promise<void> {
  await page.locator('[data-tool-id="select"]').click()
  await settle(page, 100)
}

async function openProps(page: import('playwright').Page): Promise<void> {
  const toggle = page.locator('[data-side-panel-toggle]').first()
  if (await toggle.isVisible().catch(() => false)) {
    await toggle.click()
    await settle(page, 120)
  }
}

async function stageMarquee(
  page: import('playwright').Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  options?: { shift?: boolean; alt?: boolean },
): Promise<void> {
  const stage = page.locator('.stage')
  const box = await stage.boundingBox()
  if (!box) throw new Error('stage bbox missing')
  const sx = box.x + from.x
  const sy = box.y + from.y
  const ex = box.x + to.x
  const ey = box.y + to.y
  if (options?.alt) await page.keyboard.down('Alt')
  if (options?.shift) await page.keyboard.down('Shift')
  try {
    await page.mouse.move(sx, sy)
    await page.mouse.down()
    await settle(page, 80)
    await page.mouse.move(ex, ey, { steps: 10 })
    await settle(page, 80)
    await page.mouse.up()
  } finally {
    if (options?.shift) await page.keyboard.up('Shift')
    if (options?.alt) await page.keyboard.up('Alt')
  }
  await settle(page, 200)
}

async function assertMixedVisible(page: import('playwright').Page, label: string, issues: string[]): Promise<void> {
  const headline = await page.locator('[data-universal-mixed-inspector]').first().textContent().catch(() => null)
  if (!headline?.includes('(mixed)')) issues.push(`${label}: missing mixed inspector`)
  const toolbar = await page.locator('[data-universal-selection-toolbar-count]').first().textContent()
  if (!toolbar?.match(/\d+ selected/) || Number(toolbar.replace(/\D/g, '')) < 2) {
    issues.push(`${label}: toolbar count weak (${JSON.stringify(toolbar)})`)
  }
  const visual = await page.evaluate(() => {
    const frames = document.querySelectorAll('.object-selection-frame').length
    const blockSel = document.querySelector('.vue-flow__node .block.selected') !== null
    const handles = document.querySelector('.block.selected')?.querySelectorAll('.resize-handle').length ?? 0
    return { frames, blockSel, handles }
  })
  if (!visual.blockSel) issues.push(`${label}: block chrome missing`)
  if (visual.frames < 1) issues.push(`${label}: path/stroke frames missing`)
  if (visual.handles > 0) issues.push(`${label}: resize handles visible in mixed selection`)
}

async function main(): Promise<void> {
  const issues: string[] = []
  const devUrl = process.env.UA1E1_DEV_URL?.trim()
  const baseUrl = devUrl && devUrl.length > 0 ? devUrl.replace(/\/$/, '') : `http://127.0.0.1:${PORT}`
  const projectJson = foundationProjectJson()
  let proc: import('node:child_process').ChildProcess | null = null
  let browser: import('playwright').Browser | null = null
  try {
    if (!devUrl) {
      proc = spawnVitePreview(ROOT, PORT)
      await waitForPreview(proc)
    }
    const { chromium } = await import('playwright')
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
    console.log(`gate31b entry: ${baseUrl}/`)
    if (await page.evaluate(() => Boolean((window as { __C2E_DRIVER__?: unknown }).__C2E_DRIVER__))) {
      issues.push('gate31b must not load benchmark entry')
    }
    await loadProject(page, projectJson)
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    await stageMarquee(page, { x: 40, y: 90 }, { x: 520, y: 420 })
    await assertMixedVisible(page, 'marquee replace', issues)

    await stageMarquee(page, { x: 40, y: 90 }, { x: 200, y: 200 }, { shift: true })
    const toolbarAdd = await page.locator('[data-universal-selection-toolbar-count]').first().textContent()
    if (!toolbarAdd?.includes('selected')) issues.push('shift marquee: toolbar missing')

    await loadProject(page, projectJson)
    await ensureSelectTool(page)
    await page.locator('.stage').focus()
    await page.keyboard.press('Control+A')
    await settle(page, 250)
    await assertMixedVisible(page, 'ctrl+a universal', issues)

    const input = page.locator('.props input[type="text"]').first()
    if (await input.count()) {
      await input.focus()
      await input.fill('native')
      await page.keyboard.press('Control+A')
      const native = await input.evaluate((el) => {
        const i = el as HTMLInputElement
        return i.selectionEnd! > i.selectionStart!
      })
      if (!native) issues.push('M-c5 native text select-all failed')
    }

    const dir = join(ROOT, 'export-artifacts')
    mkdirSync(dir, { recursive: true })
    await page.screenshot({ path: join(dir, 'ua1e1c-marquee-selectall-user-path.png'), fullPage: false })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('d5d0-ua1e1c-marquee-selectall-user-path: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1c-marquee-selectall-user-path: PASS (${devUrl ? 'dev' : 'preview'} ${baseUrl})`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})