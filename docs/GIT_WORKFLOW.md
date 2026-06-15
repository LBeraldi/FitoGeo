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
