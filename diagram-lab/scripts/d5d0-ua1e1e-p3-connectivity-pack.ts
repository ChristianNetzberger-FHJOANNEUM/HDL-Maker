/**
 * UA1e.1e P3 — connectivity test pack (headless).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runUa1e1eP3ConnectivityPack } from './lib/ua1e1eP3ConnectivityPack'

function assertMoveBlocksGroupReuse(issues: string[]): void {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const opsSrc = readFileSync(join(root, 'src/core/universalGeometryOperations.ts'), 'utf8')
  const applyMixed = opsSrc.slice(
    opsSrc.indexOf('export function applyMixedMoveFromBaselines'),
    opsSrc.indexOf('export function applyRigidTranslation'),
  )
  const calls = (applyMixed.match(/moveBlocksGroup\(/g) ?? []).length
  if (calls !== 1) issues.push(`P3-T12: applyMixedMoveFromBaselines must call moveBlocksGroup once (found ${calls})`)
}

async function main(): Promise<void> {
  const issues: string[] = []
  runUa1e1eP3ConnectivityPack(issues)
  assertMoveBlocksGroupReuse(issues)
  if (issues.length > 0) {
    console.error('d5d0-ua1e1e-p3-connectivity-pack: FAIL')
    for (const i of issues) console.error(`  - ${i}`)
    process.exit(1)
  }
  console.log('d5d0-ua1e1e-p3-connectivity-pack: PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})