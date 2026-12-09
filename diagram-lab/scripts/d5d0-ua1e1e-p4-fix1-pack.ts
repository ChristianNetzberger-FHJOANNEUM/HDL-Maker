import { runUa1e1eP4Fix1Pack } from './lib/ua1e1eP4Fix1Pack.ts'

const issues: string[] = []
runUa1e1eP4Fix1Pack(issues)
if (issues.length > 0) {
  for (const issue of issues) console.error(`  - ${issue}`)
  console.error('d5d0-ua1e1e-p4-fix1-pack: FAIL')
  process.exit(1)
}
console.log('d5d0-ua1e1e-p4-fix1-pack: PASS')