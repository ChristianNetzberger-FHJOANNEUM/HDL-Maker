import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const selectionSignatureDomFn = () => {
  const refs: string[] = []
  for (const node of document.querySelectorAll('.vue-flow__node')) {
    if (!node.querySelector('.block.selected')) continue
    const id = node.getAttribute('data-id')
    if (id) refs.push(`block:${id}`)
  }
  for (const el of document.querySelectorAll('[data-graphic-path-selection-chrome]')) {
    const id = el.getAttribute('data-graphic-path-id')
    if (id) refs.push(`graphicPath:${id}`)
  }
  for (const el of document.querySelectorAll('[data-stroke-selection-chrome]')) {
    const id = el.getAttribute('data-stroke-id')
    if (id) refs.push(`stroke:${id}`)
  }
  return refs.sort().join(',')
}

export async function settle(page: import('playwright').Page, ms = 150): Promise<void> {
  await page.waitForTimeout(ms)
}

export async function loadProject(page: import('playwright').Page, json: string, prefix: string): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  const path = join(dir, 'foundation.project.json')
  writeFileSync(path, json, 'utf8')
  await page.locator('input.file').first().setInputFiles(path)
  await settle(page, 450)
}

export async function ensureSelectTool(page: import('playwright').Page): Promise<void> {
  await page.locator('[data-tool-id="select"]').click()
  await settle(page, 100)
}

export async function openProps(page: import('playwright').Page): Promise<void> {
  const toggle = page.locator('[data-side-panel-toggle]').first()
  if (await toggle.isVisible().catch(() => false)) {
    await toggle.click()
    await settle(page, 120)
  }
}

export async function stageMarquee(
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

export async function readSelectionSignature(page: import('playwright').Page): Promise<string> {
  return page.evaluate(selectionSignatureDomFn)
}

export async function assertMixedChrome(page: import('playwright').Page, label: string, issues: string[]): Promise<void> {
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

/** Double-click the hierarchical parent block (first placed template). */
export async function openChildViaBlockDoubleClick(page: import('playwright').Page): Promise<void> {
  const node = page.locator('.vue-flow__node').first()
  await node.scrollIntoViewIfNeeded()
  await node.dblclick()
  await settle(page, 350)
  await page.waitForFunction(
    () => document.querySelectorAll('.crumb-label').length >= 2,
    undefined,
    { timeout: 8_000 },
  )
}

/** Toolbar Up — same control as manual hierarchical return. */
export async function returnToParentViaToolbarUp(page: import('playwright').Page): Promise<void> {
  const up = page.locator('button[aria-label="Up"]')
  await up.click()
  await settle(page, 400)
  await page.waitForFunction(
    () => document.querySelectorAll('.crumb-label').length === 1,
    undefined,
    { timeout: 8_000 },
  )
}