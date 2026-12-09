# One-time setup for local chord recognition (no Docker, no VPS key).
#   powershell -ExecutionPolicy Bypass -File chord-service\setup.ps1
# Installs Python 3.12 if missing, makes chord-service\.venv, installs CPU torch + librosa,
# then runs a self-test. Safe to re-run.

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$venv = Join-Path $here ".venv"
$py = Join-Path $venv "Scripts\python.exe"

function Find-Python {
  # Windows PowerShell 5.1 turns a native command's stderr into a terminating error under Stop, even with 2>$null.
  $ErrorActionPreference = "Continue"
  foreach ($v in "3.13", "3.12", "3.11") {
    $p = & py "-$v" -c "import sys;print(sys.executable)" 2>$null
    if ($LASTEXITCODE -eq 0 -and $p) { return $p }
  }
  return $null
}

if (-not (Test-Path $py)) {
  $base = Find-Python
  if (-not $base) {
    Write-Host "Installing Python 3.12 (winget)..."
    winget install --id Python.Python.3.12 -e --scope user --accept-package-agreements --accept-source-agreements
    $base = Find-Python
    if (-not $base) { throw "Python 3.12 installed but not found. Close and reopen this window, then run setup again." }
  }
  Write-Host "Making the environment with $base"
  & $base -m venv $venv
}

& $py -m pip install --quiet --upgrade pip
Write-Host "Installing CPU torch (about 200 MB)..."
& $py -m pip install --quiet torch --index-url https://download.pytorch.org/whl/cpu
Write-Host "Installing audio libraries..."
& $py -m pip install --quiet -r (Join-Path $here "requirements.txt")

Write-Host "Self-test (a 3 second tone should come back as a valid reply)..."
$tmp = Join-Path $env:TEMP "alight-selftest.wav"
& $py -c "import numpy as np, soundfile as sf; t=np.linspace(0,3,66150,False); sf.write(r'$tmp', 0.3*np.sin(2*np.pi*440*t), 22050)"
$ErrorActionPreference = "Continue"  # recognise.py logs to stderr; 5.1 would treat that as fatal
$out = & $py (Join-Path $here "recognise.py") $tmp 2>$null
if ($LASTEXITCODE -ne 0 -or $out -notmatch '"success": true') { throw "Self-test failed. Run: $py chord-service\recognise.py <any audio file> to see the error." }
Remove-Item $tmp -ErrorAction SilentlyContinue
Write-Host "Done. Start the helper with:  `$env:ALIGHT_LOCAL_CHORDS='1'; npm run helper"
