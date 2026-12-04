#Requires -Version 5.1
$ErrorActionPreference = "Stop"

$ProjectRoot = $PSScriptRoot
Set-Location $ProjectRoot

function Resolve-Python {
    if ($env:PYTHON_BIN -and (Test-Path $env:PYTHON_BIN)) {
        return $env:PYTHON_BIN
    }
    if (Test-Path "C:\Python314\python.exe") {
        return "C:\Python314\python.exe"
    }
    return "python"
}

$python = Resolve-Python

$widgetRoot = Join-Path $ProjectRoot "..\widget-build"
$widgetScript = Join-Path $widgetRoot "build-widgets.ps1"
$bundleJs = Join-Path $ProjectRoot "assets\scientific-widgets.js"
$componentsDir = Join-Path $widgetRoot "..\components"

$needsWidgetBuild = -not (Test-Path $bundleJs)
if (-not $needsWidgetBuild -and (Test-Path $componentsDir)) {
    $bundleTime = (Get-Item $bundleJs).LastWriteTimeUtc
    $newest = Get-ChildItem -Path $componentsDir -Filter "*.vue" -Recurse |
        Sort-Object LastWriteTimeUtc -Descending |
        Select-Object -First 1
    if ($newest -and $newest.LastWriteTimeUtc -gt $bundleTime) {
        $needsWidgetBuild = $true
    }
}
if ($needsWidgetBuild -or $env:PLD_FORCE_WIDGET_BUILD -eq "1") {
    Write-Host "Building scientific-widgets bundle..."
    & powershell -NoProfile -ExecutionPolicy Bypass -File $widgetScript
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Widget build failed."
        exit $LASTEXITCODE
    }
} else {
    Write-Host "Using existing widget bundle: $bundleJs"
}

$quizBundleJs = Join-Path $ProjectRoot "assets\quiz-widgets.js"
$quizScript = Join-Path $widgetRoot "build-quiz.ps1"
$needsQuizBuild = -not (Test-Path $quizBundleJs)
if (-not $needsQuizBuild -and (Test-Path $componentsDir)) {
    $quizTime = (Get-Item $quizBundleJs).LastWriteTimeUtc
    $quizSources = @(
        (Join-Path $widgetRoot "src\main-quiz.ts"),
        (Join-Path $widgetRoot "vite.quiz.config.ts")
    )
    foreach ($srcPath in $quizSources) {
        if ((Test-Path $srcPath) -and (Get-Item $srcPath).LastWriteTimeUtc -gt $quizTime) {
            $needsQuizBuild = $true
            break
        }
    }
    if (-not $needsQuizBuild) {
        $vendorQuiz = Join-Path $widgetRoot "..\vendor\fh_neu\app"
        if (Test-Path $vendorQuiz) {
            $newestVendor = Get-ChildItem -Path $vendorQuiz -Recurse -Include *.ts,*.vue -ErrorAction SilentlyContinue |
                Sort-Object LastWriteTimeUtc -Descending |
                Select-Object -First 1
            if ($newestVendor -and $newestVendor.LastWriteTimeUtc -gt $quizTime) {
                $needsQuizBuild = $true
            }
        }
    }
}
if ($needsQuizBuild -or $env:PLD_FORCE_QUIZ_BUILD -eq "1") {
    Write-Host "Building quiz-widgets bundle..."
    & powershell -NoProfile -ExecutionPolicy Bypass -File $quizScript
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Quiz widget build failed."
        exit $LASTEXITCODE
    }
    $validateQuiz = Join-Path $ProjectRoot "scripts\validate_quiz_bundle.py"
    & $python $validateQuiz
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Quiz bundle validation failed."
        exit $LASTEXITCODE
    }
} elseif (Test-Path $quizBundleJs) {
    Write-Host "Using existing quiz bundle: $quizBundleJs"
}

$validateBundle = Join-Path $ProjectRoot "scripts\validate_widget_bundle.py"
& $python $validateBundle
if ($LASTEXITCODE -ne 0) {
    Write-Error "Widget bundle validation failed."
    exit $LASTEXITCODE
}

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

$validateSvgs = Join-Path $ProjectRoot "scripts\validate_svgs.py"
Write-Host "Validating diagram SVG assets..."
& $python $validateSvgs
if ($LASTEXITCODE -ne 0) {
    Write-Error "SVG validation failed. Fix the reported file before publishing."
    exit $LASTEXITCODE
}

$quarto = Resolve-Quarto
Write-Host "Using Quarto: $quarto"
Write-Host "Project:     $ProjectRoot"

& $quarto render
if ($LASTEXITCODE -ne 0) {
    Write-Error "Quarto render failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}

$out = Join-Path $ProjectRoot "dist\lab01.html"
if (-not (Test-Path $out)) {
    Write-Error "Expected output not found: $out"
    exit 1
}

$validateLayout = Join-Path $ProjectRoot "scripts\validate_pld_layout.py"
& $python $validateLayout
if ($LASTEXITCODE -ne 0) {
    Write-Error "PLD layout validation failed."
    exit $LASTEXITCODE
}

$validateLayoutYaml = Join-Path $ProjectRoot "scripts\validate_layout_yaml_render.py"
& $python $validateLayoutYaml
if ($LASTEXITCODE -ne 0) {
    Write-Error "Layout YAML smoke render failed."
    exit $LASTEXITCODE
}

$validateSelfContained = Join-Path $ProjectRoot "scripts\validate_html_self_contained.py"
& $python $validateSelfContained
if ($LASTEXITCODE -ne 0) {
    Write-Error "HTML self-contained validation failed."
    exit $LASTEXITCODE
}

$validateEmbedded = Join-Path $ProjectRoot "scripts\validate_embedded_svgs.py"
& $python $validateEmbedded
if ($LASTEXITCODE -ne 0) {
    Write-Error "Embedded SVG validation failed in HTML output."
    exit $LASTEXITCODE
}

$quizDemoHtml = Join-Path $ProjectRoot "dist\quiz-demo.html"
if (Test-Path $quizDemoHtml) {
    $validateQuizDemo = Join-Path $ProjectRoot "scripts\validate_quiz_demo_html.py"
    Write-Host "Validating quiz-demo.html structure..."
    & $python $validateQuizDemo
    if ($LASTEXITCODE -ne 0) {
        Write-Error "quiz-demo.html structural validation failed."
        exit $LASTEXITCODE
    }
}

$size = (Get-Item $out).Length
Write-Host "OK: $out ($size bytes)"
exit 0