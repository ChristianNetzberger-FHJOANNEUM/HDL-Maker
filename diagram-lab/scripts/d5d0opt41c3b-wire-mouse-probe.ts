/** One-off: real mouse wire click probe (investigation). */
import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = process.env.DIAGRAM_LAB_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.AUDIT_PREVIEW_PORT ?? 4174)
const MY_TEST2 = process.env.MY_TEST2_JSON ?? 'C:\\Users\\net\\Downloads\\my-test2.json'

async function wait(proc: ChildProcess) {
  for (let i = 0; i < 120; i += 1) {
    if (proc.exitCode !== null) throw new Error('preview died')
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/`, { signal: AbortSignal.timeout(1200) })
      if (r.ok) return
    } catch {
      /* */
    }
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error('timeout')
}

async function main() {
  const proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
    cwd: ROOT,
    shell: true,
    stdio: 'pipe',
  })
  await wait(proc)
  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${PORT}/?benchmark&c2e=driver`)
  await page.waitForFunction(() => document.body.dataset.c2eDriver === 'ready')
  await page.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), readFileSync(MY_TEST2, 'utf8'))
  await page.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(3)
  })
  await page.locator('[data-tool-id="wire"]').click()
  const before = await page.evaluate(() => ({
    segs: Object.keys(JSON.parse(window.__C2E_DRIVER__!.geometryDigest()).segmentPoints).length,
    wires: document.querySelectorAll('svg.world polyline.wire').length,
    scoped: window.__C2E_DRIVER__!.scopedPresentationActive(),
  }))
  const client = await page.evaluate(() => {
    const digest = JSON.parse(window.__C2E_DRIVER__!.geometryDigest())
    const id = Object.keys(digest.blockPositions)[0]!
    const b = digest.blockPositions[id]!
    const el = document.querySelector(`[data-id="${id}"]`) as HTMLElement | null
    const w = el?.getBoundingClientRect().width ?? 60
    const h = el?.getBoundingClientRect().height ?? 70
    const world = { x: b.x + w, y: b.y + h / 2 }
    const client = window.__C2E_DRIVER__!.worldToClient(world.x, world.y)
    const target = client ? document.elementFromPoint(client.x, client.y)?.tagName ?? null : null
    return { world, client, target, svgWorld: Boolean(document.querySelector('svg.world')) }
  })
  if (!client.client) throw new Error('worldToClient failed')
  await page.mouse.click(client.client.x, client.client.y)
  await page.evaluate(async () => window.__C2E_DRIVER__!.settle(2))
  const afterClick1 = await page.evaluate(() => ({
    status: document.querySelector('.status')?.textContent ?? '',
    preview: Boolean(document.querySelector('svg.world polyline.preview')),
    segs: Object.keys(JSON.parse(window.__C2E_DRIVER__!.geometryDigest()).segmentPoints).length,
  }))
  console.log(JSON.stringify({ build: ROOT, before, client, afterClick1, errors }, null, 2))
  proc.kill()
  await browser.close()
}

void main().catch((e) => {
  console.error(e)
  process.exit(1)
})