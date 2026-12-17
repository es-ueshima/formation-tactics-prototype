$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$artifacts = Join-Path $root "artifacts\phase1"
New-Item -ItemType Directory -Force -Path $artifacts | Out-Null
$summary = Join-Path $artifacts "summary.txt"
Push-Location $root

function Invoke-LoggedStep {
  param(
    [string]$Label,
    [string]$Executable,
    [string[]]$CommandArgs,
    [string]$LogPath
  )
  "RUN: $Label" | Add-Content $summary
  # Windows PowerShell 5.1 can promote native stderr (including npm WARN lines)
  # to terminating errors when ErrorActionPreference is Stop. Keep stderr visible
  # and logged, but determine success from the native process exit code instead.
  $previousErrorActionPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = "Continue"
    & $Executable @CommandArgs 2>&1 | Tee-Object $LogPath | Out-Host
    $code = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
  if ($code -eq 0) {
    "PASS: $Label" | Add-Content $summary
    return $true
  }
  "FAIL: $Label (exit $code)" | Add-Content $summary
  return $false
}

$failed = $false
try {
  "Started: $(Get-Date -Format o)" | Set-Content $summary
  $sha = git rev-parse HEAD 2>$null
  if ($LASTEXITCODE -eq 0) { "Commit: $sha" | Add-Content $summary }
  else { "Commit: unavailable (run from a Git checkout)" | Add-Content $summary }

  if ((Get-Command npm -ErrorAction SilentlyContinue) -and (Get-Command node -ErrorAction SilentlyContinue)) {
    $ok = Invoke-LoggedStep "Node Playwright install" "npm" @("install","--no-save","--package-lock=false","playwright") (Join-Path $artifacts "node-install.log")
    if ($ok) {
      $ok = Invoke-LoggedStep "Node Chromium install" "npx" @("playwright","install","chromium") (Join-Path $artifacts "node-browser.log")
    }
    if ($ok) {
      $ok = Invoke-LoggedStep "No.355 Node browser workflow" "node" @("tests/browser/no355-formation-workflow.spec.mjs") (Join-Path $artifacts "no355.log")
    }
    if (-not $ok) { $failed = $true }
  } else {
    "FAIL: Node.js/npm missing" | Add-Content $summary
    $failed = $true
  }

  $py = Get-Command py -ErrorAction SilentlyContinue
  if ($py) { $python = "py"; $prefix = @("-3") }
  elseif (Get-Command python -ErrorAction SilentlyContinue) { $python = "python"; $prefix = @() }
  else { $python = $null }

  if ($python) {
    $pipArgs = $prefix + @("-m","pip","install","playwright")
    $ok = Invoke-LoggedStep "Python Playwright install" $python $pipArgs (Join-Path $artifacts "python-install.log")
    if ($ok) {
      $browserArgs = $prefix + @("-m","playwright","install","chromium")
      $ok = Invoke-LoggedStep "Python Chromium install" $python $browserArgs (Join-Path $artifacts "python-browser.log")
    }
    if ($ok) {
      $runnerArgs = $prefix + @("scripts/run-integrated-e2e.py")
      $ok = Invoke-LoggedStep "Integrated Chromium E2E" $python $runnerArgs (Join-Path $artifacts "integrated-e2e.log")
    }
    if (-not $ok) { $failed = $true }
  } else {
    "FAIL: Python 3 missing" | Add-Content $summary
    $failed = $true
  }

  if ($failed) {
    "OVERALL: FAIL OR INCOMPLETE" | Add-Content $summary
    Get-Content $summary
    exit 1
  }
  "OVERALL: BOTH RUNNERS COMPLETED" | Add-Content $summary
  Get-Content $summary
}
finally { Pop-Location }
