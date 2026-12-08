/**
 * UA1e.1b — mixed selection via the regular DiagramStage entry (no ?benchmark, no __C2E_DRIVER__).
 * Exercises real Playwright pointer/keyboard interaction and visible mixed inspector DOM.
 */

import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import {
  BLOCK_TEMPLATES,
  placeTemplate,
} from '../src/core/edit'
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
    blockA.y = 200
  }
  if (blockB) {
    blockB.x = 420
    blockB.y = 200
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
      const res = await fetch(url, { signal: AbortSignal.timeout(1200) })
      if (res.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview timeout')
}

async function settle(page: import('playwright').Page, ms = 120): Promise<void> {
  await page.waitForTimeout(ms)
}

async function loadProjectViaFileInput(page: import('playwright').Page, projectJson: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'ua1e1b-mixed-'))
  const path = join(dir, 'mixed-foundation.project.json')
  writeFileSync(path, projectJson, 'utf8')
  const input = page.locator('input.file').first()
  await input.setInputFiles(path)
  await settle(page, 400)
}

async function ensureSelectTool(page: import('playwright').Page): Promise<void> {
  await page.locator('[data-tool-id="select"]').click()
  await settle(page, 80)
}

async function openPropsPanel(page: import('playwright').Page): Promise<void> {
  const toggle = page.locator('[data-side-panel-toggle]').first()
  if (await toggle.isVisible().catch(() => false)) {
    await toggle.click()
    await settle(page, 100)
  }
}

async function clickBlockUser(page: import('playwright').Page, index: number): Promise<void> {
  const node = page.locator('.vue-flow__node').nth(index)
  await node.scrollIntoViewIfNeeded()
  const box = await node.boundingBox()
  if (!box) throw new Error('block bbox for click')
  await pointerClickClient(page, box.x + box.width / 2, box.y + box.height / 2)
}

async function pointerClickClient(
  page: import('playwright').Page,
  x: number,
  y: number,
  options?: { shift?: boolean },
): Promise<void> {
  if (options?.shift) await page.keyboard.down('Shift')
  try {
    await page.mouse.click(x, y)
  } finally {
    if (options?.shift) await page.keyboard.up('Shift')
  }
  await settle(page, 180)
}

async function graphicPathHitCenter(page: import('playwright').Page, index: number): Promise<{ x: number; y: number }> {
  const center = await page.evaluate((i) => {
    const hits = [...document.querySelectorAll<SVGGeometryElement>('polyline.graphic-path-hit, polygon.graphic-path-hit')]
    const el = hits[i]
    if (!el) return null
    const ctm = el.getScreenCTM()
    if (!el.getBBox || !ctm) {
      const r = el.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const box = el.getBBox()
    const pt = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(ctm)
    return { x: pt.x, y: pt.y }
  }, index)
  if (!center) throw new Error(`graphic path hit center ${index} missing`)
  return center
}

async function clickGraphicPathUser(page: import('playwright').Page, options?: { shift?: boolean }): Promise<void> {
  const center = await graphicPathHitCenter(page, 0)
  await pointerClickClient(page, center.x, center.y, options)
}

async function strokeInkCenter(page: import('playwright').Page, index: number): Promise<{ x: number; y: number }> {
  const center = await page.evaluate((i) => {
    const el = document.querySelectorAll<SVGGeometryElement>('path.ink[data-stroke-id]')[i]
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, index)
  if (!center) throw new Error(`stroke ink center ${index} missing`)
  return center
}

async function clickStrokeUser(page: import('playwright').Page, options?: { shift?: boolean }): Promise<void> {
  const center = await strokeInkCenter(page, 0)
  await pointerClickClient(page, center.x, center.y, options)
}

type KindStep = 'block' | 'graphicPath' | 'stroke'

async function clickKindUser(
  page: import('playwright').Page,
  kind: KindStep,
  options: { shift: boolean },
): Promise<void> {
  if (kind === 'block') {
    if (options.shift) {
      const node = page.locator('.vue-flow__node').nth(0)
      const box = await node.boundingBox()
      if (!box) throw new Error('block bbox for shift click')
      await pointerClickClient(page, box.x + box.width / 2, box.y + box.height / 2, { shift: true })
    } else await clickBlockUser(page, 0)
    return
  }
  if (kind === 'graphicPath') await clickGraphicPathUser(page, { shift: options.shift })
  else await clickStrokeUser(page, { shift: options.shift })
}

async function readMixedInspector(page: import('playwright').Page): Promise<string | null> {
  const el = page.locator('[data-universal-mixed-inspector]')
  if ((await el.count()) === 0) return null
  return el.first().textContent()
}

async function assertMixedTriple(
  page: import('playwright').Page,
  label: string,
  issues: string[],
  options?: { captureScreenshot?: boolean },
): Promise<void> {
  const headline = await readMixedInspector(page)
  if (!headline?.includes('(mixed)')) {
    issues.push(`${label}: missing mixed inspector headline (got ${JSON.stringify(headline)})`)
    return
  }
  const detail = await page.locator('.props').textContent()
  if (!detail?.includes('1 blocks') || !detail?.includes('1 paths') || !detail?.includes('1 strokes')) {
    issues.push(`${label}: inspector counts missing (props excerpt: ${JSON.stringify(detail?.slice(0, 120))})`)
  }
  if (/\b1 selected\b/.test(detail ?? '') && !detail?.includes('3 objects selected')) {
    issues.push(`${label}: contradictory block-only "1 selected" hint in props`)
  }
  const toolbarCount = await page.locator('[data-universal-selection-toolbar-count]').textContent()
  if (!toolbarCount?.includes('3 selected')) {
    issues.push(`${label}: toolbar selection count missing (got ${JSON.stringify(toolbarCount)})`)
  }
  const visual = await page.evaluate(() => {
    const frameEls = [
      ...document.querySelectorAll<SVGRectElement>(
        '[data-graphic-path-selection-chrome] rect.object-selection-frame, [data-stroke-selection-chrome] rect.object-selection-frame',
      ),
    ]
    const framePaint = frameEls.map((el) => {
      const style = getComputedStyle(el)
      return {
        stroke: style.stroke,
        opacity: style.opacity,
        width: el.width.baseVal.value,
        height: el.height.baseVal.value,
      }
    })
    const block = document.querySelector('.vue-flow__node .block.selected')
    const blockHandles = block ? block.querySelectorAll('.resize-handle').length : 0
    const pathClass = document.querySelector('.graphic-path.selected') !== null
    const strokeClass = document.querySelector('path.ink.selected') !== null
    const gpEdit = document.querySelector('[data-graphic-path-edit]')
    const stEdit = document.querySelector('[data-stroke-edit]')
    return { framePaint, blockHandles, pathClass, strokeClass, gpEdit: Boolean(gpEdit), stEdit: Boolean(stEdit) }
  })
  const paintedFrames = visual.framePaint.filter(
    (f) => f.width > 0 && f.height > 0 && f.stroke !== 'none' && Number(f.opacity) > 0,
  )
  if (paintedFrames.length < 2) {
    issues.push(`${label}: expected visible path+stroke selection frames (got ${JSON.stringify(visual.framePaint)})`)
  }
  if (!visual.pathClass || !visual.strokeClass) {
    issues.push(`${label}: missing .selected class on path/stroke ink`)
  }
  if (!(await documentBlockSelected(page))) {
    issues.push(`${label}: block selection chrome missing`)
  }
  if (visual.blockHandles !== 0) {
    issues.push(`${label}: block resize handles visible during mixed selection (count=${visual.blockHandles})`)
  }
  if (visual.gpEdit || visual.stEdit) {
    issues.push(`${label}: incompatible path/stroke edit chrome present in mixed selection`)
  }
  if (options?.captureScreenshot) {
    const dir = join(ROOT, 'export-artifacts')
    mkdirSync(dir, { recursive: true })
    await page.screenshot({ path: join(dir, 'ua1e1b-mixed-selection-fix2.png'), fullPage: false })
  }
}

function documentBlockSelected(page: import('playwright').Page): Promise<boolean> {
  return page.evaluate(() => document.querySelector('.vue-flow__node .block.selected') !== null)
}

const PERMUTATIONS: KindStep[][] = [
  ['block', 'graphicPath', 'stroke'],
  ['block', 'stroke', 'graphicPath'],
  ['graphicPath', 'block', 'stroke'],
  ['graphicPath', 'stroke', 'block'],
  ['stroke', 'block', 'graphicPath'],
  ['stroke', 'graphicPath', 'block'],
]

async function main(): Promise<void> {
  const issues: string[] = []
  const devUrl = process.env.UA1E1_DEV_URL?.trim()
  const projectJson = foundationProjectJson()
  let proc: import('node:child_process').ChildProcess | null = null
  let browser: import('playwright').Browser | null = null

  const baseUrl = devUrl && devUrl.length > 0 ? devUrl.replace(/\/$/, '') : `http://127.0.0.1:${PORT}`

  try {
    if (!devUrl) {
      proc = spawnVitePreview(ROOT, PORT)
      await waitForPreview(proc)
    }
    const { chromium } = await import('playwright')
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' })
    const hasDriver = await page.evaluate(() =>
      Boolean((window as { __C2E_DRIVER__?: unknown }).__C2E_DRIVER__),
    )
    console.log(`user-path entry: url=${baseUrl}/`)
    if (hasDriver) {
      issues.push('user-path smoke must not load benchmark/c2e driver on DiagramStage entry')
    }
    await loadProjectViaFileInput(page, projectJson)
    await ensureSelectTool(page)
    await openPropsPanel(page)

    for (let i = 0; i < PERMUTATIONS.length; i += 1) {
      const seq = PERMUTATIONS[i]!
      await loadProjectViaFileInput(page, projectJson)
      await ensureSelectTool(page)
      await clickKindUser(page, seq[0]!, { shift: false })
      await clickKindUser(page, seq[1]!, { shift: true })
      await clickKindUser(page, seq[2]!, { shift: true })
      await assertMixedTriple(page, `permutation ${seq.join('→')}`, issues, {
        captureScreenshot: i === 0,
      })
    }

    await loadProjectViaFileInput(page, projectJson)
    await ensureSelectTool(page)
    await clickKindUser(page, 'block', { shift: false })
    await clickKindUser(page, 'graphicPath', { shift: true })
    await clickKindUser(page, 'stroke', { shift: true })
    await clickKindUser(page, 'block', { shift: false })
    const clearedMixed = await page.locator('[data-universal-mixed-inspector]').count()
    const toolbarText = await page.locator('[data-universal-selection-toolbar-count]').textContent()
    if (clearedMixed !== 0 || !toolbarText?.includes('1 selected')) {
      issues.push(
        `replace-clear: expected single block after normal click (toolbar=${JSON.stringify(toolbarText)} mixed=${clearedMixed})`,
      )
    }
    const singleHandles = await page.evaluate(
      () => document.querySelector('.block.selected')?.querySelectorAll('.resize-handle').length ?? 0,
    )
    if (singleHandles < 1) {
      issues.push(`homogeneous-single-block: expected resize handles on lone block (got ${singleHandles})`)
    }
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }

  if (issues.length) {
    console.error('d5d0-ua1e1b-mixed-selection-user-path: FAIL')
    for (const issue of issues) console.error(`  - ${issue}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1b-mixed-selection-user-path: PASS (${devUrl ? 'dev' : 'preview'} ${baseUrl})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})