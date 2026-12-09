# One-time setup for running Alight entirely on this PC (no VPS, no Vercel).
#   powershell -ExecutionPolicy Bypass -File setup-all.ps1
# Installs Git, Node.js LTS, yt-dlp and FFmpeg with winget (only the ones that are missing),
# then npm ci, the piano samples, and the local chord recognition environment.
# Safe to re-run: every step is skipped or repeated harmlessly. Start the app afterwards with:
#   npm run alight

$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

function Step($text) { Write-Host ""; Write-Host "== $text" -ForegroundColor Cyan }
function Fail($text) { Write-Host ""; Write-Host "ERROR: $text" -ForegroundColor Red; exit 1 }
function Has($name) { return [bool](Get-Command $name -ErrorAction SilentlyContinue) }

# A winget install updates PATH for new windows only; pull the new value into this one.
function Refresh-Path {
  $machine = [Environment]::GetEnvironmentVariable("Path", "Machine")
  $user = [Environment]::GetEnvironmentVariable("Path", "User")
  $env:Path = (@($machine, $user) | Where-Object { $_ }) -join ";"
}

# command to look for, winget package id, display name
$tools = @(
  @{ Cmd = "git";    Id = "Git.Git";            Name = "Git" },
  @{ Cmd = "node";   Id = "OpenJS.NodeJS.LTS";  Name = "Node.js LTS" },
  @{ Cmd = "yt-dlp"; Id = "yt-dlp.yt-dlp";      Name = "yt-dlp" },
  @{ Cmd = "ffmpeg"; Id = "Gyan.FFmpeg";        Name = "FFmpeg" }
)

Step "Checking prerequisites"
Refresh-Path
$missing = @($tools | Where-Object { -not (Has $_.Cmd) })
if ($missing.Count -eq 0) {
  Write-Host "Git, Node.js, yt-dlp and FFmpeg are all installed."
} else {
  if (-not (Has "winget")) {
    $names = ($missing | ForEach-Object { $_.Name }) -join ", "
    Fail "Missing: $names, and winget is not available. Install 'App Installer' from the Microsoft Store (it provides winget), or install those tools by hand, then run this script again."
  }
  foreach ($t in $missing) {
    Write-Host "Installing $($t.Name) ($($t.Id))..."
    winget install --id $t.Id -e --accept-package-agreements --accept-source-agreements
    # winget exits non-zero when the package is already installed; the PATH check below is what counts.
    Refresh-Path
    if (-not (Has $t.Cmd)) {
      Fail "$($t.Name) was installed but '$($t.Cmd)' is not on PATH yet. Close this window, open a new PowerShell, and run setup-all.ps1 again."
    }
  }
}

$nodeMajor = [int](& node -p "process.versions.node.split('.')[0]")
if ($nodeMajor -lt 20) { Fail "Node.js $nodeMajor is too old. Run: winget upgrade OpenJS.NodeJS.LTS, then open a new PowerShell and run this again." }

Step "Installing app packages (npm ci)"
& npm ci
if ($LASTEXITCODE -ne 0) { Fail "npm ci failed. Read the message above; running this script again is safe." }

Step "Fetching the piano sounds"
& npm run fetch:samples
if ($LASTEXITCODE -ne 0) { Fail "Fetching the piano sounds failed (needs internet). Run: npm run fetch:samples" }

Step "Setting up local chord recognition (about 1.5 GB, a few minutes)"
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "chord-service\setup.ps1")
if ($LASTEXITCODE -ne 0) { Fail "Chord recognition setup failed. Run: powershell -ExecutionPolicy Bypass -File chord-service\setup.ps1" }

Write-Host ""
Write-Host "All set. Start Alight with:  npm run alight   then open http://localhost:5173" -ForegroundColor Green
