/**
 * UA1e.1e P4 Fix-1 — visible geometry + selection chrome on `/` (F1-a1…a5).
 */

import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'
import {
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

async function shiftDragFrom(
  page: import('playwright').Page,
  x: number,
  y: number,
  dx: number,
  dy: number,
): Promise<void> {
  await page.keyboard.down('Shift')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 16 })
  await page.mouse.up()
  await page.keyboard.up('Shift')
  await settle(page, 450)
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
    await page.goto(entry.endsWith('/') ? entry : `${entry}/`, { waitUntil: 'networkidle' })
    if (!usePreview) await settle(page, 300)

    const foundation = buildUa1e1dConnectivityFoundation()
    await loadProject(page, foundation.json, 'ua1e1e-p4f1-')
    await ensureSelectTool(page)
    await openProps(page)
    await page.locator('.stage').focus().catch(() => {})

    // F1-a1 — left cluster (block + path + stroke), large spatial duplicate
    await stageMarquee(page, { x: 24, y: 72 }, { x: 360, y: 520 })
    const sigBefore = await readSelectionSignature(page)
    if (!sigBefore.includes('graphicPath:') || !sigBefore.includes('stroke:') || !sigBefore.includes('block:')) {
      issues.push(`F1-a1: left mixed selection incomplete (${sigBefore})`)
    }
    const pathSrcId = sigBefore.split(',').find((p) => p.startsWith('graphicPath:'))?.slice('graphicPath:'.length)
    const strokeSrcId = sigBefore.split(',').find((p) => p.startsWith('stroke:'))?.slice('stroke:'.length)
    const blockSrcId = sigBefore.split(',').find((p) => p.startsWith('block:'))?.slice('block:'.length)
    if (!pathSrcId || !strokeSrcId || !blockSrcId) {
      issues.push(`F1-a1: could not parse source ids (${sigBefore})`)
    }

    const beforeGeom = await page.evaluate(`(() => {
      function centerPath(id) {
        const el = document.querySelector('[data-graphic-path-id=\"' + id + '\"].graphic-path')
        const raw = el && el.getAttribute('points')
        if (!raw) return null
        const pts = raw.trim().split(/\\s+/).map(function (pair) {
          const parts = pair.split(',')
          return { x: Number(parts[0]), y: Number(parts[1]) }
        })
        var sx = 0, sy = 0
        for (var i = 0; i < pts.length; i++) { sx += pts[i].x; sy += pts[i].y }
        return { x: sx / pts.length, y: sy / pts.length }
      }
      function centerStroke(id) {
        const el = document.querySelector('path.ink[data-stroke-id=\"' + id + '\"]')
        if (!el) return null
        const box = el.getBBox()
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }
      const stage = document.querySelector('.stage')
      const sbox = stage && stage.getBoundingClientRect()
      function blockCenterClient(id) {
        const node = document.querySelector('.vue-flow__node[data-id=\"' + id + '\"] .block')
        if (!node || !sbox) return null
        const box = node.getBoundingClientRect()
        return { x: box.x + box.width / 2 - sbox.x, y: box.y + box.height / 2 - sbox.y }
      }
      return {
        path: centerPath(${JSON.stringify(pathSrcId ?? foundation.graphicPathId)}),
        stroke: centerStroke(${JSON.stringify(strokeSrcId ?? foundation.strokeId)}),
        block: blockCenterClient(${JSON.stringify(blockSrcId ?? foundation.w1BlockId)}),
      }
    })()`)

    const pathHit = await graphicPathHitCenter(page, 0)
    const dragDx = 128
    const dragDy = 84
    await shiftDragFrom(page, pathHit.x, pathHit.y, dragDx, dragDy)

    const sigAfter = await readSelectionSignature(page)
    const beforeSet = new Set(sigBefore.split(',').filter(Boolean))
    const pathCopyId = sigAfter
      .split(',')
      .find((p) => p.startsWith('graphicPath:') && !beforeSet.has(p))
      ?.slice('graphicPath:'.length)
    const strokeCopyId = sigAfter
      .split(',')
      .find((p) => p.startsWith('stroke:') && !beforeSet.has(p))
      ?.slice('stroke:'.length)
    const blockCopyId = sigAfter
      .split(',')
      .find((p) => p.startsWith('block:') && !beforeSet.has(p))
      ?.slice('block:'.length)
    if (!pathCopyId || !strokeCopyId || !blockCopyId) {
      issues.push(`F1-a1: copy ids missing after duplicate (${sigAfter})`)
    } else {
      const geom = await page.evaluate(
        `((pathCopyId, strokeCopyId, blockCopyId, beforeGeom) => {
          function pathCenter(id) {
            const el = document.querySelector('[data-graphic-path-id=\"' + id + '\"].graphic-path')
            const raw = el && el.getAttribute('points')
            if (!raw) return null
            const pts = raw.trim().split(/\\s+/).map(function (pair) {
              const parts = pair.split(',')
              return { x: Number(parts[0]), y: Number(parts[1]) }
            })
            var sx = 0, sy = 0
            for (var i = 0; i < pts.length; i++) { sx += pts[i].x; sy += pts[i].y }
            return { x: sx / pts.length, y: sy / pts.length }
          }
          function strokeCenter(id) {
            const el = document.querySelector('path.ink[data-stroke-id=\"' + id + '\"]')
            if (!el) return null
            const box = el.getBBox()
            return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
          }
          function chrome(kind, id) {
            var sel = kind === 'path'
              ? '[data-graphic-path-selection-chrome][data-graphic-path-id=\"' + id + '\"] rect'
              : '[data-stroke-selection-chrome][data-stroke-id=\"' + id + '\"] rect'
            const rect = document.querySelector(sel)
            if (!rect) return null
            const x = Number(rect.getAttribute('x'))
            const y = Number(rect.getAttribute('y'))
            const w = Number(rect.getAttribute('width'))
            const h = Number(rect.getAttribute('height'))
            return { x: x + w / 2, y: y + h / 2 }
          }
          const pVis = pathCenter(pathCopyId)
          const sVis = strokeCenter(strokeCopyId)
          const pChrome = chrome('path', pathCopyId)
          const sChrome = chrome('stroke', strokeCopyId)
          const pathDelta = beforeGeom.path && pVis ? { dx: pVis.x - beforeGeom.path.x, dy: pVis.y - beforeGeom.path.y } : null
          const strokeDelta = beforeGeom.stroke && sVis ? { dx: sVis.x - beforeGeom.stroke.x, dy: sVis.y - beforeGeom.stroke.y } : null
          var blockDelta = null
          const node = document.querySelector('.vue-flow__node[data-id=\"' + blockCopyId + '\"] .block')
          if (node) {
            const box = node.getBoundingClientRect()
            const stage = document.querySelector('.stage')
            const sbox = stage && stage.getBoundingClientRect()
            if (sbox) {
              const cx = box.x + box.width / 2 - sbox.x
              const cy = box.y + box.height / 2 - sbox.y
              blockDelta = beforeGeom.block ? { dx: cx - beforeGeom.block.x, dy: cy - beforeGeom.block.y } : null
            }
          }
          return { pVis, sVis, pChrome, sChrome, pathDelta, strokeDelta, blockDelta }
        })(${JSON.stringify(pathCopyId)}, ${JSON.stringify(strokeCopyId)}, ${JSON.stringify(blockCopyId)}, ${JSON.stringify(beforeGeom)})`,
      )

      const tol = 6
      if (!geom.pathDelta || Math.hypot(geom.pathDelta.dx, geom.pathDelta.dy) < 20) {
        issues.push(`F1-a3: path copy did not move visibly (${JSON.stringify(geom.pathDelta)})`)
      }
      if (!geom.strokeDelta || Math.hypot(geom.strokeDelta.dx, geom.strokeDelta.dy) < 20) {
        issues.push(`F1-a3: stroke copy did not move visibly (${JSON.stringify(geom.strokeDelta)})`)
      }
      if (geom.pathDelta && geom.strokeDelta) {
        const minMag = Math.min(
          Math.hypot(geom.pathDelta.dx, geom.pathDelta.dy),
          Math.hypot(geom.strokeDelta.dx, geom.strokeDelta.dy),
        )
        const maxMag = Math.max(
          Math.hypot(geom.pathDelta.dx, geom.pathDelta.dy),
          Math.hypot(geom.strokeDelta.dx, geom.strokeDelta.dy),
        )
        if (maxMag > 0 && minMag / maxMag < 0.55) {
          issues.push(
            `F1-a2: path vs stroke move magnitude diverges path=${JSON.stringify(geom.pathDelta)} stroke=${JSON.stringify(geom.strokeDelta)}`,
          )
        }
      }
      if (geom.pVis && geom.pChrome) {
        if (Math.abs(geom.pVis.x - geom.pChrome.x) > tol || Math.abs(geom.pVis.y - geom.pChrome.y) > tol) {
          issues.push('F1-a4: graphic path chrome vs visible geometry mismatch')
        }
      }
      if (geom.sVis && geom.sChrome) {
        const strokeChromeTol = 24
        if (
          Math.abs(geom.sVis.x - geom.sChrome.x) > strokeChromeTol ||
          Math.abs(geom.sVis.y - geom.sChrome.y) > strokeChromeTol
        ) {
          issues.push(
            `F1-a4: stroke chrome vs visible geometry mismatch (${JSON.stringify({ vis: geom.sVis, chrome: geom.sChrome })})`,
          )
        }
      }

      // F1-a5 — hit target at visible geometry (graphic path hit center exists at copy)
      const hitIdx = await page.evaluate((copyPathId) => {
        const hits = [...document.querySelectorAll<SVGGeometryElement>('polyline.graphic-path-hit, polygon.graphic-path-hit')]
        return hits.findIndex((el) => {
          const vis = document.querySelector(`[data-graphic-path-id="${copyPathId}"]`)
          return vis && el.getAttribute('points') === vis.getAttribute('points')
        })
      }, pathCopyId)
      if (hitIdx < 0) issues.push('F1-a5: graphic-path hit geometry missing for copy')
    }

    mkdirSync(join(ROOT, 'export-artifacts'), { recursive: true })
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error(`d5d0-ua1e1e-p4-fix1-user-path: FAIL (${usePreview ? 'preview' : 'dev'} ${entry})`)
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log(`d5d0-ua1e1e-p4-fix1-user-path: PASS (${usePreview ? 'preview' : 'dev'} ${entry})`)
}

main()