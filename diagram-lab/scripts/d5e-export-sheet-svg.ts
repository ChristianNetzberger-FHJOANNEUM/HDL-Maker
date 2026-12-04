/**
 * D5e.1 CLI — export one project sheet to SVG.
 * Usage: tsx scripts/d5e-export-sheet-svg.ts <project.json> <out.svg> [--document-id=<id>]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { documentById } from '../src/core/component'
import { parseProject, serializeProject } from '../src/core/project'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

function documentIdArg(argv: string[]): string | null {
  for (const token of argv) {
    const m = /^--document-id=(.+)$/.exec(token)
    if (m?.[1]) return m[1]
  }
  return null
}

async function main(): Promise<void> {
  const jsonPath = resolve(process.argv[2] ?? '')
  const outPath = resolve(process.argv[3] ?? '')
  const documentId = documentIdArg(process.argv.slice(4))
  if (!jsonPath || !outPath) {
    console.error('Usage: tsx scripts/d5e-export-sheet-svg.ts <project.json> <out.svg> [--document-id=<id>]')
    process.exit(1)
  }
  if (!existsSync(jsonPath)) {
    console.error('Missing:', jsonPath)
    process.exit(1)
  }
  const before = readFileSync(jsonPath, 'utf8')
  const project = parseProject(before)
  const targetId = documentId ?? project.rootDocumentId
  const doc = documentById(project, targetId)
  if (!doc) {
    console.error(documentId ? `No document ${documentId}` : 'No root document')
    process.exit(1)
  }
  const snapshotBefore = serializeProject(project)
  const result = await exportSheetSvg(doc, project, { padding: 20, background: 'white' })
  const snapshotAfter = serializeProject(project)
  if (snapshotBefore !== snapshotAfter) {
    console.error('Export mutated project JSON')
    process.exit(1)
  }
  writeFileSync(outPath, result.svg, 'utf8')
  for (const item of result.diagnostics) {
    console.warn(`[${item.severity}] ${item.code}: ${item.message}`)
  }
  console.log(
    `OK D5e export ${outPath} document=${targetId} viewBox=${result.viewBox.x} ${result.viewBox.y} ${result.viewBox.width} ${result.viewBox.height}`,
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})