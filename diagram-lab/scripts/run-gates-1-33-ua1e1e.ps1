# Gates 1-33 (UA1e.1e P1+P2+P3+P4 partial). Stop on first failure.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

function Run-Gate([int]$n, [string]$label, [scriptblock]$block) {
  Write-Host "=== Gate $n : $label ===" -ForegroundColor Cyan
  & $block
  $code = if ($null -ne $LASTEXITCODE) { $LASTEXITCODE } else { 0 }
  if ($code -ne 0) { throw "Gate $n FAILED ($label) exit $code" }
  Write-Host "Gate $n PASS`n" -ForegroundColor Green
}

& "$PSScriptRoot\run-gates-1-32-ua1e1d.ps1"

Run-Gate 33 "ua1e1e-gate33-p1-bench" { npx tsx scripts/d5d0-ua1e1e-gate33-p1-bench.ts }
Run-Gate 33 "ua1e1e-mixed-nudge-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-mixed-nudge-user-path.ts }
Run-Gate 33 "ua1e1e-mixed-move-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-mixed-move-user-path.ts }
Run-Gate 33 "ua1e1e-p2-fix1-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-p2-fix1-user-path.ts }
Run-Gate 33 "ua1e1e-p3-connectivity-pack" { npx tsx scripts/d5d0-ua1e1e-p3-connectivity-pack.ts }
Run-Gate 33 "ua1e1e-p3-connectivity-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-p3-connectivity-user-path.ts }
Run-Gate 33 "ua1e1e-p4-mixed-duplicate-pack" { npx tsx scripts/d5d0-ua1e1e-p4-mixed-duplicate-pack.ts }
Run-Gate 33 "ua1e1e-p4-mixed-duplicate-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-p4-mixed-duplicate-user-path.ts }
Run-Gate 33 "ua1e1e-p4-fix1-pack" { npx tsx scripts/d5d0-ua1e1e-p4-fix1-pack.ts }
Run-Gate 33 "ua1e1e-p4-fix1-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-p4-fix1-user-path.ts }
Run-Gate 33 "ua1e1e-p4-fix2-pack" { npx tsx scripts/d5d0-ua1e1e-p4-fix2-pack.ts }
Run-Gate 33 "ua1e1e-p4-fix2-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-p4-fix2-user-path.ts }
Run-Gate 33 "ua1e1e-p4-fix3-pack" { npx tsx scripts/d5d0-ua1e1e-p4-fix3-pack.ts }
Run-Gate 33 "ua1e1e-p4-fix3-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1e-p4-fix3-user-path.ts }

Write-Host "All Gates 1-33 (UA1e.1e P1+P2+P3+P4 partial) PASS — run dev user-path gates with run-ua1e1e-dev-user-paths.ps1" -ForegroundColor Green