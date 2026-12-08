# Fresh regression Gates 1-31 (UA1e.1c). Stop on first failure.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

function Run-Gate([int]$n, [string]$label, [scriptblock]$block) {
  Write-Host "=== Gate $n : $label ===" -ForegroundColor Cyan
  & $block
  $code = if ($null -ne $LASTEXITCODE) { $LASTEXITCODE } else { 0 }
  if ($code -ne 0) { throw "Gate $n FAILED ($label) exit $code" }
  Write-Host "Gate $n PASS`n" -ForegroundColor Green
}

Run-Gate 1 "check" { npm run check }
Run-Gate 2 "selfcheck" { npm run selfcheck }
Run-Gate 3 "build" { npm run build }
Run-Gate 4 "verify:d5e" { npm run verify:d5e }
Run-Gate 5 "verify:d5e-visual" { npm run verify:d5e-visual }
Run-Gate 6 "ua1b-graphic-path-smoke" { npx tsx scripts/d5d0-ua1b-graphic-path-smoke.ts }
Run-Gate 7 "ua1b2-graphic-path-edit-smoke" { npx tsx scripts/d5d0-ua1b2-graphic-path-edit-smoke.ts }
Run-Gate 8 "ua1b3-graphic-path-ops-smoke" { npx tsx scripts/d5d0-ua1b3-graphic-path-ops-smoke.ts }
Run-Gate 9 "ua1b4-stroke-ops-smoke" { npx tsx scripts/d5d0-ua1b4-stroke-ops-smoke.ts }
Run-Gate 10 "freehand-regression" { npx tsx scripts/d5d0-freehand-regression.ts }
Run-Gate 11 "g1g2-group-workflow" { npx tsx scripts/d5d0-g1g2-group-workflow-check.ts }
Run-Gate 12 "ua1c1-appearance-smoke" { npx tsx scripts/d5d0-ua1c1-appearance-smoke.ts }
Run-Gate 13 "ua1c1-stroke-opacity-clipboard" { npx tsx scripts/d5d0-ua1c1-stroke-opacity-clipboard-regression.ts }
Run-Gate 14 "ua1c2-appearance-inspector-smoke" { npx tsx scripts/d5d0-ua1c2-appearance-inspector-smoke.ts }
Run-Gate 15 "ua1c2-appearance-pointer" { npx tsx scripts/d5d0-ua1c2-appearance-pointer-regression.ts }
Run-Gate 16 "ua1c2-opacity-commit" { npx tsx scripts/d5d0-ua1c2-opacity-commit-regression.ts }
Run-Gate 17 "ua1c2-width-commit" { npx tsx scripts/d5d0-ua1c2-width-commit-regression.ts }
Run-Gate 18 "ua1c2-fix5" { npx tsx scripts/d5d0-ua1c2-fix5-regression.ts }
Run-Gate 19 "ua1c3.0-numeric-lifecycle" { npx tsx scripts/d5d0-ua1c3.0-appearance-numeric-lifecycle.ts }
Run-Gate 20 "ua1c3a-path-marker-smoke" { npx tsx scripts/d5d0-ua1c3a-path-marker-smoke.ts }
Run-Gate 21 "ua1c3a-path-marker-d2" { npx tsx scripts/d5d0-ua1c3a-path-marker-d2-regression.ts }
Run-Gate 22 "ua1c3b1-multi-path-line" { npx tsx scripts/d5d0-ua1c3b1-multi-path-line-appearance.ts }
Run-Gate 23 "ua1c3b2-multi-path-fill" { npx tsx scripts/d5d0-ua1c3b2-multi-path-fill-appearance.ts }
Run-Gate 24 "interaction-stability" { npx tsx scripts/d5d0-interaction-stability-regression.ts }
Run-Gate 25 "ua1c3b3-multi-path-marker" { npx tsx scripts/d5d0-ua1c3b3-multi-path-marker-appearance.ts }
Run-Gate 26 "ua1c3b4-multi-stroke" { npx tsx scripts/d5d0-ua1c3b4-multi-stroke-appearance.ts }
Run-Gate 27 "ua1c3b5-block-appearance" { npx tsx scripts/d5d0-ua1c3b5-block-appearance-migration.ts }
Run-Gate 28 "ua1c3b6-multi-block" { npx tsx scripts/d5d0-ua1c3b6-multi-block-appearance.ts }
Run-Gate 29 "ua1e1-universal-selection-foundation" { $env:UA1E1_GATE = '29'; npx tsx scripts/d5d0-ua1e1-universal-selection-smoke.ts }
Run-Gate 30 "ua1e1b-mixed-type-click-selection" { $env:UA1E1_GATE = '30'; npx tsx scripts/d5d0-ua1e1-universal-selection-smoke.ts }
Run-Gate 30 "ua1e1b-mixed-user-path" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1b-mixed-selection-user-path.ts }
Run-Gate 31 "ua1e1c-marquee-selectall" { npx tsx scripts/d5d0-ua1e1c-gate31-smoke.ts }
Run-Gate 31 "ua1e1c-marquee-user-path" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1c-marquee-selectall-user-path.ts }
Run-Gate 31 "ua1e1c-view-memory-vm-bench" { npx tsx scripts/d5d0-ua1e1c-view-memory-vm-bench.ts }
Run-Gate 31 "ua1e1c-hierarchy-view-memory-user-path" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts }
Run-Gate 31 "ua1e1c-snapshot-lifecycle-bench" { npx tsx scripts/d5d0-ua1e1c-snapshot-lifecycle-bench.ts }

Write-Host "All Gates 1-31 PASS" -ForegroundColor Green