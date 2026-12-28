# F06 Cancelamento de evento Design

**Spec**: `.specs/features/F06-cancelamento/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

O evento e todos os ingressos mudam em uma única transação, sob a trava do evento. Quando a página responde, R11 já foi cumprida: não há tarefa em segundo plano.

```mermaid
sequenceDiagram
  participant O as Organizador
  participant C as cancelEvent
  participant D as Postgres
  participant W as Worker do gateway
  O->>C: confirma o cancelamento
  C->>D: BEGIN, trava o evento
  C->>D: evento = cancelled
  C->>D: confirmed vira refunded, pending vira cancelled
  C->>D: COMMIT
  W->>D: UPDATE ... WHERE status = pending
  Note over W,D: zero linhas, nada muda
```

## Code Reuse Analysis

| Component | Location | How to Use |
| --- | --- | --- |
| Trava e dono | `src/events/events.ts` | `lockEvent`, `findOwned` |
| Recusa de edição e publicação | `updateEvent`, `publishEvent` | já tratam `cancelled` |
| Recusa de compra | `purchaseTicket` | já exige `published` sob a trava |
| Resposta tardia | `settleTicket` | já exige `pending` |

## Components

### Cancelamento (`src/cancellation/cancel.ts`)

- `cancelEvent(pool, organizerId, id): Promise<'ok' | 'not_found' | 'not_published'>`

Um único `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END WHERE event_id = $1 AND status IN ('pending', 'confirmed')`. Se o worker está confirmando um desses ingressos, o comando espera e reavalia a linha já atualizada.

`checked_in_at` não é apagado: o histórico fica, e o painel só conta check-in de confirmado.

### Tela (`src/cancellation/section.ts`, `src/cancellation/routes.ts`)

- Seção com link "Cancelar evento", só em evento publicado.
- `GET /organizador/eventos/:id/cancelar`: página de confirmação com o nome do evento. Sem JavaScript.
- `POST /organizador/eventos/:id/cancelar`: cancela e responde 303 para a página de gestão.

## Must never

| # | Mechanism |
| --- | --- |
| N2 | Check-in e cancelamento usam a mesma trava do evento. Depois do cancelamento, F05 lê o evento como cancelado. |
| N4 | `settleTicket` só muda ingresso `pending`, e o cancelamento não deixa nenhum. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| Trava cruzada com o worker | `src/gateway/simulated.ts` | Transação abortada | O worker segura um ingresso por transação e nunca pede a trava do evento |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Mudança dos ingressos | na mesma transação | Em até 10 s vira imediato, e não existe estado intermediário visível |
