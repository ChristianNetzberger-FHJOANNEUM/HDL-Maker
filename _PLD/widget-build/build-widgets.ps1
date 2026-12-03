#Requires -Version 5.1
$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
Set-Location $Root

if (-not (Test-Path (Join-Path $Root "node_modules"))) {
    Write-Host "Installing widget-build dependencies (npm install)…"
    npm install
    if ($LASTEXITCODE -ne 0) {
        throw "npm install failed"
    }
}

npm run build
if ($LASTEXITCODE -ne 0) {
    throw "Vite widget build failed"
}

$js = Join-Path $Root "..\RTC-Pilot\assets\scientific-widgets.js"
if (-not (Test-Path $js)) {
    throw "Expected bundle not found: $js"
}
$jsSize = (Get-Item $js).Length
Write-Host "OK: $js ($jsSize bytes)"