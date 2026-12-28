# F07 Painel do evento Design

**Spec**: `.specs/features/F07-painel/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

Uma consulta agrega os ingressos do evento no momento da leitura. Nenhum número é guardado, então nenhum pode ficar desatualizado.

```mermaid
flowchart LR
  T[(tickets)] --> Q[dashboardOf]
  S[(event_seats)] --> Q
  Q --> P[seção na página de gestão]
```

## Code Reuse Analysis

| Component | Location | How to Use |
| --- | --- | --- |
| Vagas | `src/events/events.ts` | `available`, já em `EventWithSeats` |
| Página de gestão | `src/events/manage/sections.ts` | primeira seção da lista |
| Dinheiro | `src/web/format.ts` | `formatBRL` |

## Components

### Painel (`src/dashboard/`)

- `dashboardOf(db, eventId): Promise<{confirmed, pending, checkins, revenueCents, refunded}>`: um `SELECT` com `count(*) FILTER (...)` e `sum(price_cents) FILTER (WHERE status = 'confirmed')`. Check-ins exigem `confirmed` e `checked_in_at`.
- Seção com uma lista de termos: rótulo do brief em `<dt>`, valor em `<dd>`.

### Fluxo do avaliador (`scripts/flow.sh`, `scripts/flow.mjs`)

- `npm run flow`: clona o repositório local em pasta temporária, no commit de `HEAD`, sobe em projeto e porta próprios, executa `flow.mjs`, roda os gates, derruba, confere portas e containers, sobe de novo, entra com as contas da seed e derruba com `down -v`. Um `trap` limpa em qualquer saída.
- `flow.mjs`: passos 2 a 16 por HTTP, com `fetch` e formulários, sem dependências. Imprime uma linha por verificação, com o passo e o valor obtido, e termina com código 1 se alguma falhar. Nomes de evento levam um sufixo por execução.
- O fluxo usa os atrasos reais do gateway.
- Roda na branch, antes da avaliação, e de novo na main depois do merge.

## Must never

| # | Mechanism |
| --- | --- |
| N5 | A soma usa `tickets.price_cents`, gravado na compra, e filtra por `status = 'confirmed'`. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| `sum` e `count` do Postgres chegam como texto | `dashboardOf` | Conta errada ou concatenação | Converter com `Number`; o teto de F02 mantém a soma abaixo do inteiro seguro |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Números | calculados na leitura | O bug da primeira tentativa era de total acumulado |
