/**
 * D5e.1-Fix2 — visual acceptance. Requires valid decoded images before pixel parity.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnVitePreview, stopPreviewServer, waitForPreviewUrl } from './previewHarness'
import { createRequire } from 'node:module'
import { chromium, type Page } from 'playwright'

const require = createRequire(import.meta.url)
const { startArtifactsServer } = require('./d5e-artifacts-server.cjs') as {
  startArtifactsServer: (dir: string, port: number) => import('node:http').Server
}
const { oversizedPathsExpr, displayTextsExpr, pngDiffExpr, validateImgExpr } = require('./d5e-browser-snippets.cjs') as {
  oversizedPathsExpr: (t: number) => string
  displayTextsExpr: (itemsJson: string) => string
  pngDiffExpr: (ra: string, rb: string) => string
  validateImgExpr: (sel: string, minW: number, minH: number) => string
}

import { documentById } from '../src/core/component'
import { parseProject } from '../src/core/project'
import {
  oversizedPathThreshold,
  validateExportProjectJson,
  validateFix3ArtworkExport,
  type SemanticIssue,
} from '../src/export/d5eExportSemanticValidation'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const repo = join(root, '..')
const artifacts = join(root, 'export-artifacts')
const PORT_EDITOR = 42800 + Math.floor(Math.random() * 400)
const PORT_ARTIFACTS = 43800 + Math.floor(Math.random() * 400)

const MIN_IMG_WIDTH = 120
const MIN_IMG_HEIGHT = 60
const DISPLAY_WIDTH = 900

type ImgValidation = { ok: boolean; reason?: string; naturalWidth?: number; naturalHeight?: number }

type VisualAcceptance = {
  captureCompleted: boolean
  semanticIssues: SemanticIssue[]
  oversizedPaths: { count: number; maxWidth: number; maxHeight: number; threshold: number }
  imageLoads: Record<string, ImgValidation>
  pngFiles: Record<string, { width: number; height: number; bytes: number }>
  embedParity: { differingPixels: number; totalPixels: number; ratio: number } | null
  displayTextsVisible: { id: string; ok: boolean; reason?: string }[]
  passed: boolean
  failures: string[]
}

function staleCapturePaths(): string[] {
  return [
    'd5e-standalone.png',
    'd5e-img-embed.png',
    'd5e-img-http.png',
    'd5e-img-base64.png',
    'd5e-standalone-document.png',
    'd5e-editor-reference.png',
    'd5e-full-standalone.png',
  ].map((n) => join(artifacts, n))
}

function removeStaleCaptures(): void {
  for (const path of staleCapturePaths()) {
    try {
      if (existsSync(path)) unlinkSync(path)
    } catch {
      /* */
    }
  }
}

function pngDimensions(path: string): { width: number; height: number; bytes: number } {
  const b = readFileSync(path)
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bytes: b.length }
}

function assertValidPngFile(path: string, label: string, failures: string[]): void {
  if (!existsSync(path)) {
    failures.push(`${label}: missing PNG ${path}`)
    return
  }
  const dim = pngDimensions(path)
  if (dim.width < MIN_IMG_WIDTH || dim.height < MIN_IMG_HEIGHT) {
    failures.push(`${label}: PNG ${dim.width}×${dim.height} (${dim.bytes} B) — likely broken-image placeholder`)
  }
}

async function validateImg(page: Page, selector: string): Promise<ImgValidation> {
  return page.evaluate(validateImgExpr(selector, MIN_IMG_WIDTH, MIN_IMG_HEIGHT)) as Promise<ImgValidation>
}

async function measureOversizedPaths(page: Page, threshold: number) {
  return page.evaluate(oversizedPathsExpr(threshold))
}

async function checkDisplayTextsInBrowser(page: Page, projectJson: string) {
  const project = parseProject(projectJson)
  const doc = documentById(project, project.rootDocumentId)
  if (!doc) return [{ id: 'root', ok: false, reason: 'no document' }]
  const blocks = doc.blocks.filter((b) => {
    const t = typeof b.displayText === 'string' ? b.displayText.trim() : ''
    return t && b.showDisplayText !== false
  })
  const itemsJson = JSON.stringify(
    blocks.map((b) => ({
      id: b.id,
      text: b.displayText ?? '',
      format: b.textFormat === 'latex' ? 'latex' : b.textFormat === 'markdown' ? 'markdown' : 'plain',
    })),
  )
  return page.evaluate(displayTextsExpr(itemsJson))
}

async function runSenderVisualAcceptance(): Promise<VisualAcceptance> {
  const failures: string[] = []
  const senderSvg = join(artifacts, 'a2-bpsk-sender-d5e.svg')
  const senderSvgName = 'a2-bpsk-sender-d5e.svg'
  const senderJson = readFileSync(join(repo, 'docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json'), 'utf8')
  const svgText = readFileSync(senderSvg, 'utf8')
  const semanticIssues = validateExportProjectJson(senderJson, svgText)
  const imageLoads: Record<string, ImgValidation> = {}
  const pngFiles: Record<string, { width: number; height: number; bytes: number }> = {}

  removeStaleCaptures()

  const artifactsPort = PORT_ARTIFACTS
  const httpServer = startArtifactsServer(artifacts, artifactsPort)
  const httpSvgUrl = `http://127.0.0.1:${artifactsPort}/${senderSvgName}`

  const browser = await chromium.launch()
  const fileUrl = `file:///${senderSvg.replace(/\\/g, '/')}`

  const pageDoc = await browser.newPage({ viewport: { width: 1200, height: 820 } })
  await pageDoc.goto(fileUrl, { waitUntil: 'domcontentloaded' })
  await pageDoc.locator('svg').first().screenshot({ path: join(artifacts, 'd5e-standalone-document.png') })

  const b64 = Buffer.from(svgText, 'utf8').toString('base64')
  const dataSvgUri = `data:image/svg+xml;base64,${b64}`

  const pageHttp = await browser.newPage({ viewport: { width: 1200, height: 820 } })
  await pageHttp.setContent(
    `<!DOCTYPE html><html><body style="margin:0;background:#fff"><img id="httpImg" width="${DISPLAY_WIDTH}" alt="diagram" src="${httpSvgUrl}"/></body></html>`,
    { waitUntil: 'domcontentloaded' },
  )
  imageLoads.httpImg = await validateImg(pageHttp, '#httpImg')
  if (!imageLoads.httpImg.ok) failures.push(`HTTP <img>: ${imageLoads.httpImg.reason}`)
  await pageHttp.locator('#httpImg').screenshot({ path: join(artifacts, 'd5e-img-http.png') })

  const pageB64 = await browser.newPage({ viewport: { width: 1200, height: 820 } })
  await pageB64.setContent(
    `<!DOCTYPE html><html><body style="margin:0;background:#fff"><img id="b64Img" width="${DISPLAY_WIDTH}" alt="diagram" src="${dataSvgUri}"/></body></html>`,
    { waitUntil: 'domcontentloaded' },
  )
  imageLoads.base64Img = await validateImg(pageB64, '#b64Img')
  if (!imageLoads.base64Img.ok) failures.push(`Base64 <img>: ${imageLoads.base64Img.reason}`)
  await pageB64.locator('#b64Img').screenshot({ path: join(artifacts, 'd5e-img-base64.png') })

  const project = parseProject(senderJson)
  const doc = documentById(project, project.rootDocumentId)!
  const threshold = Math.min(oversizedPathThreshold(doc), 160)
  const pageDom = await browser.newPage()
  await pageDom.goto(fileUrl, { waitUntil: 'domcontentloaded' })
  const displayTextsVisible = await checkDisplayTextsInBrowser(pageDom, senderJson)
  const oversized = await measureOversizedPaths(pageDom, threshold)
  await pageDom.close()

  let proc = spawnVitePreview(root, PORT_EDITOR)
  await waitForPreviewUrl(proc, PORT_EDITOR)
  const page3 = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page3.goto(`http://127.0.0.1:${PORT_EDITOR}/?benchmark&c2e=driver`, { waitUntil: 'networkidle' })
  await page3.waitForFunction(() => document.body.dataset.c2eDriver === 'ready', undefined, { timeout: 120_000 })
  await page3.evaluate(() => window.__C2E_DRIVER__!.setSidePanelsOpen(false))
  await page3.evaluate((j) => window.__C2E_DRIVER__!.openProjectJson(j), senderJson)
  await page3.evaluate(async () => {
    await window.__C2E_DRIVER__!.settle(6)
  })
  const editorStage = page3.locator('.diagram-stage svg.world, .vue-flow__viewport').first()
  if ((await editorStage.count()) > 0) {
    await editorStage.screenshot({ path: join(artifacts, 'd5e-editor-reference.png') })
  } else {
    await page3.screenshot({ path: join(artifacts, 'd5e-editor-reference.png') })
  }

  let embedParity: VisualAcceptance['embedParity'] = null
  if (imageLoads.httpImg.ok && imageLoads.base64Img.ok) {
    try {
      const cmpPage = await browser.newPage()
      embedParity = await cmpPage.evaluate(
        pngDiffExpr(
          readFileSync(join(artifacts, 'd5e-img-http.png')).toString('base64'),
          readFileSync(join(artifacts, 'd5e-img-base64.png')).toString('base64'),
        ),
      )
      await cmpPage.close()
      if (embedParity && embedParity.ratio > 0.06) {
        failures.push(`HTTP vs base64 <img> differ ${(embedParity.ratio * 100).toFixed(1)}% pixels (max 6%)`)
      }
    } catch (e) {
      failures.push(`embed parity: ${e instanceof Error ? e.message : String(e)}`)
    }
  } else {
    failures.push('embed parity skipped: invalid image load')
  }

  await browser.close()
  stopPreviewServer(proc)
  httpServer.close()

  for (const [key, path] of [
    ['standaloneDocument', join(artifacts, 'd5e-standalone-document.png')],
    ['imgHttp', join(artifacts, 'd5e-img-http.png')],
    ['imgBase64', join(artifacts, 'd5e-img-base64.png')],
    ['editorReference', join(artifacts, 'd5e-editor-reference.png')],
  ]) {
    if (existsSync(path)) pngFiles[key] = pngDimensions(path)
    if (key !== 'editorReference') assertValidPngFile(path, key, failures)
  }

  if (semanticIssues.length > 0) failures.push(`semantic: ${semanticIssues.map((i) => i.message).join('; ')}`)
  if (oversized.count > 0) {
    failures.push(
      `oversized MathJax paths: ${oversized.count} (max ${oversized.maxWidth.toFixed(1)}×${oversized.maxHeight.toFixed(1)}, threshold ${threshold})`,
    )
  }
  for (const row of displayTextsVisible) {
    if (!row.ok) failures.push(`display ${row.id}: ${row.reason}`)
  }

  return {
    captureCompleted: true,
    semanticIssues,
    oversizedPaths: { ...oversized, threshold },
    imageLoads,
    pngFiles,
    embedParity,
    displayTextsVisible,
    passed: failures.length === 0,
    failures,
  }
}

async function main(): Promise<void> {
  mkdirSync(artifacts, { recursive: true })
  const senderSvg = join(artifacts, 'a2-bpsk-sender-d5e.svg')
  if (!existsSync(senderSvg)) throw new Error(`Missing ${senderSvg} — run export first`)

  const acceptance = await runSenderVisualAcceptance()

  const fullSvg = join(artifacts, 'a2-bpsk-full-d5e.svg')
  let fullSemantic: SemanticIssue[] = []
  if (existsSync(fullSvg)) {
    const fullJson = readFileSync(join(repo, 'docs/examples/a2-bpsk-demonstrator-2-full.diagram.json'), 'utf8')
    fullSemantic = validateExportProjectJson(fullJson, readFileSync(fullSvg, 'utf8'))
    if (fullSemantic.length > 0) {
      acceptance.failures.push(`full semantic: ${fullSemantic.map((i) => i.message).join('; ')}`)
      acceptance.passed = false
    }
    const browser = await chromium.launch()
    const p = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await p.goto(`file:///${fullSvg.replace(/\\/g, '/')}`, { waitUntil: 'domcontentloaded' })
    const fdoc = documentById(parseProject(fullJson), parseProject(fullJson).rootDocumentId)!
    const oversized = await measureOversizedPaths(p, Math.min(oversizedPathThreshold(fdoc), 160))
    await p.locator('svg').first().screenshot({ path: join(artifacts, 'd5e-full-standalone.png') })
    await browser.close()
    const fullPng = join(artifacts, 'd5e-full-standalone.png')
    assertValidPngFile(fullPng, 'fullStandalone', acceptance.failures)
    if (oversized.count > 0) {
      acceptance.failures.push(`full oversized paths: ${oversized.count}`)
      acceptance.passed = false
    }
    acceptance.pngFiles.fullStandalone = pngDimensions(fullPng)
  }

  const fix3Svg = join(artifacts, 'd5e-fix3-artwork-d5e.svg')
  const fix3Json = join(repo, 'diagram-lab/fixtures/d5e-fix3/artwork-completeness.diagram.json')
  let fix3Semantic: SemanticIssue[] = []
  if (existsSync(fix3Svg) && existsSync(fix3Json)) {
    const fix3Text = readFileSync(fix3Svg, 'utf8')
    fix3Semantic = [
      ...validateExportProjectJson(readFileSync(fix3Json, 'utf8'), fix3Text),
      ...validateFix3ArtworkExport(fix3Text),
    ]
    if (fix3Semantic.length > 0) {
      acceptance.failures.push(`fix3 semantic: ${fix3Semantic.map((i) => i.message).join('; ')}`)
      acceptance.passed = false
    }
    const fix3Port = 44800 + Math.floor(Math.random() * 400)
    const fix3Server = startArtifactsServer(artifacts, fix3Port)
  const fix3HttpUrl = `http://127.0.0.1:${fix3Port}/d5e-fix3-artwork-d5e.svg`
    const browser2 = await chromium.launch()
    const fix3File = `file:///${fix3Svg.replace(/\\/g, '/')}`
    const pFix3 = await browser2.newPage({ viewport: { width: 1200, height: 820 } })
    await pFix3.goto(fix3File, { waitUntil: 'domcontentloaded' })
    await pFix3.locator('svg').first().screenshot({ path: join(artifacts, 'd5e-fix3-standalone.png') })
    const pFix3Http = await browser2.newPage({ viewport: { width: 1200, height: 820 } })
    await pFix3Http.setContent(
      `<!DOCTYPE html><html><body style="margin:0;background:#fff"><img id="fix3Http" width="${DISPLAY_WIDTH}" src="${fix3HttpUrl}"/></body></html>`,
      { waitUntil: 'domcontentloaded' },
    )
    const fix3HttpVal = await validateImg(pFix3Http, '#fix3Http')
    if (!fix3HttpVal.ok) acceptance.failures.push(`fix3 HTTP: ${fix3HttpVal.reason}`)
    await pFix3Http.locator('#fix3Http').screenshot({ path: join(artifacts, 'd5e-fix3-img-http.png') })
    const fix3B64 = Buffer.from(fix3Text, 'utf8').toString('base64')
    const pFix3B64 = await browser2.newPage({ viewport: { width: 1200, height: 820 } })
    await pFix3B64.setContent(
      `<!DOCTYPE html><html><body style="margin:0;background:#fff"><img id="fix3B64" width="${DISPLAY_WIDTH}" src="data:image/svg+xml;base64,${fix3B64}"/></body></html>`,
      { waitUntil: 'domcontentloaded' },
    )
    const fix3B64Val = await validateImg(pFix3B64, '#fix3B64')
    if (!fix3B64Val.ok) acceptance.failures.push(`fix3 base64: ${fix3B64Val.reason}`)
    await pFix3B64.locator('#fix3B64').screenshot({ path: join(artifacts, 'd5e-fix3-img-base64.png') })
    await browser2.close()
    fix3Server.close()
    assertValidPngFile(join(artifacts, 'd5e-fix3-standalone.png'), 'fix3Standalone', acceptance.failures)
    assertValidPngFile(join(artifacts, 'd5e-fix3-img-http.png'), 'fix3Http', acceptance.failures)
    assertValidPngFile(join(artifacts, 'd5e-fix3-img-base64.png'), 'fix3Base64', acceptance.failures)
    acceptance.pngFiles.fix3Standalone = pngDimensions(join(artifacts, 'd5e-fix3-standalone.png'))
    if (acceptance.failures.length > 0) acceptance.passed = false
  }

  const report = {
    note: 'captureCompleted does not imply PASS — acceptance.passed requires valid image decode and PNG dimensions',
    acceptance,
    fullSemantic,
    fix3Semantic,
    artifacts,
    svgSourceMtime: statSync(senderSvg).mtimeMs,
  }
  writeFileSync(join(artifacts, 'd5e-visual-report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))

  if (!acceptance.passed) {
    console.error('FAIL D5e visual acceptance')
    process.exit(1)
  }
  console.log('PASS D5e visual acceptance')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})