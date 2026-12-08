/**
 * UA1e.1e manual fixture export (foundation + wired connectivity).
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(ROOT, 'export-artifacts', 'ua1e1e-manual')

mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'foundation.project.json'), buildUa1e1cFoundation().json, 'utf8')
writeFileSync(join(outDir, 'wired-connectivity.project.json'), buildUa1e1dConnectivityFoundation().json, 'utf8')
console.log(`Wrote manual fixtures to ${outDir}`)