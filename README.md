# GeoFito

GeoFito é um aplicativo mobile de inteligência ambiental para apoio em campo. O MVP combina identificação visual de espécies vegetais, contexto de bioma/município/UF, histórico, PDF de ficha técnica, assistente ambiental e mapa orientativo de legislação/licenciamento.

> Importante: identificações, respostas do assistente e informações legais são orientativas. O app não substitui botânico, agrônomo, biólogo, laudo técnico, receituário, autorização oficial ou consulta formal ao órgão ambiental competente.

## Principais Recursos

- Identificação de espécies vegetais por foto usando Pl@ntNet.
- Upload de até 5 fotos da mesma espécie, com marcação de órgão: folha, flor, fruto, caule/casca ou automático.
- Regra de localização segura: foto tirada pela câmera pode usar GPS como contexto; foto importada da galeria não usa a localização atual como prova de origem.
- Detecção de bioma, estado e município por localização.
- Histórico de identificações por usuário.
- Ficha completa e geração de PDF.
- Assistente GeoFito para dúvidas sobre CAR, Reserva Legal, APP, licenciamento, identificação e manejo inicial.
- Login com email/senha, visitante e Google OAuth.
- Perfil com modo Proprietário ou Agrônomo.
- Feedback de identificação: confirmado, incorreto ou incerto.

## Stack

| Camada                | Tecnologia                              |
| --------------------- | --------------------------------------- |
| Mobile                | React Native, Expo SDK 54, Expo Router  |
| Estado                | Zustand + AsyncStorage                  |
| Backend               | Node.js, Express, TypeScript            |
| Banco                 | PostgreSQL/PostGIS + Prisma             |
| Identificação vegetal | Pl@ntNet API                            |
| IA opcional           | Anthropic Claude multimodal             |
| Login Google          | expo-auth-session + google-auth-library |
| Upload/imagem         | Multer + Sharp                          |
| PDF                   | expo-print + expo-sharing               |
| Infra local           | Docker Compose                          |

## Estrutura

```text
FitoGeo/
├── backend/                 API Express, Prisma e integrações externas
│   ├── prisma/
│   └── src/
├── mobile/                  App Expo/React Native
│   ├── app/
│   ├── assets/
│   ├── constants/
│   ├── services/
│   └── stores/
├── docker-compose.yml       Postgres/PostGIS, Redis e Adminer
├── start-dev.ps1            Helper local de desenvolvimento
└── sync-fotos-emulador.ps1  Helper para copiar fotos ao emulador
```

## Requisitos

- Node.js 22 ou compatível com o projeto.
- npm.
- Docker Desktop.
- Expo Go no celular, ou emulador Android/iOS.
- Conta e chave Pl@ntNet.
- Para login Google real: projeto no Google Cloud Console com OAuth Client IDs.

## Configuração Local

### 1. Banco e serviços

```powershell
docker compose up -d
```

Serviços locais:

- PostgreSQL/PostGIS: `localhost:5433`
- Redis: `localhost:6379`
- Adminer: `http://localhost:8080`

### 2. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
npx prisma generate
npx prisma migrate deploy
npm run dev
```

API:

```text
http://localhost:3001
```

Health:

```text
http://localhost:3001/health
```

### 3. Mobile

```powershell
cd mobile
npm install
Copy-Item .env.example .env
npx expo start --host lan --port 8082
```

Em desenvolvimento, o app descobre o host do Expo e chama a API em:

```text
http://<host-do-expo>:3001/api
```

## Variáveis De Ambiente

### Backend

Crie `backend/.env` a partir de `backend/.env.example`.

| Variável                    | Descrição                                                     |
| --------------------------- | ------------------------------------------------------------- |
| `DATABASE_URL`              | URL do Postgres.                                              |
| `JWT_SECRET`                | Segredo para JWT interno do GeoFito.                          |
| `JWT_EXPIRES_IN`            | Expiração dos tokens.                                         |
| `UPLOAD_DIR`                | Pasta local para imagens recebidas.                           |
| `MAX_FILE_SIZE`             | Tamanho máximo de upload.                                     |
| `PLANTNET_API_KEY`          | Chave da API Pl@ntNet.                                        |
| `PLANTNET_PROJECT`          | Projeto Pl@ntNet principal, ex.: `k-brazil`.                  |
| `PLANTNET_FALLBACK_PROJECT` | Projeto fallback, ex.: `all`.                                 |
| `ANTHROPIC_API_KEY`         | Opcional. Usado como fallback avançado.                       |
| `AI_DEMO_FALLBACK`          | Permite fallback local/demonstração quando IA externa falhar. |
| `GOOGLE_WEB_CLIENT_ID`      | Client ID web autorizado no backend.                          |
| `GOOGLE_ANDROID_CLIENT_ID`  | Client ID Android autorizado no backend.                      |
| `GOOGLE_IOS_CLIENT_ID`      | Client ID iOS autorizado no backend.                          |
| `GOOGLE_EXPO_CLIENT_ID`     | Client ID extra, se usar fluxo/proxy específico.              |

### Mobile

Crie `mobile/.env` a partir de `mobile/.env.example`.

| Variável                               | Descrição                                     |
| -------------------------------------- | --------------------------------------------- |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`     | Client ID web para Expo/web.                  |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Client ID Android para Expo Go/build Android. |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`     | Client ID iOS para Expo Go/build iOS.         |

Arquivos `.env` não devem ser versionados.

## Login Com Google

O app usa o Google apenas para confirmar identidade. Depois que o `id_token` é validado no backend, o GeoFito cria ou encontra o usuário e emite um JWT interno. Isso mantém o restante do sistema simples: identificações, histórico, chats, propriedades e feedbacks continuam vinculados ao `userId` do GeoFito.

Fluxo:

1. Mobile abre login Google via `expo-auth-session`.
2. Google retorna `id_token`.
3. Mobile envia `idToken` para `POST /api/auth/google`.
4. Backend valida o token com `google-auth-library`.
5. Backend cria/vincula usuário por `googleId` ou email verificado.
6. Backend devolve `{ user, token }`.
7. Mobile salva token e usuário no AsyncStorage.

Para configurar no Google Cloud Console:

- Crie um projeto.
- Configure a tela de consentimento OAuth.
- Crie OAuth Client IDs para Web, Android e iOS conforme as plataformas que serão testadas.
- Preencha `backend/.env` e `mobile/.env`.
- Reinicie backend e Expo depois de mudar `.env`.

## Fluxo De Identificação

- O usuário pode enviar de 1 a 5 fotos da mesma planta.
- Cada foto pode ser classificada como `Auto`, `Folha`, `Flor`, `Fruto` ou `Caule`.
- O backend envia as imagens ao Pl@ntNet e usa fallback de projeto quando necessário.
- A confiança baixa é exibida ao usuário com recomendação de nova coleta.
- O resultado salvo contém imagens, fontes, localização usada, bioma, estado e informações taxonômicas.

### Uso Da Localização

- Foto tirada pela câmera do app: localização atual pode ser usada como contexto de ocorrência.
- Foto escolhida da galeria: localização atual não é usada para restringir a análise.
- O backend também valida essa regra antes de salvar.

## Assistente GeoFito

O assistente responde em português sobre:

- CAR.
- Reserva Legal.
- APP.
- Licenciamento/supressão.
- Como fotografar melhor uma espécie.
- Manejo inicial de pragas/doenças.
- Geração de ficha/PDF.

Quando `ANTHROPIC_API_KEY` não está configurada, o backend usa um fallback local útil. Com imagem no chat, o assistente tenta aproveitar o Pl@ntNet.

## Endpoints

### Auth

```text
POST  /api/auth/register
POST  /api/auth/login
POST  /api/auth/google
GET   /api/auth/profile
PATCH /api/auth/profile
```

### Identificações

```text
POST   /api/identifications
GET    /api/identifications
GET    /api/identifications/:id
POST   /api/identifications/:id/feedback
DELETE /api/identifications/:id
```

### Chat

```text
POST   /api/chat/sessions
GET    /api/chat/sessions
GET    /api/chat/sessions/:id
POST   /api/chat/message
DELETE /api/chat/sessions/:id
```

### Biomas

```text
GET /api/biomes/detect?lat=...&lon=...
GET /api/biomes/detect-ip
GET /api/biomes
GET /api/biomes/:name
```

### Legislação

```text
GET /api/legislation
GET /api/legislation/:biome
GET /api/legislation/licensing/:stateCode
GET /api/legislation/search?q=...
```

## Scripts Úteis

Backend:

```powershell
npm run dev
npm run build
npx prisma generate
npx prisma migrate deploy
```

Mobile:

```powershell
npx expo start --host lan --port 8082
npx tsc --noEmit
```

Raiz:

```powershell
docker compose up -d
docker compose down
```

### Execucao Com Logs Locais

Para evitar QR Code apontando para `127.0.0.1` e para salvar erros do Expo/Metro em arquivo:

```powershell
.\stop-fitogeo.ps1
.\start-fitogeo.ps1
```

O script detecta o IP da rede, define `REACT_NATIVE_PACKAGER_HOSTNAME` e inicia o Expo na porta `8082`.

Logs locais:

```powershell
.\show-fitogeo-logs.ps1
.\show-fitogeo-logs.ps1 -Follow
.\show-fitogeo-logs.ps1 -Target all
```

Arquivos gerados:

```text
logs/expo-latest.log
logs/backend-latest.log
```

Para usar banco/backend local:

```powershell
.\start-fitogeo.ps1 -WithDocker -UseLocalBackend
```

Para consultar logs remotos enviados pelo app:

```powershell
$env:CLIENT_LOG_ACCESS_TOKEN="token-configurado-no-render"
.\get-client-logs.ps1 -Limit 50
```

## Operacao Do MVP

Documentos de apoio:

- `docs/DEPLOYMENT.md`: deploy no Render, variaveis de ambiente, logs remotos e APK.
- `docs/GIT_WORKFLOW.md`: fluxo de branches, commits e validacao.
- `docs/QGIS_PLUGIN.md`: proposta inicial do plugin QGIS para bacia hidrografica e vazao especifica.

Branches recomendadas:

- `main`: producao e deploy automatico.
- `develop`: integracao das proximas alteracoes.
- `release/mvp`: linha estabilizada para testes do MVP.

## Validação Antes De Commit

```powershell
cd backend
npm run build

cd ..\mobile
npx tsc --noEmit
```

## Publicação E Testes Externos

Antes de publicar para usuários externos:

- Hospedar backend com HTTPS.
- Usar Postgres gerenciado.
- Migrar uploads para storage privado.
- Configurar Client IDs OAuth de produção.
- Gerar builds EAS para Android/iOS.
- Revisar termos, privacidade e LGPD com responsável jurídico.
- Revisar textos legais e fontes com especialista.
- Monitorar erros, baixa confiança e feedbacks.

## Segurança

- Não versionar `.env`.
- Não colocar chaves reais em README, issues ou commits.
- Validar `id_token` Google sempre no backend.
- Usar `JWT_SECRET` forte em produção.
- Tratar fotos como dado potencialmente sensível.

## Limitações Do MVP

- Identificação vegetal depende da qualidade das fotos e da cobertura do Pl@ntNet.
- O assistente local é orientativo e não substitui consulta técnica.
- Mapas e regras de licenciamento ainda precisam revisão jurídica/ambiental antes de uso oficial.
- Para uso offline e notificações, há apenas estrutura inicial planejada.
