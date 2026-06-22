# Fluxo Git

## Branches

```text
main          producao; deploy automatico no Render
develop       integracao das proximas mudancas
release/mvp   linha estabilizada para testes do MVP
feature/*     novas funcionalidades
fix/*         correcoes pequenas
chore/*       organizacao, docs, infra e manutencao
```

## Regra Pratica

1. Criar branch a partir de `develop`.
2. Fazer commits pequenos e descritivos.
3. Validar backend e mobile antes de merge.
4. Mergear em `develop`.
5. Quando estiver pronto para publicar, mergear `develop` em `main`.
6. Atualizar `release/mvp` quando o build estiver testavel.

## Rotina De Organizacao

Use `develop` para integrar melhorias ainda em validacao. Para mudancas pequenas de documentacao, scripts locais e organizacao do projeto, prefira commits diretos em `develop` com prefixo conceitual de manutencao, por exemplo:

```text
Document local dev helpers
Add GeoFito local startup scripts
```

Use `feature/*` quando houver nova funcionalidade de produto ou backend, `fix/*` para correcoes objetivas e `chore/*` para manutencao mais longa que precise de revisao antes de entrar em `develop`.

Antes de push, revise sempre:

```powershell
git status --short
git diff --stat
```

## Validacao Antes De Push

Backend:

```powershell
cd backend
npm run build
```

Mobile:

```powershell
cd mobile
npx tsc --noEmit
```

## Padrao De Commit

Use mensagens curtas no imperativo:

```text
Add mobile error logging
Fix identification upload handling
Document Render deployment
```

## Segredos

Nunca commitar:

```text
.env
chaves de API
senhas do Supabase
tokens do Render
arquivos de keystore/certificados
```

Arquivos de log locais em `logs/` e arquivos `.env` ficam ignorados pelo Git. Scripts PowerShell de apoio podem ser versionados quando nao contiverem tokens, senhas ou caminhos pessoais sensiveis.
