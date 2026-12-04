#Requires -Version 5.1
$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
Set-Location $Root

if (-not (Test-Path (Join-Path $Root "node_modules"))) {
    Write-Host "Installing widget-build dependencies (npm install)…"
    npm install
    if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
}

python (Join-Path $Root "scripts\gen-katex-minimal.py")
if ($LASTEXITCODE -ne 0) { throw "gen-katex-minimal.py failed" }

npm run build:quiz
if ($LASTEXITCODE -ne 0) { throw "Vite quiz build failed" }

$js = Join-Path $Root "..\RTC-Pilot\assets\quiz-widgets.js"
if (-not (Test-Path $js)) { throw "Expected bundle not found: $js" }
Write-Host "OK: $js ($((Get-Item $js).Length) bytes)"