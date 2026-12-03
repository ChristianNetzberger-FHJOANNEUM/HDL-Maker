# G1/G2 closeout regression matrix — run from diagram-lab with: powershell -File scripts/run-g12-closeout-regression-matrix.ps1
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
Push-Location $root
$results = @()

function Add-Result($name, $code) {
  $results += [pscustomobject]@{ Gate = $name; ExitCode = $code; Result = if ($code -eq 0) { 'PASS' } else { 'FAIL' } }
}

npm run build
Add-Result 'npm run build' $LASTEXITCODE

npm run selfcheck
Add-Result 'npm run selfcheck (incl. OPT4.0 subset)' $LASTEXITCODE

npx tsx scripts/d5d0-g1g2-group-workflow-check.ts
Add-Result 'G1/G2 browser (incl. Fix2 context Duplicate)' $LASTEXITCODE

npx tsx scripts/d5d0-ws1-sheet-tabs-check.ts
Add-Result 'WS1' $LASTEXITCODE

npx tsx scripts/d5d0-h1a-hierarchy-workflow-check.ts
Add-Result 'H1a' $LASTEXITCODE

npx tsx scripts/d5d0-w1-stub-continuation-check.ts
Add-Result 'W1 stub' $LASTEXITCODE

npx tsx scripts/d5d0-int1-svg-console-check.ts
Add-Result 'INT-1' $LASTEXITCODE

npx tsx scripts/d5d0-l1a-library-persistence-check.ts
Add-Result 'L1a persistence' $LASTEXITCODE

npx tsx scripts/d5d0-l1a-block-symbol-fidelity-check.ts
Add-Result 'L1a fidelity' $LASTEXITCODE

npx tsx scripts/d5d0-l1a-category-portability-check.ts
Add-Result 'L1a category' $LASTEXITCODE

npx tsx scripts/d5d0-l2a-svg-library-roundtrip-check.ts
Add-Result 'L2a SVG roundtrip' $LASTEXITCODE

npx tsx scripts/d5d0-l2a-symbol-edit-lifecycle-check.ts
Add-Result 'L2a symbol lifecycle' $LASTEXITCODE

Pop-Location
$results | Format-Table -AutoSize
Write-Host 'W1 lower-band: preserved as INCONCLUSIVE in docs (not run here).'
if ($results.Result -contains 'FAIL') { exit 1 }