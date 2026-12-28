# Installs the app for the current user, starts it, uses it, removes it again, and
# checks that a project the app never opened stays exactly as it was.
$ErrorActionPreference = "Stop"
$setup = Get-ChildItem "target/release/bundle/nsis/*-setup.exe" | Select-Object -First 1
$project = Join-Path $env:RUNNER_TEMP "my project"
New-Item -ItemType Directory -Force "$project/niobium/changes" | Out-Null
Set-Content "$project/AGENTS.md" "Always be kind."
Set-Content "$project/niobium/STATE.md" "---`nproject: Mine`n---"
function Marks { Get-ChildItem $project -Recurse -File | Get-FileHash | ForEach-Object { "$($_.Path) $($_.Hash)" } | Sort-Object | Out-String }
$before = Marks

Start-Process $setup.FullName "/S" -Wait
$home_ = Join-Path $env:LOCALAPPDATA "Niobium"
$exe = Join-Path $home_ "niobium-context.exe"
if (-not (Test-Path $exe)) { throw "The app isn't at $exe" }
if (-not (Test-Path (Join-Path $home_ "THIRD_PARTY.md"))) { throw "The licences are missing" }
"Installed: {0:N1} MB, installer {1:N1} MB" -f ((Get-ChildItem $home_ -Recurse | Measure-Object Length -Sum).Sum / 1MB), ($setup.Length / 1MB)

foreach ($i in 1..2) {
  $out = Join-Path $env:RUNNER_TEMP "ready$i.json"
  $watch = [Diagnostics.Stopwatch]::StartNew()
  $p = Start-Process $exe "--smoke-test `"$out`"" -PassThru
  if (-not $p.WaitForExit(60000)) { $p.Kill(); throw "The app didn't report that it is ready" }
  if (-not (Test-Path $out)) { throw "The app closed without reporting (code $($p.ExitCode))" }
  "Start ${i}: $(Get-Content $out), whole run $($watch.ElapsedMilliseconds) ms"
}

# A picture of the real window, for a person to look at.
try {
  $p = Start-Process $exe -PassThru
  Start-Sleep 8
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $pic = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($pic).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $pic.Save((Join-Path (Get-Location) "window.png"))
} catch { "No picture: $_" }
Stop-Process $p -Force -ErrorAction SilentlyContinue
Start-Sleep 2

# The installed app, screen by screen, with real clicks and real files.
# The test gets in through a debugging port. The CI computer runs as administrator,
# where WebView2 takes that switch only from a machine policy. Never set it on a
# person's computer.
if ($env:CI) {
  # A window left over from the picture would be reused, without the port.
  Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  $policy = "HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
  New-Item $policy -Force | Out-Null
  Set-ItemProperty $policy -Name "niobium-context.exe" -Value "--remote-debugging-port=9333"
  $env:NIOBIUM_APP = $exe
  try {
    npm --prefix ui run e2e:app
    if ($LASTEXITCODE -ne 0) { throw "The installed app failed its tests" }
  } finally {
    Remove-ItemProperty $policy -Name "niobium-context.exe"
    Get-Process niobium-context -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep 2
  }
}

Start-Process (Join-Path $home_ "uninstall.exe") "/S" -Wait
foreach ($i in 1..30) { if (-not (Test-Path $exe)) { break }; Start-Sleep 1 }
if (Test-Path $exe) { throw "Uninstalling left the app behind" }
if ((Marks) -ne $before) { throw "A project file changed" }
"Removed cleanly. Project files are untouched."
