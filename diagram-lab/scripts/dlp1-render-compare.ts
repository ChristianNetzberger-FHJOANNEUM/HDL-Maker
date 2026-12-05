import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const svg = `file:///${join(root, '_PLD/RTC-Pilot/diagrams/bpsk-sender.svg').replace(/\\/g, '/')}`
const html = `file:///${join(root, '_PLD/RTC-Pilot/dist/diagram-demo.html').replace(/\\/g, '/')}`
const outDir = join(root, '_PLD/RTC-Pilot/diagrams')

async function main(): Promise<void> {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  await page.goto(svg, { waitUntil: 'load' })
  const standalone = await page.evaluate(() => {
    const fo = document.querySelector('foreignObject')
    const foRect = fo?.getBoundingClientRect()
    const blockDiv = document.querySelector('.block.symbol')
    const blockRect = blockDiv?.getBoundingClientRect()
    const wires = document.querySelectorAll('polyline.wire')
    const wireStroke = wires[0] ? getComputedStyle(wires[0]).stroke : null
    return {
      foreignObjectClientW: foRect?.width ?? 0,
      foreignObjectClientH: foRect?.height ?? 0,
      blockClientW: blockRect?.width ?? 0,
      blockVisible: blockRect ? blockRect.width > 0 && blockRect.height > 0 : false,
      vueFlowNodes: document.querySelectorAll('.vue-flow__node').length,
      symbolNodes: document.querySelectorAll('.symbol-node').length,
      wirePolylines: wires.length,
      wireComputedStroke: wireStroke,
      polylineHasStrokeAttr: wires[0]?.getAttribute('stroke'),
    }
  })
  await page.screenshot({ path: join(outDir, 'dlp1-compare-standalone-svg.png') })

  const page2 = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  const svgBytes = readFileSync(join(root, '_PLD/RTC-Pilot/diagrams/bpsk-sender.svg'))
  const dataUri = `data:image/svg+xml;base64,${svgBytes.toString('base64')}`
  const htmlWrap = `<!DOCTYPE html><html><body style="margin:0;background:#fff"><img id="fig" src="${dataUri}" style="width:100%;max-width:900px" /></body></html>`
  await page2.setContent(htmlWrap, { waitUntil: 'load' })
  const asImgTag = await page2.evaluate(() => {
    const img = document.querySelector('img')
    const r = img?.getBoundingClientRect()
    return {
      imgW: r?.width ?? 0,
      imgH: r?.height ?? 0,
      vueFlowNodes: document.querySelectorAll('.vue-flow__node').length,
      symbolNodes: document.querySelectorAll('.symbol-node').length,
      foreignObjectCount: document.querySelectorAll('foreignObject').length,
    }
  })
  await page2.screenshot({ path: join(outDir, 'dlp1-compare-img-wrapper.png') })

  const page3 = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  await page3.goto(html, { waitUntil: 'networkidle' })
  const quarto = await page3.evaluate(() => {
    const img = document.querySelector('#quarto-document-content figure img, #quarto-document-content img')
    const r = img?.getBoundingClientRect()
    return {
      imgW: r?.width ?? 0,
      imgH: r?.height ?? 0,
      vueFlowNodes: document.querySelectorAll('.vue-flow__node').length,
      symbolNodes: document.querySelectorAll('.symbol-node').length,
    }
  })
  await page3.screenshot({ path: join(outDir, 'dlp1-compare-quarto.png') })

  const report = { standalone, asImgTag, quarto }
  writeFileSync(join(outDir, 'dlp1-render-compare.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})