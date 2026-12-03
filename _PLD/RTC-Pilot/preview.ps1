#Requires -Version 5.1
$ErrorActionPreference = "Stop"

$ProjectRoot = $PSScriptRoot
Set-Location $ProjectRoot

function Resolve-Quarto {
    if ($env:QUARTO_BIN -and (Test-Path $env:QUARTO_BIN)) {
        return $env:QUARTO_BIN
    }
    $default = Join-Path $env:LOCALAPPDATA "Programs\Quarto\bin\quarto.cmd"
    if (Test-Path $default) {
        return $default
    }
    return "quarto"
}

$quarto = Resolve-Quarto
Write-Host "Using Quarto: $quarto"
Write-Host "Previewing lab01.qmd (live reload)…"

& $quarto preview lab01.qmd
exit $LASTEXITCODE