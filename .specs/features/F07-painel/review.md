# F07 Painel do evento Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds
Uma seção na página de gestão com os seis números de R12, calculados por consulta a cada leitura. Entrega também `npm run flow`, um script que clona o projeto, sobe uma cópia isolada e executa os passos 1 a 17 do Fluxo do avaliador.

## How the system works today, per these files
F02 fornece `EventWithSeats.available` e a lista de seções; F01, `formatBRL`, os comandos e `CATRACA_PORT`. F03 grava `price_cents` na compra, F05 grava `checked_in_at` e F06 troca os status no cancelamento. Todos constam nos designs de origem.

## Findings

| ID | Severity | Where | Finding | Evidence | Smallest fix | Resolution |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Major | spec.md, User Stories (Produto inteiro) | F07-20 só vale contra um clone da main, mas AD-003 só permite o merge depois da avaliação aprovada. Se F07 for avaliada em uma branch, o script testa a main sem o painel, falha no passo 9 e a feature não pode ser aprovada nem mergeada. O design também não diz se o clone vem do repositório local ou do GitHub, então o commit testado pode não ser o avaliado. | spec.md:80; design.md:35; `.specs/STATE.md`, AD-003; `docs/PRD.md`, Waves, W5. | Mudar F07-20 para um clone limpo do commit avaliado, com nova execução na main após o merge, e declarar no design a origem do clone: o repositório local, no commit de HEAD. | fixed - spec.md F07-20 e design.md: clone local do commit de HEAD, repetido na main |
