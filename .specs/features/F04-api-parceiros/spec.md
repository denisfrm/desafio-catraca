# F04 API de parceiros Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

Parceiros vendem ingressos por uma API de contrato fixo. Ela precisa usar a mesma compra e as mesmas vagas da vitrine, ou os dois canais voltam a discordar.

## Goals

- [ ] As três rotas seguem o contrato do brief campo a campo.
- [ ] Nenhuma regra de venda é reescrita aqui.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Limite de requisições, várias chaves | PRD, Fora de escopo |
| Paginação da listagem | O contrato fixo devolve uma lista simples |
| Chave de idempotência na compra | O contrato fixo não prevê; cada POST é uma compra |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Vender acima da lotação pela API | F04-06 |

## External behavior

None - o parceiro chama o produto; o produto não chama nenhum terceiro.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| `cardNumber` enviado como número JSON | 422 `invalid_request` | O exemplo do contrato usa string | y - Q2 |

**Open questions:** none

## Answers

- Q1 aprovação do PRD: "Sim aprovo" - criteria F04-01, F04-05
- Q2 aprovação das specs com os padrões da tabela acima: "Sim, aprovo tudo" - criteria F04-20

## User Stories

### P1: Autenticação por chave ⭐ MVP

**User Story**: As a parceiro, I want me autenticar por chave so that só eu venda em meu nome.

**Why P1**: toda rota exige a chave.

**Acceptance Criteria**:

1. **F04-02** IF `X-Api-Key` falta ou é inválida THEN o sistema SHALL responder 401 com `{"error":"unauthorized"}` nas três rotas, antes de olhar corpo, evento ou ingresso.
2. **X-03** WHEN a chave de parceiro da seed é enviada THEN o sistema SHALL aceitar as três rotas.

**Independent Test**: chamar as três rotas sem chave, com chave errada e com a certa.

### P1: Listar e comprar ⭐ MVP

**User Story**: As a parceiro, I want listar eventos e comprar so that eu venda ingressos no meu canal.

**Why P1**: é a função da API.

**Acceptance Criteria**:

1. **F04-04** WHEN o parceiro chama `GET /api/partner/events` THEN o sistema SHALL responder 200 só com eventos publicados e não cancelados, cada um com exatamente `id`, `name`, `startsAt` (ISO 8601 com `-03:00`), `priceCents` e `availableSeats`; sem eventos, `[]`.
2. **F04-01** WHEN o parceiro envia compra válida THEN o sistema SHALL responder 202 com exatamente `ticketId`, `code` e `status` igual a `pending`, sem esperar o gateway.
3. **F04-03** IF a compra tem mais de um erro THEN o sistema SHALL responder o primeiro desta ordem: 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out`.
4. **F04-20** IF o corpo falta, não é JSON válido, não é objeto, tem e-mail mal formado ou `cardNumber` que não é string de 16 dígitos THEN o sistema SHALL responder 422 com `{"error":"invalid_request"}` sem criar ingresso.
5. **F04-06** WHEN 30 compras simultâneas chegam por HTTP a um evento de lotação 5 THEN o sistema SHALL responder exatamente 5 vezes 202 e 25 vezes 409, em cada um de 5 eventos novos.
6. **X-05** WHEN o organizador publica um evento THEN a listagem SHALL trazê-lo com preço e vagas iguais aos da vitrine.

**Independent Test**: passos 4, 6, 7 e 15 do Fluxo do avaliador.

### P1: Consultar ingresso ⭐ MVP

**User Story**: As a parceiro, I want consultar um ingresso so that eu informe o comprador.

**Why P1**: a compra responde antes do gateway.

**Acceptance Criteria**:

1. **F04-05** WHEN o parceiro consulta um ingresso de qualquer canal THEN o sistema SHALL responder 200 com exatamente `ticketId`, `code`, `eventId`, `status` e `checkedIn`; ingresso inexistente SHALL responder 404 com `{"error":"ticket_not_found"}`.
2. **X-06** WHEN há compras nos dois canais THEN a compra da vitrine SHALL reduzir `availableSeats`, a da API SHALL esgotar a vitrine, e a consulta SHALL mostrar o status depois da resposta do gateway.

**Independent Test**: passos 8 e 16 do Fluxo do avaliador.

## Sources

- `docs/PRD.md` - critérios F04-AC01 a F04-AC06, X03, X05 e X06
- `docs/BRIEF.md` - API de parceiros (contrato fixo)
