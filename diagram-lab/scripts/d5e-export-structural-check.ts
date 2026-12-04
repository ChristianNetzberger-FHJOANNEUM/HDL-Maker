/**
 * D5e.1 structural SVG validation.
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateExportProjectJson } from '../src/export/d5eExportSemanticValidation'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

const semanticJsonBySvg: Record<string, string> = {
  'a2-bpsk-sender-d5e.svg': 'docs/examples/a2-bpsk-demonstrator-2-sender.diagram.json',
  'a2-bpsk-full-d5e.svg': 'docs/examples/a2-bpsk-demonstrator-2-full.diagram.json',
  'plain-display-text-d5e.svg': 'diagram-lab/fixtures/d5e-fix1/plain-display-text.diagram.json',
  'mixer-times-d5e.svg': 'diagram-lab/fixtures/d5e-fix1/mixer-times.diagram.json',
  'd5e-fix3-artwork-d5e.svg': 'diagram-lab/fixtures/d5e-fix3/artwork-completeness.diagram.json',
}

function checkFile(path: string): void {
  if (!existsSync(path)) throw new Error(`Missing ${path}`)
  const text = readFileSync(path, 'utf8')
  if (text.includes('foreignObject')) throw new Error(`${path}: foreignObject present`)
  if (/<script[\s>]/i.test(text)) throw new Error(`${path}: script present`)
  if (/\bhref\s*=\s*["'](?!#|data:)/i.test(text)) throw new Error(`${path}: external href`)
  if (/url\(\s*["']?(?!data:|#)/i.test(text)) throw new Error(`${path}: external url()`)
  if (!/viewBox="[^"]+"/.test(text)) throw new Error(`${path}: missing viewBox`)
  if (text.includes('class="hit"')) throw new Error(`${path}: editor hit geometry`)
  const base = path.split(/[/\\]/).pop() ?? ''
  const relJson = semanticJsonBySvg[base]
  if (relJson) {
    const jsonPath = join(root, relJson)
    if (existsSync(jsonPath)) {
      const issues = validateExportProjectJson(readFileSync(jsonPath, 'utf8'), text)
      if (issues.length > 0) {
        throw new Error(`${path}: semantic — ${issues.map((i) => i.message).join('; ')}`)
      }
    }
  }
  console.log(`OK structural ${path}`)
}

async function main(): Promise<void> {
  const outDir = join(root, 'diagram-lab/export-artifacts')
  const defaults = [
    join(outDir, 'a2-bpsk-sender-d5e.svg'),
    join(outDir, 'a2-bpsk-full-d5e.svg'),
    join(outDir, 'd5e-fix3-artwork-d5e.svg'),
  ]
  const paths = process.argv.slice(2).map((p) => resolve(p))
  const files = paths.length > 0 ? paths : defaults
  let checked = 0
  for (const file of files) {
    if (!existsSync(file)) {
      console.warn('Skip missing', file)
      continue
    }
    checkFile(file)
    checked += 1
  }
  if (checked === 0) {
    console.error('No SVG files found — run export:d5e first')
    process.exit(1)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})