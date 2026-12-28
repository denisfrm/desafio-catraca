# F06 Cancelamento de evento Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

Cancelar um evento muda o evento e todos os seus ingressos. Compra, gateway e check-in acontecem ao mesmo tempo, e nenhum deles pode deixar um ingresso válido para trás.

## Goals

- [ ] Depois do cancelamento, nenhum ingresso fica pendente ou confirmado.
- [ ] Nada que chegue depois muda esse resultado.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Devolver dinheiro de verdade, avisar compradores | PRD, Fora de escopo |
| Cancelar rascunho, desfazer cancelamento | R11 |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N2 | Um ingresso estornado ou cancelado liberar a entrada | X-18 |
| N4 | A resposta tardia do gateway mudar um ingresso de evento cancelado | F06-04 |

## External behavior

None - nenhum terceiro é chamado; o gateway é simulado dentro do produto.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |

**Open questions:** none

## Answers

- Q1 aprovação do PRD, com F06-AC01 (cancelar só depois de confirmar a ação): "Sim aprovo" - criteria F06-01, F06-20

## User Stories

### P1: Cancelar o evento ⭐ MVP

**User Story**: As a organizador, I want cancelar um evento publicado so that ele pare de vender e todos sejam estornados.

**Why P1**: R11.

**Acceptance Criteria**:

1. **F06-20** WHEN o dono usa "Cancelar evento" THEN o sistema SHALL mostrar uma página de confirmação que avisa que a ação é irreversível, sem cancelar ainda.
2. **F06-01** WHEN o dono confirma THEN o sistema SHALL deixar o evento `cancelled`; em rascunho ou evento já cancelado, SHALL responder 409 sem mudar nada.
3. **F06-02** WHILE o evento está cancelado o sistema SHALL mantê-lo fora da vitrine, recusar compra, edição e publicação, e não mostrar formulário de edição na página de gestão.
4. **F06-21** IF outro organizador, participante ou visitante envia o cancelamento THEN o sistema SHALL recusar sem mudar o evento.
5. **X-09** WHEN o evento é cancelado na página de gestão THEN o sistema SHALL tirá-lo da vitrine, zerar as vagas disponíveis e responder 409 a um formulário de edição que já estava aberto.

**Independent Test**: passos 12 e 13 do Fluxo do avaliador.

### P1: Destino dos ingressos ⭐ MVP

**User Story**: As a comprador, I want que meu ingresso reflita o cancelamento so that eu saiba que fui estornado.

**Why P1**: R11.

**Acceptance Criteria**:

1. **F06-03** WHEN o evento é cancelado THEN o sistema SHALL mudar, em até 10 segundos, os `confirmed` para `refunded` e os `pending` para `cancelled`, e manter os `declined`.
2. **F06-04** IF o gateway responde depois do cancelamento THEN o sistema SHALL manter o status de todos os ingressos do evento.
3. **F06-05** WHEN compras e respostas do gateway acontecem ao mesmo tempo que o cancelamento THEN o sistema SHALL terminar sem ingresso `pending` ou `confirmed` no evento, em cada uma de 10 repetições.
4. **X-10** WHEN o evento tem um ingresso confirmado e um pendente do cartão final 0003 e é cancelado THEN o sistema SHALL deixá-los `refunded` e `cancelled`, e mantê-los assim 45 s após a compra.
5. **X-17** WHEN o evento é cancelado THEN a API SHALL tirá-lo da listagem, responder 404 `event_not_available` à compra e mostrar `refunded` e `cancelled` na consulta dos ingressos.
6. **X-18** IF um código de evento cancelado é usado no check-in THEN o sistema SHALL exibir `Evento cancelado`, inclusive quando o cancelamento e o check-in são simultâneos e o cancelamento vence.

**Independent Test**: passo 14 do Fluxo do avaliador.

## Sources

- `docs/PRD.md` - critérios F06-AC01 a F06-AC05, X09, X10, X17 e X18
- `docs/BRIEF.md` - R11
