# F05 Check-in Design

**Spec**: `.specs/features/F05-checkin/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

O check-in trava o evento e depois o ingresso, percorre a lista de R10 e grava na mesma transação. A trava do evento impede que um cancelamento passe no meio.

```mermaid
flowchart LR
  C[código] --> L[trava evento e ingresso] --> A{é do evento?}
  A -- não --> I[Ingresso inválido para este evento]
  A -- sim --> B{evento cancelado?}
  B -- sim --> X[Evento cancelado]
  B -- não --> D{confirmado?}
  D -- não --> N[Ingresso não confirmado]
  D -- sim --> E{já usado?}
  E -- sim --> U[Ingresso já utilizado]
  E -- não --> OK[grava e Entrada liberada]
```

## Code Reuse Analysis

| Component | Location | How to Use |
| --- | --- | --- |
| Trava do evento, dono | `src/events/events.ts` | `lockEvent`, `findOwned` |
| Página de gestão | `src/events/manage/` | nova seção e `notice` |
| Coluna `checked_in_at` | `migrations/002_events_tickets.sql` | já existe; F05 é a única que escreve |

## Components

### Check-in (`src/checkin/checkin.ts`)

- `type CheckinResult = 'invalid' | 'event_cancelled' | 'not_confirmed' | 'already_used' | 'admitted'`
- `checkIn(pool, organizerId, eventId, rawCode): Promise<CheckinResult | 'not_found'>`: normaliza com `trim` e maiúsculas, trava o evento, confere o dono e busca o ingresso por `code` e `event_id` com `FOR UPDATE`. `not_found` é evento inexistente ou de outro dono.
- `messages: Record<CheckinResult, string>`: os cinco textos de R10.

### Tela (`src/checkin/section.ts`, `src/checkin/routes.ts`)

- Seção com o campo `code`, que continua disponível em evento cancelado. Em rascunho a seção não aparece.
- `POST /organizador/eventos/:id/checkin` responde 200 com a página de gestão, o resultado em `notice` e o código informado. Não redireciona: um resultado na URL poderia ser reaberto e parecer uma nova liberação. Recarregar reenvia o código e mostra `Ingresso já utilizado`.

## Must never

| # | Mechanism |
| --- | --- |
| N2 | O `UPDATE` de `checked_in_at` só é alcançado depois das verificações de evento e status, com as duas linhas travadas. |
| N3 | A segunda transação espera a trava e lê `checked_in_at` já preenchido. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| Check-in disputa a trava com a venda | `lockEvent` | Fila na porta em pico de venda | Transações de poucos milissegundos; eventos pequenos |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Código HTTP do resultado negativo | 200 | Não é erro da requisição; a resposta é a mensagem |
