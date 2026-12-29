# Run by hand on a clean computer before a release, after scripts/check.ps1.
# Installs the app for the current user, starts it, removes it again, and checks
# that a project on this computer stays exactly as it was.
$ErrorActionPreference = "Stop"
$setup = Get-ChildItem "target/release/bundle/nsis/*-setup.exe" | Select-Object -First 1
if (Test-Path (Join-Path $env:LOCALAPPDATA "Niobium/niobium-context.exe")) { throw "Niobium is installed here. This test would remove it." }
$temp = [IO.Path]::GetTempPath()
$project = Join-Path $temp "my project"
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
  $out = Join-Path $temp "ready$i.json"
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

Start-Process (Join-Path $home_ "uninstall.exe") "/S" -Wait
foreach ($i in 1..30) { if (-not (Test-Path $exe)) { break }; Start-Sleep 1 }
if (Test-Path $exe) { throw "Uninstalling left the app behind" }
if ((Marks) -ne $before) { throw "A project file changed" }
"Removed cleanly. Project files are untouched."
