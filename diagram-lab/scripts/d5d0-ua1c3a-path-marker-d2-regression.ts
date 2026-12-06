/**
 * UA1c.3a Fix2 — Gate 21: marker D2 colour/opacity inheritance (stage + export).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { createProject } from '../src/core/component'
import { emptyDocument, setGraphicPathStyle } from '../src/core/edit'
import { addGraphicPath } from '../src/core/commands'
import { serializeProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 41820 + Math.floor(Math.random() * 400)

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

async function settle(page: import('playwright').Page, frames = 2): Promise<void> {
  await page.evaluate(async (n) => {
    await window.__C2E_DRIVER__!.settle(n)
  }, frames)
}

type MarkerSlot = 'marker-start' | 'marker-end'

async function markerPrimitiveAttrs(
  page: import('playwright').Page,
  pathId: string,
  slot: MarkerSlot,
): Promise<{ fill: string | null; fillOpacity: string | null; stroke: string | null; strokeOpacity: string | null } | null> {
  return page.evaluate(
    ({ id, slot: slotName }) => {
      const path = document.querySelector(
        `polyline.graphic-path[data-graphic-path-id="${id}"]`,
      ) as SVGPolylineElement | null
      if (!path) return null
      const ref = path.getAttribute(slotName)
      if (!ref?.startsWith('url(#')) return null
      const markerId = ref.slice(5, -1)
      const marker = document.getElementById(markerId)
      if (!marker) return null
      const painted = marker.querySelector('circle, path, rect')
      if (!painted) return null
      return {
        fill: painted.getAttribute('fill'),
        fillOpacity: painted.getAttribute('fill-opacity'),
        stroke: painted.getAttribute('stroke'),
        strokeOpacity: painted.getAttribute('stroke-opacity'),
      }
    },
    { id: pathId, slot },
  )
}

async function moveOpacitySlider(
  page: import('playwright').Page,
  percent: number,
  hold: boolean,
): Promise<void> {
  const slider = page.locator('[data-appearance-opacity-range="path-stroke-opacity"]')
  const box = await slider.boundingBox()
  if (!box) throw new Error('opacity slider missing')
  const y = box.y + box.height / 2
  if (!hold) {
    await slider.scrollIntoViewIfNeeded()
    await page.mouse.move(box.x + box.width * 0.5, y)
    await page.mouse.down()
  }
  const targetX = box.x + (box.width * percent) / 100
  await page.mouse.move(targetX, y, { steps: 6 })
  await slider.evaluate((el, pct) => {
    const input = el as HTMLInputElement
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    set?.call(input, String(pct))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, percent)
  await settle(page, 3)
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

    let doc = emptyDocument()
    const orange = addGraphicPath(doc, {
      mode: 'line',
      placement: { x: 80, y: 120 },
      localPoints: [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
      ],
      closed: false,
    })
    const blue = addGraphicPath(doc, {
      mode: 'line',
      placement: { x: 80, y: 220 },
      localPoints: [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
      ],
      closed: false,
    })
    setGraphicPathStyle(doc, orange.id, {
      stroke: '#ff8800',
      markerStart: { shape: 'circleFilled', size: 8, sizeMode: 'strokeRelative' },
      markerEnd: { shape: 'circle', size: 8, sizeMode: 'strokeRelative' },
    })
    setGraphicPathStyle(doc, blue.id, {
      stroke: '#2244cc',
      strokeOpacity: 0.5,
      markerStart: { shape: 'arrowFilled', size: 8, sizeMode: 'strokeRelative' },
      markerEnd: { shape: 'arrowOpen', size: 8, sizeMode: 'strokeRelative' },
    })

    await page.evaluate(
      (j) => window.__C2E_DRIVER__!.openProjectJson(j),
      serializeProject(createProject('d2', doc)),
    )
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(true))
    await settle(page, 3)

    const orangeFill = await markerPrimitiveAttrs(page, orange.id, 'marker-start')
    const blueEnd = await markerPrimitiveAttrs(page, blue.id, 'marker-end')
    if (!orangeFill?.fill?.toLowerCase().includes('ff8800')) {
      issues.push(`orange circleFilled fill expected #ff8800 got ${orangeFill?.fill}`)
    }
    if (!blueEnd?.stroke?.toLowerCase().includes('2244cc')) {
      issues.push(`blue arrowOpen stroke expected #2244cc got ${blueEnd?.stroke}`)
    }
    if (blueEnd?.strokeOpacity !== '0.5') {
      issues.push(`blue arrow stroke-opacity expected 0.5 got ${blueEnd?.strokeOpacity}`)
    }
    if (orangeFill?.fill === blueEnd?.stroke) {
      issues.push('cross-path colour bleed between orange and blue markers')
    }

    const msOrange = await page.locator(`polyline.graphic-path[data-graphic-path-id="${orange.id}"]`).getAttribute('marker-start')
    const meBlue = await page.locator(`polyline.graphic-path[data-graphic-path-id="${blue.id}"]`).getAttribute('marker-end')
    if (msOrange && meBlue && msOrange === meBlue) {
      issues.push('dedup error: different paints must not share marker url')
    }

    const hidden = addGraphicPath(doc, {
      mode: 'line',
      placement: { x: 80, y: 320 },
      localPoints: [
        { x: 0, y: 0 },
        { x: 120, y: 0 },
      ],
      closed: false,
    })
    setGraphicPathStyle(doc, hidden.id, {
      stroke: '#00aa00',
      strokeOpacity: 0,
      markerEnd: { shape: 'circleFilled', size: 6, sizeMode: 'strokeRelative' },
    })
    await page.evaluate(
      (j) => window.__C2E_DRIVER__!.openProjectJson(j),
      serializeProject(createProject('d2b', doc)),
    )
    await settle(page, 2)
    const zeroMs = await page.locator(`polyline.graphic-path[data-graphic-path-id="${hidden.id}"]`).getAttribute('marker-end')
    if (zeroMs) issues.push('opacity 0: marker-end should be absent')

    await page.evaluate((id) => window.__C2E_DRIVER__!.selectGraphicPathIds([id]), blue.id)
    await settle(page, 2)
    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await moveOpacitySlider(page, 25, false)
    const liveEnd = await markerPrimitiveAttrs(page, blue.id, 'marker-end')
    if (liveEnd?.strokeOpacity !== '0.25') {
      issues.push(`live preview marker stroke-opacity expected 0.25 got ${liveEnd?.strokeOpacity}`)
    }
    const pathLive = await page.locator(`polyline.graphic-path[data-graphic-path-id="${blue.id}"]`).getAttribute('stroke-opacity')
    if (pathLive !== '0.25') issues.push(`live preview path stroke-opacity expected 0.25 got ${pathLive}`)

    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    await settle(page, 2)
    const past1 = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (past1 !== past0 + 1) issues.push(`opacity commit undo depth expected ${past0 + 1} got ${past1}`)

    const pastBeforeEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    await moveOpacitySlider(page, 80, false)
    const escSlider = page.locator('[data-appearance-opacity-range="path-stroke-opacity"]')
    await escSlider.focus()
    await escSlider.press('Escape')
    await page.mouse.up()
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.waitGestureIdle(4000)
    })
    await settle(page, 2)
    const pastEsc = await page.evaluate(() => window.__C2E_DRIVER__!.history().past)
    if (pastEsc !== pastBeforeEsc) issues.push('Esc should not add history step')
    const afterEsc = await markerPrimitiveAttrs(page, blue.id, 'marker-end')
    if (afterEsc?.strokeOpacity !== '0.25') {
      issues.push(`after Esc marker stroke-opacity expected 0.25 got ${afterEsc?.strokeOpacity}`)
    }

    const docLive = (await page.evaluate(() =>
      JSON.parse(JSON.stringify(window.__C2E_DRIVER__!.getDoc())),
    )) as typeof doc
    const exported = await exportSheetSvg(docLive, null, { idPrefix: 'd2ex' })
    if (exported.svg.includes('currentColor')) issues.push('export must not use currentColor in marker defs')
    if (!exported.svg.includes('fill="#ff8800"') || !exported.svg.includes('stroke="#2244cc"')) {
      issues.push('export missing explicit orange/blue marker paints')
    }
    if (!exported.svg.includes('stroke-opacity="0.25"') && !exported.svg.includes('fill-opacity="0.25"')) {
      issues.push('export missing reduced opacity on marker after commit')
    }
    const exB = await exportSheetSvg(docLive, null, { idPrefix: 'd2ey' })
    if (exB.svg.includes('url(#d2ex-pm-')) issues.push('export idPrefix collision (D7)')
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length > 0) {
    console.error(issues.join('\n'))
    process.exit(1)
  }
  console.log('d5d0-ua1c3a-path-marker-d2-regression: PASS')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})