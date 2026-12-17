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

  # Playwright 1.66 requires Node.js 20+. Check the runtime before npm installs.
  $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
  $npmCommand = Get-Command npm -ErrorAction SilentlyContinue
  $nodeVersionText = $null
  if ($nodeCommand -and $npmCommand) {
    $nodeVersionText = (& node --version 2>&1 | Out-String).Trim()
  }
  if ($nodeVersionText -match '^v?(\d+)\.') {
    $nodeMajor = [int]$Matches[1]
  } else {
    $nodeMajor = 0
  }

  if ($nodeCommand -and $npmCommand -and $nodeMajor -ge 20) {
    "Node.js: $nodeVersionText" | Add-Content $summary
    $ok = Invoke-LoggedStep "Node Playwright install" "npm" @("install","--no-save","--package-lock=false","playwright") (Join-Path $artifacts "node-install.log")
    if ($ok) {
      $ok = Invoke-LoggedStep "Node Chromium install" "npx" @("playwright","install","chromium") (Join-Path $artifacts "node-browser.log")
    }
    if ($ok) {
      $ok = Invoke-LoggedStep "No.355 Node browser workflow" "node" @("tests/browser/no355-formation-workflow.spec.mjs") (Join-Path $artifacts "no355.log")
    }
    if (-not $ok) { $failed = $true }
  } else {
    "SKIP: Node Playwright requires Node.js 20+; detected '$nodeVersionText'. Update Node.js and rerun." | Add-Content $summary
    $failed = $true
  }

  # Ignore the Microsoft Store execution-alias stub: accept only a working Python 3.
  $python = $null
  $prefix = @()
  $pyCommand = Get-Command py -ErrorAction SilentlyContinue
  if ($pyCommand) {
    $candidate = "py"
    $candidatePrefix = @("-3")
  } elseif (Get-Command python -ErrorAction SilentlyContinue) {
    $candidate = "python"
    $candidatePrefix = @()
  } else {
    $candidate = $null
  }
  if ($candidate) {
    $probeArgs = $candidatePrefix + @("-c","import sys; print('%d.%d.%d' % sys.version_info[:3])")
    $probeOutput = & $candidate @probeArgs 2>&1
    $probeCode = $LASTEXITCODE
    $probeText = ($probeOutput | Out-String).Trim()
    if ($probeCode -eq 0 -and $probeText -match '^\d+\.\d+\.\d+
  if ($failed) {
    "OVERALL: FAIL OR INCOMPLETE" | Add-Content $summary
    Get-Content $summary
    exit 1
  }
  "OVERALL: BOTH RUNNERS COMPLETED" | Add-Content $summary
  Get-Content $summary
}
finally { Pop-Location }
) {
      $python = $candidate
      $prefix = $candidatePrefix
      "Python: $probeText ($python)" | Add-Content $summary
    } else {
      "SKIP: No working Python 3 interpreter; '$candidate' returned '$probeText' (exit $probeCode)." | Add-Content $summary
    }
  } else {
    "SKIP: Python 3 launcher/interpreter not found." | Add-Content $summary
  }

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
