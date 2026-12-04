/**
 * D5e-Pilot — DEPRECATED after DLP1 failure (2026-12-04).
 * Playwright + foreignObject composite — unsuitable for Quarto <img> embed and CSS-free SVG.
 * Do not extend. Replace with native D5e export (docs/diagram-lab-d5e-native-svg-export-architecture.md).
 * Retained for regression comparison only.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer, waitForPreviewUrl } from './previewHarness'
import { parseProject } from '../src/core/project'
import { documentById } from '../src/core/component'
import { contentBounds } from '../src/core/navigate'

const SCRIPT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.D5E_PILOT_PORT ?? 42700 + Math.floor(Math.random() * 500))

function usage(): never {
  console.error('Usage: tsx scripts/d5e-pilot-export-sheet-svg.ts <project.json> <out.svg>')
  process.exit(1)
}

async function main(): Promise<void> {
  const jsonPath = resolve(process.argv[2] ?? '')
  const outPath = resolve(process.argv[3] ?? '')
  if (!jsonPath || !outPath) usage()
  if (!existsSync(jsonPath)) {
    console.error('Missing input:', jsonPath)
    process.exit(1)
  }

  const raw = readFileSync(jsonPath, 'utf8')
  const project = parseProject(raw)
  const doc = documentById(project, project.rootDocumentId)
  if (!doc) {
    console.error('No root document in project JSON')
    process.exit(1)
  }
  const bounds = contentBounds(doc)
  const pad = 20
  const exportBox = {
    x: bounds.x - pad,
    y: bounds.y - pad,
    width: bounds.width + pad * 2,
    height: bounds.height + pad * 2,
  }

  let proc = spawnVitePreview(SCRIPT_ROOT, PORT)
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    await waitForPreviewUrl(proc, PORT)
    const { chromium } = await import('playwright')
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(false))
    await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), raw)
    await page.evaluate(async () => {
      await window.__C2E_DRIVER__!.settle(6)
    })

    const svg = await page.evaluate(
      `((box) => {
        const NS = 'http://www.w3.org/2000/svg'
        const sel = '.hit, .bend-hit, .label-hit, .free-end-hit, .preview, .resize-handle'
        const world = document.querySelector('svg.world')
        const pane = document.querySelector('.vue-flow__transformationpane')
        if (!world || !pane) throw new Error('Diagram stage not ready')

        const root = document.createElementNS(NS, 'svg')
        root.setAttribute('xmlns', NS)
        root.setAttribute('viewBox', box.x + ' ' + box.y + ' ' + box.width + ' ' + box.height)
        root.setAttribute('width', String(Math.round(box.width)))
        root.setAttribute('height', String(Math.round(box.height)))

        const defsHost = document.createElementNS(NS, 'defs')
        const worldDefs = world.querySelector('defs')
        if (worldDefs) defsHost.innerHTML = worldDefs.innerHTML
        if (defsHost.childNodes.length > 0) root.appendChild(defsHost)

        const fo = document.createElementNS(NS, 'foreignObject')
        fo.setAttribute('x', String(box.x))
        fo.setAttribute('y', String(box.y))
        fo.setAttribute('width', String(box.width))
        fo.setAttribute('height', String(box.height))
        const clone = pane.cloneNode(true)
        clone.querySelectorAll(sel).forEach((n) => n.remove())
        clone.querySelectorAll('.vue-flow__node').forEach((node) => { node.style.pointerEvents = 'none' })
        const wrap = document.createElement('div')
        wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml')
        wrap.style.cssText = 'width:' + box.width + 'px;height:' + box.height + 'px;overflow:visible;'
        const inner = document.createElement('div')
        const vp = document.querySelector('.vue-flow__viewport')
        const vpStyle = vp ? getComputedStyle(vp) : null
        const t = vpStyle && vpStyle.transform && vpStyle.transform !== 'none' ? vpStyle.transform : ''
        inner.style.cssText = 'transform:' + t + ';transform-origin:0 0;'
        inner.appendChild(clone)
        wrap.appendChild(inner)
        fo.appendChild(wrap)
        const blocksLayer = document.createElementNS(NS, 'g')
        blocksLayer.setAttribute('data-layer', 'blocks')
        blocksLayer.appendChild(fo)
        root.appendChild(blocksLayer)

        const wiresLayer = document.createElementNS(NS, 'g')
        wiresLayer.setAttribute('data-layer', 'wires')
        const worldStyle = getComputedStyle(world)
        const wTransform = worldStyle.transform && worldStyle.transform !== 'none' ? worldStyle.transform : ''
        if (wTransform) wiresLayer.setAttribute('transform', wTransform)
        for (const child of Array.from(world.children)) {
          if (child.tagName.toLowerCase() === 'defs') continue
          if (child.classList && child.classList.contains('hit')) continue
          const c = child.cloneNode(true)
          c.querySelectorAll(sel).forEach((n) => n.remove())
          wiresLayer.appendChild(c)
        }
        root.appendChild(wiresLayer)
        return new XMLSerializer().serializeToString(root)
      })(${JSON.stringify(exportBox)})`,
    )

    const header = '<?xml version="1.0" encoding="UTF-8"?>\n'
    writeFileSync(outPath, header + svg, 'utf8')
    console.log(`OK D5e-pilot export → ${outPath} (${bounds.width.toFixed(0)}×${bounds.height.toFixed(0)} diagram units)`)
  } finally {
    await browser?.close()
    stopPreviewServer(proc)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})