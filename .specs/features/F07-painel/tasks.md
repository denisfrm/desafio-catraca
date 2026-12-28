# F07-painel Tasks

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"
**Slice gate**: `bash scripts/gates.sh tests/f07`
**Run all**: `bash scripts/gates.sh tests/f07`
**Build**: `npm run gates`

## Slices

- [x] **S1** Painel com os seis números - F07-01..03, X-12
- [x] **S2** Encontros com lotação, API, check-in e cancelamento - X-11, X-13, X-14, X-15
- [x] **S3** Fluxo do avaliador por script - F07-20
  Where: `scripts/flow.sh`, `scripts/flow.mjs`, `package.json`, `README.md`

## Checks

**C1** - Os passos 1 a 17 do Fluxo do avaliador passam em um clone limpo (F07-20)
Proof: npm run flow

## Handoff

**Settled mid-build:** a rajada do passo 15 roda o comando do brief (`xargs` e `curl`), e não `fetch`, para cumprir o fluxo ao pé da letra. O resto de `flow.mjs` usa só `fetch`.
**Dispatched:** none
