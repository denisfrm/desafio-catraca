# F01-plataforma Tasks

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"
**Slice gate**: `bash scripts/gates.sh tests/f01`
**Run all**: `bash scripts/gates.sh tests/f01`
**Build**: `test ! -f package.json || npm run gates`

## Slices

- [x] **S1** Subir o app vazio, entrar com a conta da seed e rodar os gates - F01-04, F01-20, F01-23
  Where: `compose.yml`, `compose.gates.yml`, `Dockerfile`, `package.json`, `scripts/gates.sh`, `migrations/001_accounts.sql`, `src/`, `tests/support/app.ts`
- [x] **S2** Cadastro, sessão e sair - F01-05..07, F01-21, F01-22
- [x] **S3** Área de organizador fechada - F01-08
- [x] **S4** Subir, derrubar e subir de novo a partir de um clone limpo, com README e `AGENTS.md` - F01-01..03, F01-24
  Where: `scripts/check-env.sh`, `README.md`, `AGENTS.md`, `.gitignore`

## Checks

**C1** - Clone limpo sobe, os gates não tocam nos dados, derrubar encerra tudo e subir de novo preserva os dados (F01-01, F01-02, F01-03)
Proof: bash scripts/check-env.sh

## Handoff

**Settled mid-build:**

- `createSession(db, userId, days)` recebe a duração da sessão, porque `sessionDays` fica em `Config` e o ambiente é lido uma vez só.
- `buildApp(deps, {logger}?)` tem um segundo parâmetro opcional, para os testes rodarem sem log. O produto usa o padrão, com log.
**Dispatched:** none
