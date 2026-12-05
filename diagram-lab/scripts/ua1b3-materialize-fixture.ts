import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addGraphicPath } from '../src/core/commands'
import { createProject, documentById } from '../src/core/component'
import { emptyDocument } from '../src/core/edit'
import { serializeProject } from '../src/core/project'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'fixtures', 'ua1b3')
mkdirSync(outDir, { recursive: true })

const doc = emptyDocument()
addGraphicPath(doc, {
  mode: 'line',
  closed: false,
  placement: { x: 80, y: 60 },
  localPoints: [
    { x: 0, y: 0 },
    { x: 120, y: 0 },
  ],
})
addGraphicPath(doc, {
  mode: 'line',
  closed: false,
  placement: { x: 200, y: 100 },
  localPoints: [
    { x: 0, y: 0 },
    { x: 0, y: 100 },
  ],
})
const project = createProject('UA1b.3 graphic path ops', doc)
const outPath = join(outDir, 'graphic-path-ops.diagram.json')
writeFileSync(outPath, serializeProject(project), 'utf8')
const sheet = documentById(project, project.rootDocumentId)!
console.log(`Wrote ${outPath} (graphicPaths=${sheet.graphicPaths.length})`)
console.log(`Workcopy for manual acceptance: ${join(outDir, 'ua1b3-editing-workcopy.diagram.json')}`)