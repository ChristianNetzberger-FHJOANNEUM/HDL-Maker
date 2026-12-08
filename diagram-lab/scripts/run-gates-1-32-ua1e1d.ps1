# Gates 1-32 (UA1e.1d). Stop on first failure.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

function Run-Gate([int]$n, [string]$label, [scriptblock]$block) {
  Write-Host "=== Gate $n : $label ===" -ForegroundColor Cyan
  & $block
  $code = if ($null -ne $LASTEXITCODE) { $LASTEXITCODE } else { 0 }
  if ($code -ne 0) { throw "Gate $n FAILED ($label) exit $code" }
  Write-Host "Gate $n PASS`n" -ForegroundColor Green
}

& "$PSScriptRoot\run-gates-1-31-ua1e1c.ps1"

Run-Gate 32 "ua1e1d-gate32-bench" { npx tsx scripts/d5d0-ua1e1d-gate32-bench.ts }
Run-Gate 32 "ua1e1d-gate32e-connectivity-bench" { npx tsx scripts/d5d0-ua1e1d-gate32e-connectivity-bench.ts }
Run-Gate 32 "ua1e1d-gate32-atomicity-bench" { npx tsx scripts/d5d0-ua1e1d-gate32-atomicity-bench.ts }
Run-Gate 32 "ua1e1d-gate32-fidelity-bench" { npx tsx scripts/d5d0-ua1e1d-gate32-fidelity-bench.ts }
Run-Gate 32 "ua1e1d-mixed-ops-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1d-mixed-ops-user-path.ts }

Run-Gate 30 "ua1e1b-mixed-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1b-mixed-selection-user-path.ts }
Run-Gate 31 "ua1e1c-marquee-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1c-marquee-selectall-user-path.ts }
Run-Gate 31 "ua1e1c-hierarchy-view-memory preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts }

Write-Host "All Gates 1-32 (UA1e.1d) PASS — run dev user-path gates with UA1E1_DEV_URL if required" -ForegroundColor Green