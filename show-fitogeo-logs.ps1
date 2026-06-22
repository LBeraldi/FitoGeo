param(
  [ValidateSet('expo', 'backend', 'all')]
  [string]$Target = 'expo',
  [int]$Tail = 120,
  [switch]$Follow
)

$Host.UI.RawUI.WindowTitle = 'GeoFito Logs'

$root = $PSScriptRoot
$logs = Join-Path $root 'logs'

function Show-Log($name) {
  $file = Join-Path $logs "$name-latest.log"
  if (-not (Test-Path $file)) {
    Write-Host "No $name log found at $file" -ForegroundColor Yellow
    return
  }

  Write-Host ""
  Write-Host "== $file" -ForegroundColor Cyan
  if ($Follow) {
    Get-Content -LiteralPath $file -Tail $Tail -Wait
  } else {
    Get-Content -LiteralPath $file -Tail $Tail
  }
}

if ($Target -eq 'all') {
  Show-Log 'expo'
  Show-Log 'backend'
} else {
  Show-Log $Target
}
