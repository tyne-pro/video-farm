# Checks the freshly built Windows installer: silent install, the app starts, the system check downloads everything
# the generator needs, «Fix» repairs a broken render browser, then the self-test renders real clips and a voiceover.
# Results go to ./check
$root = Split-Path $PSScriptRoot
$setup = Get-ChildItem "$root/src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/*-setup.exe" | Select-Object -First 1
Write-Host "Installer: $($setup.Name) $([math]::Round($setup.Length / 1MB)) MB"
New-Item -ItemType Directory -Force check | Out-Null
(Get-FileHash $setup.FullName -Algorithm SHA256).Hash | Out-File check/sha256.txt -Encoding ascii
Start-Process $setup.FullName -ArgumentList '/S' -Wait
$dir = Join-Path $env:LOCALAPPDATA 'TyneFarm'
Get-ChildItem $dir | Format-Table Name, Length | Out-String | Write-Host
$exe = Get-ChildItem $dir -Filter '*.exe' | Where-Object { $_.Name -notmatch 'uninstall|node|ffmpeg|ffprobe' } | Select-Object -First 1
Start-Process $exe.FullName
$api = 'http://127.0.0.1:4747/api'
$data = Join-Path $env:USERPROFILE 'TyneFarm'

# The generator answers at once and prepares the rest in the background
function Wait-Setup($name) {
  for ($i = 0; $i -lt 360; $i++) {
    Start-Sleep -Seconds 5
    try { $s = Invoke-RestMethod "$api/setup" -TimeoutSec 5 } catch { continue }
    if ($i % 6 -eq 0) { Write-Host ("  " + (($s.parts | ForEach-Object { "$($_.id)=$($_.state)" }) -join ' ')) }
    if (-not $s.running) { $s | ConvertTo-Json -Depth 6 | Out-File "check/$name.json"; return [bool]$s.ready }
  }
  return $false
}
$ok = $false
for ($i = 0; $i -lt 60; $i++) {
  try { $h = Invoke-RestMethod "$api/health" -TimeoutSec 3; if ($h.ok) { $ok = $true; break } } catch {}
  Start-Sleep -Seconds 2
}
$ready = $false; $repaired = $false; $test = 1
if ($ok) {
  $h | ConvertTo-Json | Out-File check/health.json
  Write-Host 'System check'
  $ready = Wait-Setup 'setup'
  Invoke-RestMethod "$api/system?lang=en" | ConvertTo-Json -Depth 6 | Out-File check/system.json
  Invoke-WebRequest 'http://127.0.0.1:4747/studio/' -UseBasicParsing | Select-Object StatusCode | ConvertTo-Json | Out-File check/studio.json
  # A damaged browser must be noticed and downloaded again
  Write-Host 'Repair'
  $browser = Get-ChildItem (Join-Path $data '.engine') -Recurse -Filter 'chrome-headless-shell.exe' | Select-Object -First 1
  if ($browser) { Set-Content $browser.FullName 'broken' } else { Write-Host 'The render browser is not in its folder'; exit 1 }
  Invoke-RestMethod "$api/repair" -Method Post -ContentType 'application/json' -Body '{}' | Out-Null
  $repaired = Wait-Setup 'repair'

  $env:FARM_DATA = $data
  $env:FFMPEG_PATH = Join-Path $dir 'ffmpeg.exe'
  $env:FFPROBE_PATH = Join-Path $dir 'ffprobe.exe'
  Push-Location $data
  & (Join-Path $dir 'node.exe') (Join-Path $dir 'generator/scripts/selftest.mjs')
  $test = $LASTEXITCODE
  Pop-Location
  Copy-Item (Join-Path $data 'selftest.json') check/ -ErrorAction SilentlyContinue
  try { Invoke-WebRequest "$api/report?lang=en" -UseBasicParsing | Select-Object -ExpandProperty Content | Out-File check/report.txt } catch {}
}
Copy-Item (Join-Path $data '.cache/errors.log') check/ -ErrorAction SilentlyContinue
Get-Process -Name 'tyne-farm', 'TyneFarm', 'node' -ErrorAction SilentlyContinue | Stop-Process -Force
if (-not $ok) { Write-Host 'The generator did not start'; exit 1 }
if (-not $ready) { Write-Host 'The system check did not finish'; exit 1 }
if (-not $repaired) { Write-Host 'The repair did not help'; exit 1 }
if ($test -ne 0) { Write-Host 'The self-test failed'; exit 1 }
Write-Host 'Windows check passed'
exit 0
