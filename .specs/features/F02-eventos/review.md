# F02 Eventos e vagas Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds
Criação, edição e publicação de eventos pelo organizador dono, a vitrine pública e a página de gestão com URL própria, montada por seções. Define as tabelas `events` e `tickets` e a view `event_seats`, única fonte de vagas. Fornece a trava da linha do evento, usada por edição, compra, check-in e cancelamento.

## How the system works today, per these files
Depende de F01: `withTx`, `newId('evt')`, o escopo `/organizador`, `request.user`, `html`, `layout` e os formatos. Todos esses nomes constam no design de F01. F03 insere em `tickets`; F05, F06 e F07 acrescentam seções à página de gestão.

## Findings

| ID | Severity | Where | Finding | Evidence | Smallest fix | Resolution |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Blocker | design.md, Error Handling | A edição verifica o formato antes do dono e do estado. Assim, um formulário inválido recebe 422 mesmo quando o evento é de outro organizador, em que F02-09 exige 404, ou está cancelado, em que F02-22 exige 409. No segundo caso, reexibir o formulário também contraria F06-02. Além disso, `renderManagePage` precisa do evento, que `findOwned` não devolve a quem não é dono. | design.md:86 (ordem: formato, dono, estado, lotação) e 51; spec.md:62 e 103; F06 spec.md:53. | Mudar a ordem para dono, estado, formato, lotação, com dono e estado conferidos de novo dentro da trava. | fixed - design.md, Error Handling: dono, estado, formato, lotação; contract.md K18 e K19 |
