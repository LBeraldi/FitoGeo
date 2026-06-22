param(
  [switch]$Docker
)

$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot

function Stop-Port($port) {
  $matches = netstat -ano | Select-String ":$port"
  foreach ($match in $matches) {
    if ($match.ToString() -notmatch '\sLISTENING\s') { continue }
    $parts = ($match.ToString() -replace '^\s+', '') -split '\s+'
    $processId = [int]$parts[-1]
    if ($processId -ne 0) {
      try {
        Stop-Process -Id $processId -Force -ErrorAction Stop
        Write-Host "Stopped process $processId on port $port" -ForegroundColor DarkGray
      } catch {}
    }
  }
}

Write-Host "Stopping GeoFito local processes..." -ForegroundColor Cyan
foreach ($p in @(3001, 8081, 8082, 8083, 19000, 19001, 19002)) {
  Stop-Port $p
}

if ($Docker) {
  Write-Host "Stopping Docker Compose services..." -ForegroundColor Cyan
  Push-Location $root
  docker compose down
  Pop-Location
}

Write-Host "Done." -ForegroundColor Green
