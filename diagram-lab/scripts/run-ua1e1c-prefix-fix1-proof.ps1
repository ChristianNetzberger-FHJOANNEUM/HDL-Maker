# Pre–Fix-1 fail proof for hierarchy user-path (isolated worktree; main tree untouched).
$ErrorActionPreference = "Stop"
$repo = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$wt = Join-Path $repo ".worktrees\ua1e1c-prefix-fix1"
$sync = @(
  "diagram-lab/src/core/selectionCandidates.ts",
  "diagram-lab/src/view/DiagramStage.vue",
  "diagram-lab/src/bench/browserAdapter.ts",
  "diagram-lab/src/bench/c2eBenchDriver.ts",
  "diagram-lab/scripts/lib",
  "diagram-lab/scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts",
  "diagram-lab/scripts/ua1e1c-restore-prefix-fix1-guard.ts",
  "diagram-lab/scripts/previewHarness.ts"
)

if (-not (Test-Path (Join-Path $wt ".git"))) {
  Write-Host "Creating worktree at $wt (a5fe7f8)..." -ForegroundColor Cyan
  git -C $repo worktree add $wt a5fe7f8
}

foreach ($rel in $sync) {
  $src = Join-Path $repo $rel
  $dst = Join-Path $wt $rel
  if (-not (Test-Path $src)) { throw "missing sync source: $rel" }
  $dstDir = Split-Path $dst -Parent
  if (-not (Test-Path $dstDir)) { New-Item -ItemType Directory -Path $dstDir -Force | Out-Null }
  if (Test-Path $src -PathType Container) {
    Copy-Item $src $dst -Recurse -Force
  } else {
    Copy-Item $src $dst -Force
  }
}

$dlabWt = Join-Path $wt "diagram-lab"
if (-not (Test-Path (Join-Path $dlabWt "node_modules"))) {
  Write-Host "npm ci in worktree (first run)..." -ForegroundColor Cyan
  Set-Location $dlabWt
  npm ci
}

$stage = Join-Path $dlabWt "src\view\DiagramStage.vue"
Set-Location $dlabWt
npx tsx scripts/ua1e1c-restore-prefix-fix1-guard.ts $stage
Remove-Item Env:UA1E1_DEV_URL -ErrorAction SilentlyContinue
npm run build
npx tsx scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts
$prefixCode = $LASTEXITCODE
if ($prefixCode -eq 0) {
  Write-Host "PREFIX: unexpected PASS (expected FAIL pre–Fix-1)" -ForegroundColor Red
  exit 1
}
Write-Host "PREFIX: FAIL as expected (exit $prefixCode)" -ForegroundColor Green

Set-Location (Join-Path $repo "diagram-lab")
Write-Host "POST-FIX: hierarchy user-path on current tree..." -ForegroundColor Cyan
npm run build
npx tsx scripts/d5d0-ua1e1c-hierarchy-view-memory-user-path.ts
if ($LASTEXITCODE -ne 0) { throw "POST-FIX hierarchy user-path failed" }
Write-Host "POST-FIX: PASS" -ForegroundColor Green
Write-Host "Prefix-fix1 proof complete." -ForegroundColor Green