/**
 * Export JSON fixtures for manual UA1e.1d acceptance (M-d*, File → Open on `/`).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildUa1e1cFoundation } from './lib/ua1e1cFoundationProject'
import { buildUa1e1dConnectivityFoundation } from './lib/ua1e1dConnectivityFoundation'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'export-artifacts')
mkdirSync(outDir, { recursive: true })

const foundation = buildUa1e1cFoundation()
const wired = buildUa1e1dConnectivityFoundation()

writeFileSync(join(outDir, 'ua1e1d-foundation.project.json'), foundation.json, 'utf8')
writeFileSync(join(outDir, 'ua1e1d-wired-32e.project.json'), wired.json, 'utf8')

console.log(`Wrote ${outDir}/ua1e1d-foundation.project.json`)
console.log(`Wrote ${outDir}/ua1e1d-wired-32e.project.json`)