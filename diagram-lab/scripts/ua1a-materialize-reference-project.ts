import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serializeProject } from '../src/core/project'
import { buildUa1aArtworkReferenceProject } from '../src/export/ua1aArtworkReferenceFixture'

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..')
const outDir = join(repo, 'diagram-lab/fixtures/artwork-reference')
mkdirSync(outDir, { recursive: true })
const project = buildUa1aArtworkReferenceProject()
const outPath = join(outDir, 'ua1a-artwork-reference.diagram.json')
writeFileSync(outPath, serializeProject(project), 'utf8')
console.log(`Wrote ${outPath}`)