#!/usr/bin/env tsx
/** D5d.0-C2a — bounded Node correctness harness (no performance timing). */

import { runC2aCorrectnessHarness } from '../src/bench/correctnessHarness'

const report = runC2aCorrectnessHarness()
const lines = [
  report.summary,
  '',
  ...report.cases.map((item) => {
    const tag = item.passed ? 'PASS' : 'FAIL'
    const failed = item.assertions.filter((assertion) => !assertion.ok).map((assertion) => assertion.message)
    return `${tag} ${item.caseId}${failed.length ? `: ${failed.join('; ')}` : ''}`
  }),
]
console.log(lines.join('\n'))
process.stdout.write(JSON.stringify({ status: report.status, cases: report.cases.map((item) => ({ id: item.caseId, kind: item.kind, passed: item.passed })) }, null, 2))
console.log('')
if (!report.ok) process.exit(1)