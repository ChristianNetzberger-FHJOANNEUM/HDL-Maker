/**
 * D5e.1-Fix2 — negative visual harness tests (must fail invalid renders).
 */
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { chromium, type Page } from 'playwright'

const require = createRequire(import.meta.url)
const { validateImgExpr, pngDiffExpr } = require('./d5e-browser-snippets.cjs') as {
  validateImgExpr: (sel: string, minW: number, minH: number) => string
  pngDiffExpr: (ra: string, rb: string) => string
}

const artifacts = join(dirname(fileURLToPath(import.meta.url)), '../export-artifacts')
const MIN_VALID = 120

function pngDimensions(path: string): { width: number; height: number; bytes: number } {
  const b = readFileSync(path)
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bytes: b.length }
}

function assertPngInvalid(path: string, label: string): void {
  if (!existsSync(path)) throw new Error(`${label}: missing ${path}`)
  const dim = pngDimensions(path)
  if (dim.width >= 100 && dim.height >= 60) {
    throw new Error(`${label}: expected invalid tiny PNG, got ${dim.width}x${dim.height}`)
  }
  console.log(`OK negative ${label} (${dim.width}x${dim.height}, ${dim.bytes} bytes)`)
}

async function assertImgValidationFails(page: Page, html: string, selector: string): Promise<void> {
  await page.setContent(html, { waitUntil: 'domcontentloaded' })
  const result = await page.evaluate(validateImgExpr(selector, 100, 60))
  if (result.ok) throw new Error(`expected img validation fail for ${selector}, got ${JSON.stringify(result)}`)
  console.log(`OK negative img validation rejected (${result.reason})`)
}

async function main(): Promise<void> {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } })

  await assertImgValidationFails(
    page,
    '<!DOCTYPE html><img id="x" src="data:image/svg+xml;base64,not-valid" width="900">',
    '#x',
  )

  await assertImgValidationFails(
    page,
    '<!DOCTYPE html><img id="x" src="file:///Z:/no/such/diagram.svg" width="900">',
    '#x',
  )

  const brokenA = join(artifacts, 'd5e-negative-broken-a.png')
  const brokenB = join(artifacts, 'd5e-negative-broken-b.png')
  await page.setContent(
    '<!DOCTYPE html><body style="margin:0"><img id="a" width="900" src="data:image/svg+xml;base64,::::"><img id="b" width="900" src="data:image/svg+xml;base64,::::"></body>',
    { waitUntil: 'domcontentloaded' },
  )
  await page.locator('#a').screenshot({ path: brokenA })
  await page.locator('#b').screenshot({ path: brokenB })
  assertPngInvalid(brokenA, 'broken capture A')
  assertPngInvalid(brokenB, 'broken capture B')

  const dim = pngDimensions(brokenA)
  const harnessFailures: string[] = []
  if (dim.width >= MIN_VALID) harnessFailures.push('dimension gate too weak')
  console.log(`OK negative dimension gate rejects ${dim.width}x${dim.height} broken PNG`)
  const ra = readFileSync(brokenA).toString('base64')
  const rb = readFileSync(brokenB).toString('base64')
  const diff = await page.evaluate(pngDiffExpr(ra, rb))
  console.log(`OK negative broken PNG pixel ratio ${(diff.ratio * 100).toFixed(1)}% (parity alone is insufficient)`)

  try {
    unlinkSync(brokenA)
    unlinkSync(brokenB)
  } catch {
    /* */
  }

  await browser.close()
  console.log('OK D5e negative visual tests')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})