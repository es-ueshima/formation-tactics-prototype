$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw "Git is required. Install Git for Windows and retry."
  }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22+ is required. Install Node.js, reopen the terminal, and retry."
  }

  $branch = (& git branch --show-current).Trim()
  if ($LASTEXITCODE -ne 0 -or $branch -ne "main") {
    throw "Run this from the repository's main branch (current: '$branch'). No branch switch was performed."
  }
  $dirty = & git status --porcelain
  if ($LASTEXITCODE -ne 0) { throw "Could not inspect Git working tree." }
  if ($dirty) {
    throw "Working tree is not clean. Commit or stash local changes first; this script will not overwrite them."
  }

  $nodeVersion = (& node -p "process.versions.node").Trim()
  $nodeMajor = [int]($nodeVersion.Split('.')[0])
  if ($nodeMajor -lt 22) { throw "Node.js 22+ required; found $nodeVersion." }

  Write-Host "== Update main from origin =="
  & git fetch origin main
  if ($LASTEXITCODE -ne 0) { throw "git fetch failed." }
  & git pull --ff-only origin main
  if ($LASTEXITCODE -ne 0) { throw "Fast-forward update failed. No force reset was attempted." }

  $sha = (& git rev-parse HEAD).Trim()
  Write-Host "== E2E target commit: $sha =="
  Write-Host "== Node.js: $nodeVersion =="

  & node "scripts/run-phase1-e2e.mjs"
  $testExit = $LASTEXITCODE

  $artifactRoot = Join-Path $root "artifacts"
  $dirs = @(Get-ChildItem $artifactRoot -Directory -ErrorAction SilentlyContinue)
  if ($dirs.Count -gt 0) {
    $bundle = Join-Path $artifactRoot "e2e-results.zip"
    if (Test-Path $bundle) { Remove-Item $bundle -Force }
    Compress-Archive -Path $dirs.FullName -DestinationPath $bundle -Force
    Write-Host "E2E evidence bundle: $bundle"
  } else {
    Write-Warning "No artifact directories were produced."
  }

  Write-Host "== Finished: commit $sha; E2E exit code $testExit =="
  exit $testExit
}
finally {
  Pop-Location
}
