import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { documentById } from '../src/core/component'
import { serializeProject } from '../src/core/project'
import { buildUa1aArtworkReferenceProject } from '../src/export/ua1aArtworkReferenceFixture'
import { exportSheetSvg } from '../src/export/sheetSvgExport'

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = join(repo, 'diagram-lab/fixtures/artwork-reference')
const artifactDir = join(repo, 'diagram-lab/export-artifacts')
mkdirSync(outDir, { recursive: true })
mkdirSync(artifactDir, { recursive: true })
const project = buildUa1aArtworkReferenceProject()
const outPath = join(outDir, 'ua1a-artwork-reference.diagram.json')
writeFileSync(outPath, serializeProject(project), 'utf8')
const root = documentById(project, project.rootDocumentId)!
const svgOut = await exportSheetSvg(root, project, { idPrefix: 'ua1aRef' })
const svgPath = join(artifactDir, 'ua1a-artwork-reference-d5e.svg')
writeFileSync(svgPath, svgOut.svg, 'utf8')
console.log(`Wrote ${outPath}`)
console.log(`Wrote ${svgPath} (${project.rootDocumentId} graphicPaths=${root.graphicPaths?.length ?? 0})`)