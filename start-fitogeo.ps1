param(
  [int]$Port = 8082,
  [switch]$UseLocalBackend,
  [switch]$WithDocker,
  [switch]$Online
)

$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot
$mobile = Join-Path $root 'mobile'
$backend = Join-Path $root 'backend'
$logs = Join-Path $root 'logs'

New-Item -ItemType Directory -Force -Path $logs | Out-Null

function Write-Step($message) {
  Write-Host ""
  Write-Host "== $message" -ForegroundColor Cyan
}

function Stop-Port($port) {
  $matches = netstat -ano | Select-String ":$port"
  foreach ($match in $matches) {
    if ($match.ToString() -notmatch '\sLISTENING\s') { continue }
    $parts = ($match.ToString() -replace '^\s+', '') -split '\s+'
    $processId = [int]$parts[-1]
    if ($processId -ne 0) {
      try {
        Stop-Process -Id $processId -Force -ErrorAction Stop
      } catch {}
    }
  }
}

function Get-LanIp {
  $ips = @()

  try {
    $ips += Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
      Where-Object {
        $_.IPAddress -notlike '127.*' -and
        $_.IPAddress -notlike '169.254.*'
      } |
      Select-Object -ExpandProperty IPAddress
  } catch {}

  if (-not $ips.Count) {
    $ips += ipconfig |
      Where-Object { $_ -match 'IPv4' } |
      ForEach-Object {
        if ($_ -match '(\d{1,3}\.){3}\d{1,3}') { $Matches[0] }
      }
  }

  $usable = $ips |
    Where-Object {
      $_ -match '^(\d{1,3}\.){3}\d{1,3}$' -and
      $_ -notlike '0.*' -and
      $_ -notlike '127.*' -and
      $_ -notlike '169.254.*' -and
      $_ -notlike '255.*' -and
      $_ -ne '192.168.56.1'
    } |
    Select-Object -Unique

  $preferred = $usable | Where-Object { $_ -like '192.168.*' } | Select-Object -First 1
  if (-not $preferred) {
    $preferred = $usable | Where-Object { $_ -like '10.*' } | Select-Object -First 1
  }
  if (-not $preferred) {
    $preferred = $usable | Where-Object { $_ -notlike '172.*' } | Select-Object -First 1
  }

  if ($preferred) { return $preferred }

  return ($usable | Select-Object -First 1)
}

Write-Step "Stopping old GeoFito dev servers"
foreach ($p in @(3001, 8081, 8082, 8083, 19000, 19001, 19002)) {
  Stop-Port $p
}

if ($WithDocker -or $UseLocalBackend) {
  Write-Step "Starting Docker services"
  docker compose up -d
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Docker is not accessible. Open Docker Desktop and run this script again if you need the local database." -ForegroundColor Yellow
  }
}

if ($UseLocalBackend) {
  Write-Step "Starting local backend"
  $backendLog = Join-Path $logs 'backend-latest.log'
  $backendCommand = @"
Set-Location -LiteralPath '$backend'
`$env:NODE_ENV='development'
npm run dev 2>&1 | Tee-Object -FilePath '$backendLog'
"@
  Start-Process powershell.exe -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $backendCommand)
  Start-Sleep -Seconds 6
}

$lanIp = Get-LanIp
if (-not $lanIp) {
  Write-Host "Could not detect the LAN IP. Check your Wi-Fi connection." -ForegroundColor Red
  exit 1
}

$expoLog = Join-Path $logs 'expo-latest.log'
$modeArg = if ($Online) { '' } else { '--offline' }

Write-Step "Starting Expo"
Write-Host "LAN IP: $lanIp" -ForegroundColor Green
Write-Host "Expo URL: exp://$lanIp`:$Port" -ForegroundColor Green
Write-Host "Log file: $expoLog" -ForegroundColor Green

$expoCommand = @"
`$Host.UI.RawUI.WindowTitle='GeoFito QR - Expo'
`$env:REACT_NATIVE_PACKAGER_HOSTNAME='$lanIp'
`$env:EXPO_NO_TELEMETRY='1'
Set-Location -LiteralPath '$mobile'
npx expo start --port $Port --clear --max-workers 1 $modeArg 2>&1 | Tee-Object -FilePath '$expoLog'
"@

Start-Process powershell.exe -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $expoCommand)

Start-Sleep -Seconds 12

try {
  $manifest = Invoke-WebRequest -Uri "http://localhost:$Port" -UseBasicParsing -TimeoutSec 10
  if ($manifest.Content -match [regex]::Escape("$lanIp`:$Port")) {
    Write-Host "Expo manifest OK: using $lanIp`:$Port" -ForegroundColor Green
  } elseif ($manifest.Content -match '127\.0\.0\.1') {
    Write-Host "Expo manifest is using 127.0.0.1. Close Expo and run this script again." -ForegroundColor Red
  } else {
    Write-Host "Expo responded, but the manifest IP could not be confirmed." -ForegroundColor Yellow
  }
} catch {
  Write-Host "Expo did not respond yet. Check the Expo window or run .\show-fitogeo-logs.ps1 -Follow." -ForegroundColor Yellow
}
