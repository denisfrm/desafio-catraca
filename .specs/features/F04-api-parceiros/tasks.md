# F04-api-parceiros Tasks

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"
**Slice gate**: `bash scripts/gates.sh tests/f04`
**Run all**: `bash scripts/gates.sh tests/f04`
**Build**: `npm run gates`

## Slices

- [x] **S1** Chave e listagem - F04-02, F04-04, X-03, X-05
- [x] **S2** Compra com a ordem dos erros - F04-01, F04-03, F04-20
- [x] **S3** Consulta e encontro com a vitrine - F04-05, X-06
- [x] **S4** Rajada por HTTP - F04-06

## Handoff

**Settled mid-build:** `maxParamLength` aumentado em `src/app.ts`. Com o padrão, um id com mais de 100 caracteres recebia 414 do Fastify antes dos hooks, em vez de 401, 422 ou 404. Pelo mesmo motivo, `rewriteUrl` escapa o trecho do caminho com codificação percentual inválida, que recebia 400.
**Dispatched:** none
