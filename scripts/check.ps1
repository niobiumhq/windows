# Every check of this project, on this computer. Run it before merging into dev:
#   powershell -ExecutionPolicy Bypass -File scripts/check.ps1
# -Quick leaves out the installer and the real app, for use while still working.
param([switch]$Quick)
$ErrorActionPreference = "Continue"
Set-Location (Split-Path $PSScriptRoot)
$results = @()

function Invoke-Check($name, [scriptblock]$run) {
  Write-Host "`n== $name" -ForegroundColor Cyan
  $global:LASTEXITCODE = 0
  & $run
  $ok = $LASTEXITCODE -eq 0
  $script:results += [pscustomobject]@{ Check = $name; Result = $(if ($ok) { "passed" } else { "FAILED" }) }
}

# Edge is on every Windows computer, so nothing has to be downloaded.
$env:NIOBIUM_BROWSER = "msedge"

Invoke-Check "Rust is formatted" { cargo fmt --all -- --check }
Invoke-Check "Rust has no warnings" { cargo clippy --workspace --all-targets -- -D warnings }
Invoke-Check "Core tests" { cargo test -p niobium-core }
Invoke-Check "Bridge for the browser tests" { cargo build --release -p niobium-bridge }
Push-Location ui
if (-not (Test-Path node_modules)) { Invoke-Check "Interface libraries install" { npm ci } }
Invoke-Check "Interface builds" { npm run build }
Invoke-Check "Unit tests" { npm test }
Invoke-Check "Every screen and button in a browser" { npm run e2e }
Invoke-Check "No known holes in interface libraries" { npm audit --audit-level=high }
Pop-Location
Push-Location site
if (-not (Test-Path node_modules)) { Invoke-Check "Website libraries install" { npm ci } }
Invoke-Check "Website builds" { npm run build }
Invoke-Check "Website in a browser" { npm test }
Invoke-Check "No known holes in website libraries" { npm audit --audit-level=high }
Pop-Location
if (Get-Command cargo-audit -ErrorAction SilentlyContinue) {
  Invoke-Check "No known holes in Rust libraries" { cargo audit }
} else {
  $results += [pscustomobject]@{ Check = "No known holes in Rust libraries"; Result = "skipped (cargo install cargo-audit --locked)" }
}

if (-not $Quick) {
  Invoke-Check "Installer builds" {
    node scripts/third-party.mjs
    Push-Location app
    & ../ui/node_modules/.bin/tauri.cmd build
    Pop-Location
  }
  Invoke-Check "The real app" { npm --prefix ui run e2e:app }
}

$results | Format-Table -AutoSize | Out-String | Write-Host
if ($results.Result -like "skipped*") { Write-Host "Not everything was checked: see the skipped lines above." -ForegroundColor Yellow }
if ($results.Result -contains "FAILED") { exit 1 }
