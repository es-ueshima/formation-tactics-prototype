$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Node.js 20+ is required. Install Node.js, reopen the terminal, and retry."
    exit 1
  }
  & node "scripts/run-phase1-e2e.mjs"
  exit $LASTEXITCODE
}
finally {
  Pop-Location
}
