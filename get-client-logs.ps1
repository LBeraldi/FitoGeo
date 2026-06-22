param(
  [string]$ApiOrigin = 'https://fitogeo.onrender.com',
  [string]$Token = $env:CLIENT_LOG_ACCESS_TOKEN,
  [int]$Limit = 50
)

if (-not $Token) {
  Write-Host "CLIENT_LOG_ACCESS_TOKEN is required to read production logs." -ForegroundColor Yellow
  Write-Host "Example:" -ForegroundColor DarkGray
  Write-Host '  $env:CLIENT_LOG_ACCESS_TOKEN="your-token"' -ForegroundColor DarkGray
  Write-Host "  .\get-client-logs.ps1 -Limit 50" -ForegroundColor DarkGray
  exit 1
}

$url = "$ApiOrigin/api/client-logs?limit=$Limit&token=$Token"

try {
  $response = Invoke-RestMethod -Uri $url -Method Get -TimeoutSec 30
  $response.logs | Select-Object createdAt, level, event, message, route, platform | Format-Table -Wrap
} catch {
  Write-Host "Could not read client logs: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
