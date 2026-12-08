/**
 * Gate 31 — UA1e.1c universal marquee, select all, sheet view memory (bench).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { parseProject, serializeProject } from '../src/core/project'
import { contentBounds } from '../src/core/navigate'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

function wiredFoundationProjectJson(): { json: string; hierarchyBlockId: string } {
  const f = buildUa1e1cFoundation()
  return { json: f.json, hierarchyBlockId: f.hierarchyBlockId }
}

function wiredFoundationProjectJsonString(): string {
  return wiredFoundationProjectJson().json
}

function twoSheetProjectJson(): string {
  const base = parseProject(wiredFoundationProjectJsonString())
  const first = base.documents[0]
  if (!first) throw new Error('sheet0 missing')
  const second = structuredClone(first)
  second.id = `${first.id}_b`
  second.name = `${first.name} (tab B)`
  base.documents.push(second)
  return serializeProject(base)
}

async function waitForPreview(proc: ChildProcess): Promise<void> {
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

async function settle(page: import('playwright').Page, ms = 25): Promise<void> {
  await page.waitForTimeout(ms)
}

async function ensureArtworkHitsOnStage(page: import('playwright').Page): Promise<void> {
  const adjusted = await page.evaluate(() => {
    const stageEl = document.querySelector('.stage')
    if (!stageEl) return false
    const stageRect = stageEl.getBoundingClientRect()
    const hit = document.querySelector<SVGGeometryElement>('.graphic-path-hit, .ink[data-stroke-id]')
    if (!hit) return false
    const r = hit.getBoundingClientRect()
    if (r.top >= stageRect.top + 4 && r.bottom <= stageRect.bottom - 4) return false
    const vp = window.__C2E_DRIVER__!.getViewport()
    const delta = stageRect.top + 28 - r.top
    window.__C2E_DRIVER__!.setViewport({ ...vp, y: vp.y + delta })
    return true
  })
  if (adjusted) await settle(page, 40)
}

async function marqueeWorld(
  page: import('playwright').Page,
  box: { x1: number; y1: number; x2: number; y2: number },
  options?: { shift?: boolean; alt?: boolean },
): Promise<void> {
  await page.evaluate(
    async ([b, o]) => {
      await window.__C2E_DRIVER__!.applyMarqueeWorldBox(
        { x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 },
        o ?? {},
      )
    },
    [box, options ?? {}] as const,
  )
  await settle(page, 8)
}

async function contentMarqueeBox(page: import('playwright').Page, pad = 20): Promise<{ x1: number; y1: number; x2: number; y2: number }> {
  const doc = await page.evaluate(() => window.__C2E_DRIVER__!.getDoc())
  const b = contentBounds(doc)
  return { x1: b.x - pad, y1: b.y - pad, x2: b.x + b.width + pad, y2: b.y + b.height + pad }
}

function kindsSignature(refs: { kind: string }[]): string {
  return [...new Set(refs.map((r) => r.kind))].sort().join(',')
}

async function clearSelectionOnStage(page: import('playwright').Page): Promise<void> {
  const stage = page.locator('.stage')
  const box = await stage.boundingBox()
  if (!box) throw new Error('stage box missing')
  await stage.click({ position: { x: Math.min(24, box.width * 0.05), y: Math.min(24, box.height * 0.08) } })
  await settle(page, 12)
}

async function runGate31(page: import('playwright').Page, issues: string[]): Promise<void> {
  await ensureArtworkHitsOnStage(page)
  await page.evaluate(() => window.__C2E_DRIVER__!.setSelectTool())
  await settle(page, 4)

  const connBefore = await page.evaluate(() =>
    JSON.stringify({
      segments: window.__C2E_DRIVER__!.getDoc().segments.length,
      wires: window.__C2E_DRIVER__!.getDoc().wires?.length ?? 0,
    }),
  )
  const pastStart = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)

  const big = await contentMarqueeBox(page)
  await marqueeWorld(page, big)
  let refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  const kinds = kindsSignature(refs)
  if (!kinds.includes('block') || !kinds.includes('graphicPath') || !kinds.includes('stroke')) {
    issues.push(`G31-1 mixed marquee missing kind (refs=${JSON.stringify(refs)})`)
  }

  await clearSelectionOnStage(page)
  const small = await page.evaluate(() => {
    const b = window.__C2E_DRIVER__!.getDoc().blocks[1] ?? window.__C2E_DRIVER__!.getDoc().blocks[0]!
    const inset = 6
    return {
      x1: b.x + inset,
      y1: b.y + inset,
      x2: b.x + b.width - inset,
      y2: b.y + b.height - inset,
    }
  })
  await marqueeWorld(page, small)
  refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (refs.length < 1 || !refs.every((r) => r.kind === 'block')) {
    issues.push(`G31-2 partial block marquee failed (${JSON.stringify(refs)})`)
  }

  await marqueeWorld(page, big)
  const replaceCount = (await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())).length
  await page.evaluate(() => window.__C2E_DRIVER__!.selectBlocksByIndices([0]))
  await marqueeWorld(page, big)
  const afterReplace = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (afterReplace.length < replaceCount) issues.push('G31-3 replace marquee did not expand selection')

  await clearSelectionOnStage(page)
  await marqueeWorld(page, small)
  const baseLen = (await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())).length
  await marqueeWorld(page, big, { shift: true })
  const addLen = (await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())).length
  if (addLen <= baseLen) issues.push('G31-4 shift+marquee not additive')

  const lockedPath = await page.evaluate(() => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    const path = doc.graphicPaths[0]
    if (!path) return null
    path.locked = true
    return path.id
  })
  if (lockedPath) {
    await clearSelectionOnStage(page)
    await marqueeWorld(page, big)
    const withoutAlt = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getCanonicalSelectionRefs().some((r) => r.kind === 'graphicPath' && r.id === id)
    }, lockedPath)
    if (withoutAlt) issues.push('G31-5 locked path included without Alt')
    await clearSelectionOnStage(page)
    await marqueeWorld(page, big, { alt: true })
    const withAlt = await page.evaluate((id) => {
      return window.__C2E_DRIVER__!.getCanonicalSelectionRefs().some((r) => r.kind === 'graphicPath' && r.id === id)
    }, lockedPath)
    if (!withAlt) issues.push('G31-6 Alt marquee must include locked path')
    await page.evaluate((id) => {
      const path = window.__C2E_DRIVER__!.getDoc().graphicPaths.find((p) => p.id === id)
      if (path) path.locked = false
    }, lockedPath)
  }

  await clearSelectionOnStage(page)
  await marqueeWorld(page, small)
  await marqueeWorld(page, big, { shift: true, alt: true })
  const altShiftLen = (await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())).length
  if (altShiftLen < 2) issues.push('G31-7 Alt+Shift marquee weak')

  await clearSelectionOnStage(page)
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.applyUniversalSelectAll()
  })
  await settle(page, 12)
  refs = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  const kindCount = kindsSignature(refs).split(',').filter(Boolean).length
  if (refs.length < 2 || kindCount < 2) {
    issues.push(`G31-8 universal Ctrl+A failed (refs=${refs.length} kinds=${kindCount})`)
  }
  const lockedInCtrlA = await page.evaluate(() => {
    const doc = window.__C2E_DRIVER__!.getDoc()
    return window.__C2E_DRIVER__!.getCanonicalSelectionRefs().some((r) => {
      if (r.kind === 'block') return doc.blocks.find((b) => b.id === r.id)?.locked === true
      if (r.kind === 'graphicPath') return doc.graphicPaths.find((p) => p.id === r.id)?.locked === true
      return doc.strokes.find((s) => s.id === r.id)?.locked === true
    })
  })
  if (lockedInCtrlA) issues.push('G31-8b Ctrl+A must exclude locked')

  const input = page.locator('.props input[type="text"]').first()
  if (await input.count()) {
    await input.focus()
    await input.fill('probe')
    await page.keyboard.press('Control+A')
    await settle(page, 10)
    const native = await input.evaluate((el) => (el as HTMLInputElement).selectionStart !== (el as HTMLInputElement).selectionEnd)
    if (!native) issues.push('G31-9 text Ctrl+A not native')
  }

  const pastSel = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
  if (pastSel !== pastStart) issues.push(`G31-18 selection mutated history (${pastStart} -> ${pastSel})`)
  const connAfter = await page.evaluate(() =>
    JSON.stringify({
      segments: window.__C2E_DRIVER__!.getDoc().segments.length,
      wires: window.__C2E_DRIVER__!.getDoc().wires?.length ?? 0,
    }),
  )
  if (connBefore !== connAfter) issues.push('G31-16 connectivity changed')

  await marqueeWorld(page, big)
  const mixedBlock = await page.evaluate(() => document.querySelector('.vue-flow__node .block.selected') !== null)
  const toolbar = await page.evaluate(() => document.querySelector('[data-universal-selection-toolbar-count]')?.textContent ?? '')
  const mixedInspector = await page.evaluate(() => document.querySelector('[data-universal-mixed-inspector]')?.textContent ?? '')
  if (!mixedBlock) issues.push('G31-13 block chrome missing')
  if (!toolbar.includes('selected')) issues.push('G31-13 toolbar missing')
  if (!mixedInspector.includes('mixed')) issues.push('G31-13 mixed inspector missing')
  const handles = await page.evaluate(
    () => document.querySelector('.block.selected')?.querySelectorAll('.resize-handle').length ?? 0,
  )
  if (handles > 0) issues.push('G31-14 mixed marquee shows block resize handles')

  const mixedNow = await page.evaluate(() => window.__C2E_DRIVER__!.getCanonicalSelectionRefs())
  if (mixedNow.length >= 2 && kindsSignature(mixedNow).split(',').filter(Boolean).length >= 2) {
    const nudgePast = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await page.evaluate(() => window.__C2E_DRIVER__!.editorKeyDown('ArrowRight'))
    await settle(page, 8)
    const nudgePast2 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (nudgePast2 !== nudgePast + 1) {
      issues.push(`G31-15 mixed nudge must commit one history step (UA1e.1e P1) (${nudgePast} -> ${nudgePast2})`)
    }
  }
}

async function runGate31SheetMemory(
  page: import('playwright').Page,
  issues: string[],
  hierarchyBlockId: string,
): Promise<void> {
  const big = await contentMarqueeBox(page)
  await marqueeWorld(page, big)
  const probe = await page.evaluate(() => window.__C2E_DRIVER__!.viewMemoryRoundTripProbe())
  if (!probe.ok) issues.push(`G31-11 view memory probe failed (${probe.reason ?? ''} ${probe.before ?? ''} vs ${probe.after ?? ''})`)
  const hier = await page.evaluate(
    (blockId) => window.__C2E_DRIVER__!.viewMemoryHierarchyRoundTripProbe(blockId),
    hierarchyBlockId,
  )
  if (!hier.ok) {
    issues.push(
      `G31-11b hierarchical view memory failed (${hier.reason ?? ''} ${hier.before ?? ''} vs ${hier.after ?? ''})`,
    )
  }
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
    const foundation = wiredFoundationProjectJson()
    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 40)
    await runGate31(page, issues)

    await runGate31SheetMemory(page, issues, foundation.hierarchyBlockId)
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('d5d0-ua1e1c-gate31-smoke: Gate 31 FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1c-gate31-smoke: Gate 31 PASS')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})