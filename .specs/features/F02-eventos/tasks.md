# F02-eventos Tasks

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"
**Slice gate**: `bash scripts/gates.sh tests/f02`
**Run all**: `bash scripts/gates.sh tests/f02`
**Build**: `npm run gates`

## Slices

- [x] **S1** Criar um evento válido e vê-lo na página de gestão e na lista do dono - F02-01, F02-07, F02-08, X-01
- [x] **S2** Validação e formato dos campos - F02-02, F02-20, F02-21, F02-23, F02-24
- [x] **S3** Publicar e vitrine - F02-03, F02-04, F02-22, F02-25, F02-26
- [x] **S4** Vagas e lotação mínima - F02-05, F02-06
- [ ] **S5** Evento alheio - F02-09

## Handoff

**Settled mid-build:**

- `renderManagePage` recebe `ctx` com `user` além de `db` e `event`, porque o layout mostra a navegação de quem está logado. As seções continuam recebendo `ManageContext`.
- A edição não entra em `sections`: ela precisa dos valores e erros do formulário, que a assinatura de `ManageSection` não carrega. `renderManagePage` a coloca depois das seções.

**Dispatched:** none
