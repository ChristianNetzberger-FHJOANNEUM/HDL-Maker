/**
 * Write fixtures/d5e-fix3/artwork-completeness.diagram.json from the in-code builder.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildD5eFix3ArtworkProject } from '../src/export/d5eFix3ArtworkFixture'
import { serializeProject } from '../src/core/project'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/d5e-fix3')
mkdirSync(outDir, { recursive: true })
const project = buildD5eFix3ArtworkProject()
const path = join(outDir, 'artwork-completeness.diagram.json')
writeFileSync(path, serializeProject(project), 'utf8')
console.log('Wrote', path)