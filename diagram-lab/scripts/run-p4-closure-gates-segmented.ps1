# UA1e.1e P4 closure — Gates 1–33 in segments (avoids single-process timeout).
# Stop on script errors; npm/vite write informational stderr — do not terminate segments on those.
$ErrorActionPreference = "Stop"
$script:SegmentErrorAction = "Continue"
Set-Location $PSScriptRoot\..

$logDir = Join-Path (Get-Location) "export-artifacts"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir "ua1e1e-p4-closure-gates-log.txt"
$ts = (Get-Date).ToString("o")
"=== P4 closure gated regression started $ts ===" | Tee-Object -FilePath $log -Append | Out-Null

function Run-Segment([string]$name, [scriptblock]$block) {
  "`n>>> SEGMENT: $name <<<" | Tee-Object -FilePath $log -Append | Write-Host -ForegroundColor Yellow
  $prev = $ErrorActionPreference
  $ErrorActionPreference = $script:SegmentErrorAction
  try {
    & $block 2>&1 | Tee-Object -FilePath $log -Append
  } finally {
    $ErrorActionPreference = $prev
  }
  $code = if ($null -ne $LASTEXITCODE) { $LASTEXITCODE } else { 0 }
  if ($code -ne 0) {
    "SEGMENT FAILED: $name exit $code" | Tee-Object -FilePath $log -Append | Write-Host -ForegroundColor Red
    throw "Segment $name failed exit $code"
  }
  "SEGMENT PASS: $name" | Tee-Object -FilePath $log -Append | Write-Host -ForegroundColor Green
}

function Run-Gate([int]$n, [string]$label, [scriptblock]$block) {
  "=== Gate $n : $label ===" | Tee-Object -FilePath $log -Append | Write-Host -ForegroundColor Cyan
  & $block 2>&1 | Tee-Object -FilePath $log -Append
  $code = if ($null -ne $LASTEXITCODE) { $LASTEXITCODE } else { 0 }
  if ($code -ne 0) { throw "Gate $n FAILED ($label) exit $code" }
  "Gate $n PASS`n" | Tee-Object -FilePath $log -Append | Write-Host -ForegroundColor Green
}

Run-Segment "Gates 1-29" { & "$PSScriptRoot\run-gates-1-29-ua1e1a.ps1" }

Run-Segment "Gate 30" {
  Run-Gate 30 "ua1e1b-mixed-type-click-selection" { $env:UA1E1_GATE = '30'; npx tsx scripts/d5d0-ua1e1-universal-selection-smoke.ts }
  Run-Gate 30 "ua1e1b-mixed-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1b-mixed-selection-user-path.ts }
}

Run-Segment "Gate 31" {
  Run-Gate 31 "ua1e1c-marquee-selectall" { npx tsx scripts/d5d0-ua1e1c-gate31-smoke.ts }
  Run-Gate 31 "ua1e1c-marquee-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1c-marquee-selectall-user-path.ts }
  Run-Gate 31 "ua1e1c-view-memory-vm-bench" { npx tsx scripts/d5d0-ua1e1c-view-memory-vm-bench.ts }
  Run-Gate 31 "ua1e1c-hierarchy-view-memory-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts }
  Run-Gate 31 "ua1e1c-snapshot-lifecycle-bench" { npx tsx scripts/d5d0-ua1e1c-snapshot-lifecycle-bench.ts }
}

Run-Segment "Gate 32 + UA1e.1d preview paths" {
  Run-Gate 32 "ua1e1d-gate32-bench" { npx tsx scripts/d5d0-ua1e1d-gate32-bench.ts }
  Run-Gate 32 "ua1e1d-gate32e-connectivity-bench" { npx tsx scripts/d5d0-ua1e1d-gate32e-connectivity-bench.ts }
  Run-Gate 32 "ua1e1d-gate32-atomicity-bench" { npx tsx scripts/d5d0-ua1e1d-gate32-atomicity-bench.ts }
  Run-Gate 32 "ua1e1d-gate32-fidelity-bench" { npx tsx scripts/d5d0-ua1e1d-gate32-fidelity-bench.ts }
  Run-Gate 32 "ua1e1d-mixed-ops-user-path preview" { Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue; npx tsx scripts/d5d0-ua1e1d-mixed-ops-user-path.ts }
}

Run-Segment "Gate 33 (UA1e.1e P1–P4)" {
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
}

"=== P4 closure gated regression COMPLETE $(Get-Date -Format o) ===" | Tee-Object -FilePath $log -Append | Write-Host -ForegroundColor Green
Write-Host "Log: $log" -ForegroundColor Cyan