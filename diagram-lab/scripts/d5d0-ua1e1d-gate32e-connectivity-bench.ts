/**
 * UA1e.1d Gate 32e — connectivity + closure on wired G1/G2 fixture (preview / driver).
 */

import type { ChildProcess } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer } from './previewHarness'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'
import { structuralConnectivityDigest } from './lib/ua1e1dConnectivityDigest'
import { documentById } from '../src/core/component'
import { parseProject } from '../src/core/project'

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

function digestFromJson(json: string): string {
  const project = parseProject(json)
  const root = documentById(project, project.rootDocumentId)
  if (!root) throw new Error('missing root')
  return structuralConnectivityDigest(root)
}

async function readBenchDigest(page: import('playwright').Page): Promise<string> {
  return page.evaluate(() => window.__C2E_DRIVER__!.structuralConnectivityDigest())
}

async function selectHeterogeneousWired(page: import('playwright').Page): Promise<void> {
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.applyMarqueeWorldBox({ x1: 24, y1: 24, x2: 860, y2: 640 }, {})
  })
  await page.waitForTimeout(120)
}

async function main(): Promise<void> {
  const issues: string[] = []
  let proc: ChildProcess | null = null
  let browser: Awaited<ReturnType<(typeof import('playwright'))['chromium']['launch']>> | null = null
  try {
    const foundation = buildUa1e1dConnectivityFoundation()
    const baselineDigest = digestFromJson(foundation.json)
    const { chromium } = await import('playwright')
    proc = spawnVitePreview(ROOT, PORT)
    await waitForPreview(proc)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
    await page.evaluate(async (j) => window.__C2E_DRIVER__!.openProjectJson(j), foundation.json)
    await page.waitForTimeout(40)

    await selectHeterogeneousWired(page)
    const selKinds = await page.evaluate(() => {
      const kinds = new Set(window.__C2E_DRIVER__!.getCanonicalSelectionRefs().map((r) => r.kind))
      return { count: kinds.size, n: window.__C2E_DRIVER__!.getCanonicalSelectionRefs().length }
    })
    if (selKinds.count < 2 || selKinds.n < 3) {
      issues.push(`32e: need mixed selection kinds=${selKinds.count} n=${selKinds.n}`)
    }

    const digest0 = await readBenchDigest(page)
    if (digest0 !== baselineDigest) issues.push('32e: initial digest mismatch fixture')

    const past0 = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    await page.evaluate(() => window.__C2E_DRIVER__!.benchCopySelection())
    const digestAfterCopy = await readBenchDigest(page)
    const pastAfterCopy = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (digestAfterCopy !== digest0) issues.push('32e: copy mutated connectivity')
    if (pastAfterCopy !== past0) issues.push('32e: copy added history')
    if (!(await page.evaluate(() => window.__C2E_DRIVER__!.inMemoryClipboardDigest()))) {
      issues.push('32e: copy empty clip')
    }

    const idsBeforeDup = await page.evaluate(() =>
      window.__C2E_DRIVER__!.getDoc().blocks.map((b) => b.id).sort().join(','),
    )
    await page.evaluate(() => window.__C2E_DRIVER__!.benchDuplicateSelection())
    const idsAfterDup = await page.evaluate(() =>
      window.__C2E_DRIVER__!.getDoc().blocks.map((b) => b.id).sort().join(','),
    )
    if (idsBeforeDup === idsAfterDup) issues.push('32e: duplicate did not add blocks')
    const digestAfterDup = await readBenchDigest(page)
    if (digestAfterDup === digest0) issues.push('32e: duplicate did not change topology')

    const crossOk = await page.evaluate(
      ({ wiredIds }) => {
        const doc = window.__C2E_DRIVER__!.getDoc()
        const wired = new Set(wiredIds)
        const newBlocks = doc.blocks.filter((b) => !wired.has(b.id) && (b.name === 'W1' || b.name === 'W2')).map((b) => b.id)
        const newPorts = new Set(
          doc.ports.filter((p) => newBlocks.includes(p.blockId)).map((p) => p.id),
        )
        const oldPorts = new Set(
          doc.ports.filter((p) => wired.has(p.blockId)).map((p) => p.id),
        )
        for (const seg of doc.segments) {
          if (seg.start.kind !== 'port' || seg.end.kind !== 'port') continue
          const a = oldPorts.has(seg.start.portId) && newPorts.has(seg.end.portId)
          const b = newPorts.has(seg.start.portId) && oldPorts.has(seg.end.portId)
          if (a || b) return false
        }
        return newPorts.size > 0
      },
      { wiredIds: foundation.wiredBlockIds },
    )
    if (!crossOk) issues.push('32e: cross-wire between original and duplicate ports')

    const extUnchanged = await page.evaluate(() => {
      const sheet = window.__C2E_DRIVER__!.getDoc()
      return sheet.segments.some((s) => s.id === 'seg_ext')
    })
    if (!extUnchanged) issues.push('32e: external seg_ext missing after duplicate')

    const pastAfterDup = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastAfterDup !== past0 + 1) issues.push(`32e: duplicate history expected ${past0 + 1} got ${pastAfterDup}`)

    await page.evaluate(() => window.__C2E_DRIVER__!.benchDeleteSelection())
    const pastAfterDel = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastAfterDel !== pastAfterDup + 1) issues.push('32e: delete must add one history step')

    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    const digestAfterUndo = await readBenchDigest(page)
    if (digestAfterUndo !== digestAfterDup) issues.push('32e: undo after delete did not restore duplicate-era topology')

    await page.evaluate(() => window.__C2E_DRIVER__!.undo())
    const digestBack = await readBenchDigest(page)
    if (digestBack !== digest0) issues.push('32e: second undo did not restore baseline topology')
    const pastBack = await page.evaluate(() => window.__C2E_DRIVER__!.historyPast())
    if (pastBack !== past0) issues.push('32e: undo stack depth wrong after full undo')

  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error))
  } finally {
    if (browser) await browser.close()
    if (proc) stopPreviewServer(proc)
  }
  if (issues.length) {
    console.error('d5d0-ua1e1d-gate32e-connectivity-bench: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1d-gate32e-connectivity-bench: PASS')
}

main()