$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$artifacts = Join-Path $root "artifacts\phase1"
New-Item -ItemType Directory -Force -Path $artifacts | Out-Null
Push-Location $root
$failed = $false
try {
  "Started: $(Get-Date -Format o)" | Set-Content (Join-Path $artifacts "summary.txt")
  $sha = git rev-parse HEAD 2>$null
  if ($LASTEXITCODE -eq 0) { "Commit: $sha" | Add-Content (Join-Path $artifacts "summary.txt") }

  if ((Get-Command npm -ErrorAction SilentlyContinue) -and (Get-Command node -ErrorAction SilentlyContinue)) {
    npm install --no-save --package-lock=false playwright 2>&1 | Tee-Object (Join-Path $artifacts "node-install.log")
    if ($LASTEXITCODE -eq 0) {
      npx playwright install chromium 2>&1 | Tee-Object (Join-Path $artifacts "node-browser.log")
      if ($LASTEXITCODE -eq 0) {
        node tests/browser/no355-formation-workflow.spec.mjs 2>&1 | Tee-Object (Join-Path $artifacts "no355.log")
        if ($LASTEXITCODE -ne 0) { $failed = $true }
      } else { $failed = $true }
    } else { $failed = $true }
  } else {
    "Node.js/npm missing" | Add-Content (Join-Path $artifacts "summary.txt")
    $failed = $true
  }

  $py = Get-Command py -ErrorAction SilentlyContinue
  if ($py) { $python = "py"; $prefix = @("-3") }
  elseif (Get-Command python -ErrorAction SilentlyContinue) { $python = "python"; $prefix = @() }
  else { $python = $null }
  if ($python) {
    $pipArgs = $prefix + @("-m","pip","install","playwright")
    & $python @pipArgs 2>&1 | Tee-Object (Join-Path $artifacts "python-install.log")
    if ($LASTEXITCODE -eq 0) {
      $browserArgs = $prefix + @("-m","playwright","install","chromium")
      & $python @browserArgs 2>&1 | Tee-Object (Join-Path $artifacts "python-browser.log")
      if ($LASTEXITCODE -eq 0) {
        $runnerArgs = $prefix + @("scripts/run-integrated-e2e.py")
        & $python @runnerArgs 2>&1 | Tee-Object (Join-Path $artifacts "integrated-e2e.log")
        if ($LASTEXITCODE -ne 0) { $failed = $true }
      } else { $failed = $true }
    } else { $failed = $true }
  } else {
    "Python missing" | Add-Content (Join-Path $artifacts "summary.txt")
    $failed = $true
  }

  if ($failed) {
    "OVERALL: FAIL OR INCOMPLETE" | Add-Content (Join-Path $artifacts "summary.txt")
    Get-Content (Join-Path $artifacts "summary.txt")
    exit 1
  }
  "OVERALL: BOTH RUNNERS COMPLETED" | Add-Content (Join-Path $artifacts "summary.txt")
  Get-Content (Join-Path $artifacts "summary.txt")
}
finally { Pop-Location }
