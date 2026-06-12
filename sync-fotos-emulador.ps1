param(
  [switch]$Watch,
  [int]$IntervalSeconds = 5
)

$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$sourceDir = Join-Path $root 'FotosParaGeoFito'
$androidDir = '/sdcard/Pictures/GeoFito'
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$extensions = @('.jpg', '.jpeg', '.png')
$synced = @{}

function Write-Info([string]$message) {
  $timestamp = Get-Date -Format 'HH:mm:ss'
  Write-Host "[$timestamp] $message"
}

function Get-SafeRemoteName([System.IO.FileInfo]$file) {
  $baseName = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
  $safeBaseName = $baseName -replace '[^A-Za-z0-9_.-]', '_'
  if ([string]::IsNullOrWhiteSpace($safeBaseName)) {
    $safeBaseName = 'foto'
  }
  return "$safeBaseName$($file.Extension.ToLowerInvariant())"
}

function Assert-Ready {
  if (!(Test-Path $adb)) {
    throw "adb.exe nao encontrado em $adb"
  }

  New-Item -ItemType Directory -Force -Path $sourceDir | Out-Null

  $devices = & $adb devices
  if (!($devices -match '\sdevice$')) {
    throw "Nenhum Android Emulator conectado. Abra o emulador antes de sincronizar."
  }

  & $adb shell "mkdir -p $androidDir" | Out-Null
}

function Sync-Photos {
  Assert-Ready

  $files = Get-ChildItem -LiteralPath $sourceDir -File |
    Where-Object { $extensions -contains $_.Extension.ToLowerInvariant() }

  if (!$files) {
    Write-Info "Nenhuma imagem encontrada. Coloque arquivos JPG/JPEG/PNG em: $sourceDir"
    return
  }

  foreach ($file in $files) {
    $fingerprint = "$($file.Length):$($file.LastWriteTimeUtc.Ticks)"
    if ($synced[$file.FullName] -eq $fingerprint) {
      continue
    }

    $remoteName = Get-SafeRemoteName $file
    $remotePath = "$androidDir/$remoteName"

    Write-Info "Enviando $($file.Name) para a galeria do emulador..."
    & $adb push $file.FullName $remotePath | Out-Null
    & $adb shell "am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file://$remotePath" | Out-Null

    $synced[$file.FullName] = $fingerprint
    Write-Info "Pronto: $remotePath"
  }
}

if ($Watch) {
  Write-Info "Observando pasta: $sourceDir"
  Write-Info "Destino Android: $androidDir"
  while ($true) {
    try {
      Sync-Photos
    } catch {
      Write-Info "Erro: $($_.Exception.Message)"
    }
    Start-Sleep -Seconds $IntervalSeconds
  }
}

Sync-Photos
