# UA1e.1e — dev user-path gates (Vite dev, not preview build).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

$port = 5176
$viteJs = Join-Path (Get-Location) "node_modules\vite\bin\vite.js"
$vite = Start-Process -PassThru -WindowStyle Hidden -FilePath "node" -ArgumentList @(
  $viteJs, "--port", "$port", "--strictPort", "--host", "127.0.0.1"
) -WorkingDirectory (Get-Location)

function Stop-Vite {
  if ($vite -and -not $vite.HasExited) {
    Stop-Process -Id $vite.Id -Force -ErrorAction SilentlyContinue
  }
}

try {
  $url = "http://127.0.0.1:$port/"
  $ready = $false
  for ($i = 0; $i -lt 60; $i += 1) {
    if ($vite.HasExited) { throw "Vite dev exited early (code $($vite.ExitCode))" }
    try {
      if ((Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200) {
        $ready = $true
        break
      }
    } catch {
      Start-Sleep -Milliseconds 500
    }
  }
  if (-not $ready) { throw "Vite dev not ready on $url" }

  $env:UA1E1_DEV_URL = $url
  Write-Host "=== Dev user-path: ua1e1b mixed (30b) ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1b-mixed-selection-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "30b dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1c marquee (31b) ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1c-marquee-selectall-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "31b dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: hierarchy view memory ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "hierarchy dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1d mixed ops (32) ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1d-mixed-ops-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "32 dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1e mixed nudge (33 P1) ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1e-mixed-nudge-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P1 dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1e mixed move (33 P2) ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1e-mixed-move-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P2 dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1e P2 Fix 1 ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1e-p2-fix1-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P2 Fix1 dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1e P3 connectivity ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1e-p3-connectivity-pack.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P3 pack dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p3-connectivity-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P3 user-path dev failed exit $LASTEXITCODE" }

  Write-Host "=== Dev user-path: ua1e1e P4 mixed shift+drag duplicate ===" -ForegroundColor Cyan
  npx tsx scripts/d5d0-ua1e1e-p4-mixed-duplicate-pack.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 pack dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-mixed-duplicate-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 user-path dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-fix1-pack.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 Fix1 pack dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-fix1-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 Fix1 user-path dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-fix2-pack.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 Fix2 pack dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-fix2-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 Fix2 user-path dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-fix3-pack.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 Fix3 pack dev failed exit $LASTEXITCODE" }
  npx tsx scripts/d5d0-ua1e1e-p4-fix3-user-path.ts
  if ($LASTEXITCODE -ne 0) { throw "33 P4 Fix3 user-path dev failed exit $LASTEXITCODE" }

  Write-Host "All UA1e.1e dev user-path gates PASS on $url" -ForegroundColor Green
} finally {
  Stop-Vite
  Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue
}