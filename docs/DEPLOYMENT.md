# Deploy Do GeoFito

Este documento resume o caminho atual para rodar o MVP sem depender do computador local.

## Backend

O backend de producao roda no Render:

```text
https://fitogeo.onrender.com
```

O Render deve apontar para o repositorio GitHub e usar:

```text
Root Directory: backend
Build Command: npm ci && npx prisma generate && npm run build
Pre-Deploy Command: npx prisma migrate deploy
Start Command: npm start
Health Check Path: /health
```

## Variaveis Principais Do Render

Use a connection string do Supabase em modo Session Pooler sempre que possivel. A URL direta `db.<project>.supabase.co:5432` pode falhar em alguns ambientes.

```env
NODE_ENV=production
DATABASE_URL=postgresql://postgres.PROJECT_REF:SENHA@aws-0-REGIAO.pooler.supabase.com:5432/postgres
JWT_SECRET=troque-por-uma-chave-forte
JWT_EXPIRES_IN=7d
CLIENT_LOG_ACCESS_TOKEN=troque-por-um-token-forte
CLIENT_LOG_EXPOSE_ERRORS=false

UPLOAD_DIR=/tmp/geofito/uploads
MAX_FILE_SIZE=10485760

PLANTNET_API_KEY=sua-chave-plantnet
PLANTNET_API_URL=https://my-api.plantnet.org/v2
PLANTNET_PROJECT=k-brazil
PLANTNET_FALLBACK_PROJECT=all
PLANTNET_LANGUAGE=pt
PLANTNET_RESULTS=5
PLANTNET_MIN_SCORE=0.05
PLANTNET_ACCEPT_SCORE=0.12

AI_DEMO_FALLBACK=true
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-20250514
```

## Logs De Erro Do App

O mobile envia erros para:

```text
POST /api/client-logs
```

Para consultar os logs pelo navegador:

```text
https://fitogeo.onrender.com/api/client-logs?token=SEU_CLIENT_LOG_ACCESS_TOKEN&limit=50
```

Ou pelo helper local:

```powershell
$env:CLIENT_LOG_ACCESS_TOKEN="token-configurado-no-render"
.\get-client-logs.ps1 -Limit 50
```

Se o banco estiver indisponivel, o backend ainda escreve o payload do erro nos logs do Render com o prefixo:

```text
[ClientLog]
```

## Execucao Local Com Logs

Para iniciar o ambiente mobile de desenvolvimento com IP de rede fixado para o Expo e logs locais:

```powershell
.\stop-fitogeo.ps1
.\start-fitogeo.ps1
```

O script inicia o Expo na porta `8082`, define `REACT_NATIVE_PACKAGER_HOSTNAME` com o IP LAN detectado e grava a saida em:

```text
logs/expo-latest.log
```

Para rodar tambem Docker e backend local:

```powershell
.\start-fitogeo.ps1 -WithDocker -UseLocalBackend
```

Nesse modo, a saida do backend fica em:

```text
logs/backend-latest.log
```

Para acompanhar logs:

```powershell
.\show-fitogeo-logs.ps1
.\show-fitogeo-logs.ps1 -Follow
.\show-fitogeo-logs.ps1 -Target all
```

## Mobile

O mobile usa esta variavel para falar com o backend publicado:

```env
EXPO_PUBLIC_API_ORIGIN=https://fitogeo.onrender.com
```

Para testar com Expo Go:

```powershell
cd mobile
npx expo start --host lan --port 8082 --clear
```

Para teste fora da mesma rede:

```powershell
npx expo start --tunnel --port 8082 --clear
```

## Android APK

O projeto inclui `mobile/eas.json` com o profile `preview`, que gera APK para teste interno:

```powershell
cd mobile
eas build -p android --profile preview
```

## Ponto Pendente Importante

Os uploads ainda usam pasta temporaria do backend. Para MVP externo mais confiavel, mover imagens para Supabase Storage.
