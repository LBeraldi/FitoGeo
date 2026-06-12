# GeoFito — Script de inicialização completo
# Uso: ./start-dev.ps1

$root = $PSScriptRoot
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  GeoFito — Iniciando ambiente de dev  " -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

# 1. Docker Desktop
Write-Host "[1/5] Verificando Docker Desktop..." -ForegroundColor Cyan
$dockerRunning = $false
try {
    docker info 2>$null | Out-Null
    $dockerRunning = $true
    Write-Host "      Docker já está rodando." -ForegroundColor Green
} catch {
    Write-Host "      Iniciando Docker Desktop..." -ForegroundColor Yellow
    Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe" -ErrorAction SilentlyContinue
    Write-Host "      Aguardando Docker (30s)..."
    Start-Sleep -Seconds 30
}

# 2. Serviços Docker (PostgreSQL + Redis + Adminer)
Write-Host "[2/5] Iniciando serviços Docker..." -ForegroundColor Cyan
docker compose -f "$root\docker-compose.yml" up -d 2>&1 | Out-Null
Write-Host "      PostgreSQL porta 5433 | Redis 6379 | Adminer http://localhost:8080" -ForegroundColor Green

# 3. Backend
Write-Host "[3/5] Iniciando backend (porta 3001)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$root\backend'; Write-Host '🌱 GeoFito Backend' -ForegroundColor Green; npm run dev"
) -WindowStyle Normal
Start-Sleep -Seconds 6

# 4. Emulador Android
Write-Host "[4/5] Iniciando emulador Android..." -ForegroundColor Cyan
$emulatorRunning = & $adb devices 2>$null | Select-String "emulator"
if ($emulatorRunning) {
    Write-Host "      Emulador já está rodando." -ForegroundColor Green
} else {
    Start-Process "$env:ANDROID_HOME\emulator\emulator.exe" -ArgumentList "-avd medium_phone -no-snapshot-load" -WindowStyle Minimized
    Write-Host "      Aguardando emulador bootar..."
    $timeout = 0
    do {
        Start-Sleep -Seconds 5; $timeout += 5
        $boot = & $adb shell getprop sys.boot_completed 2>$null
    } while ($boot -ne "1" -and $timeout -lt 90)
    Write-Host "      Emulador pronto!" -ForegroundColor Green
    # Habilitar localização e GPS mock (Brasília/Cerrado)
    & $adb shell settings put secure location_providers_allowed +gps,network 2>$null
    & $adb emu geo fix -47.9292 -15.7801 2>$null
}
# ADB reverse: mapeia portas do host para o emulador via localhost
& $adb reverse tcp:8081 tcp:8081 2>$null  # Metro bundler
& $adb reverse tcp:3001 tcp:3001 2>$null  # Backend API
Write-Host "      Portas mapeadas: Metro 8081 | API 3001" -ForegroundColor Green

# 5. Expo (app mobile)
Write-Host "[5/5] Iniciando Expo (mobile)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$root\mobile'; `$env:ANDROID_HOME='$env:LOCALAPPDATA\Android\Sdk'; Write-Host '📱 GeoFito Mobile' -ForegroundColor Green; npx expo start --android"
) -WindowStyle Normal

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Tudo iniciado!                       " -ForegroundColor Green
Write-Host "  Backend:  http://localhost:3001       " -ForegroundColor White
Write-Host "  Adminer:  http://localhost:8080       " -ForegroundColor White
Write-Host "  Expo Dev: http://localhost:8081       " -ForegroundColor White
Write-Host "========================================" -ForegroundColor Green
