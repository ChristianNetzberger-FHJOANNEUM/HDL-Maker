import { runUa1e1eP4Fix3Pack } from './lib/ua1e1eP4Fix3Pack.ts'

const issues: string[] = []
runUa1e1eP4Fix3Pack(issues)
if (issues.length > 0) {
  for (const issue of issues) console.error(`  - ${issue}`)
  console.error('d5d0-ua1e1e-p4-fix3-pack: FAIL')
  process.exit(1)
}
console.log('d5d0-ua1e1e-p4-fix3-pack: PASS')