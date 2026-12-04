import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseDocument } from '../src/core/document'
import { auditAssets } from '../src/core/assets'

const path = process.argv[2] ?? 'C:/Users/net/Downloads/prj_test4.json'
const doc = parseDocument(readFileSync(path, 'utf8'))
const audited = auditAssets(doc.assets ?? [])
const badSym = doc.blocks.filter((b) => b.symbolId && !doc.symbols.find((s) => s.id === b.symbolId))
const lines = [
  `id=${doc.id}`,
  `blocks=${doc.blocks.length} symbols=${doc.symbols.length} assets=${doc.assets.length}`,
  `groups=${doc.groups.length} strokes=${doc.strokes.length} locked=${doc.blocks.filter((b) => b.locked).length}`,
  `decorative=${doc.blocks.filter((b) => b.diagramRole === 'decorative').length}`,
  `badSym=${badSym.length}`,
  `audit=${audited.ok ? 'ok' : audited.message}`,
  `maxName=${Math.max(0, ...doc.blocks.map((b) => b.name?.length ?? 0))}`,
]
const out = join(dirname(fileURLToPath(import.meta.url)), '../export-artifacts/prj-test4-analysis.txt')
writeFileSync(out, lines.join('\n'), 'utf8')
console.log(lines.join('\n'))