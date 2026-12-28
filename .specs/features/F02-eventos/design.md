# F02 Eventos e vagas Design

**Spec**: `.specs/features/F02-eventos/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

Toda operação que depende de vagas ou do estado do evento trava a linha do evento, lê e só então escreve. As vagas vêm de uma única view SQL.

```mermaid
sequenceDiagram
  participant O as Organizador
  participant R as Rota de edição
  participant P as Postgres
  O->>R: POST /organizador/eventos/{id}
  R->>P: BEGIN, SELECT evento FOR UPDATE
  R->>P: SELECT event_seats
  R->>P: UPDATE se lotação >= ocupadas
  R->>P: COMMIT
  R-->>O: 303 para a página de gestão
```

## Code Reuse Analysis

| Component | Location | How to Use |
| --- | --- | --- |
| Transação, IDs | `src/db.ts`, `src/ids.ts` | `withTx`, `newId('evt')` |
| Escopo do organizador | `src/accounts/` | rotas registradas dentro dele |
| HTML e formatos | `src/web/` | `html`, `layout`, `formatBRL`, datas |

## Components

### Eventos (`src/events/events.ts`)

- `type Event = {id, organizerId, name, startsAt: Date, location, capacity, priceCents, status: 'draft' | 'published' | 'cancelled'}`
- `type EventWithSeats = Event & {occupied: number, available: number}`
- `parseEventForm(body): {ok: true, value: EventInput} | {ok: false, errors: Record<string, string>}`: valida formato e limites. A data no futuro é comparada com o relógio do servidor.
- `createEvent(db, organizerId, input): Promise<Event>`
- `updateEvent(pool, organizerId, id, input): Promise<'ok' | 'not_found' | 'cancelled' | 'below_occupied'>`
- `publishEvent(pool, organizerId, id): Promise<'ok' | 'not_found' | 'not_draft'>`
- `lockEvent(tx, id): Promise<Event | null>`: `SELECT ... FOR UPDATE`. F03, F05 e F06 usam.
- `seatsOf(db, id): Promise<{occupied, available}>`: lê a view. Dentro de uma transação, é chamada depois de `lockEvent`, em outro comando, para enxergar o que foi confirmado enquanto esperava a trava.
- `listOnSale(db): Promise<EventWithSeats[]>`, `findOnSale(db, id): Promise<EventWithSeats | null>`: F03 e F04 usam.
- `listOwned(db, organizerId)`, `findOwned(db, organizerId, id): Promise<EventWithSeats | null>`: o dono faz parte da consulta. Não existe função que carregue evento para o organizador sem o dono.

### Página de gestão (`src/events/manage/`)

- `type ManageSection = (ctx: {db: Db, event: EventWithSeats}) => Promise<Html | null>`
- `sections: ManageSection[]` em `sections.ts`. F05, F06 e F07 acrescentam um arquivo próprio e uma linha à lista.
- `renderManagePage(ctx, extra?: {notice?: Html, form?: {values, errors}}): Promise<string>`. F05 usa `notice` para o resultado do check-in.
- Evento cancelado: a seção de edição mostra só os dados e o estado `Cancelado`.

### Rotas

| Rota | Efeito |
| --- | --- |
| `GET /` | vitrine |
| `GET /eventos/:id` | página pública; 404 fora de venda |
| `GET /organizador` | lista do dono, com link para criar |
| `GET /organizador/eventos/novo`, `POST /organizador/eventos` | criar |
| `GET /organizador/eventos/:id` | página de gestão |
| `POST /organizador/eventos/:id` | editar |
| `POST /organizador/eventos/:id/publicar` | publicar |

Campos do formulário: `name`, `startsAt` (`AAAA-MM-DDTHH:MM`), `location`, `capacity`, `price`. Sucesso responde 303.

## Data Models

`002_events_tickets.sql` cria as duas tabelas. O ingresso nasce aqui porque as vagas dependem dele; F03 é quem escreve nele.

| Tabela | Colunas |
| --- | --- |
| `events` | `id text pk`, `organizer_id fk users`, `name text`, `starts_at timestamptz`, `location text`, `capacity int check >= 1`, `price_cents int check > 0`, `status text check in (draft, published, cancelled) default draft`, `created_at timestamptz` |
| `tickets` | `id text pk`, `event_id fk events`, `code text unique`, `status text check in (pending, confirmed, declined, cancelled, refunded)`, `price_cents int`, `channel text check in (web, partner)`, `buyer_id fk users null`, `buyer_email text`, `card_last4 text check ~ '^\d{4}$'`, `checked_in_at timestamptz null`, `created_at timestamptz` |

Índices: `tickets(event_id, status)`, `tickets(buyer_id, created_at)`, `events(organizer_id)`.

View `event_seats(event_id, occupied, available)`: `occupied` conta `pending` e `confirmed`; `available` é zero em evento cancelado e `capacity - occupied` nos demais.

`tests/support/tickets.ts`: `insertTicket(db, {eventId, status, ...})` cria ingresso direto no banco para os testes de vagas.

## Error Handling

- Um id fora de `^evt_[a-z0-9]+$` é tratado como inexistente, sem consulta.
- Na edição, a ordem é: dono (404), estado (409), formato (422), lotação (422). A rota chama `findOwned` e verifica o estado antes de validar o formulário. `updateEvent` confere dono e estado de novo dentro da trava, e lá verifica a lotação.

## Must never

| # | Mechanism |
| --- | --- |
| N6 | `findOwned`, `updateEvent` e `publishEvent` filtram por `organizer_id` na própria consulta. Sem linha, a resposta é o 404 de evento inexistente. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| Três features da W4 mexem em `sections.ts` | `src/events/manage/sections.ts` | Conflito de merge | Uma linha por feature e arquivo próprio para o resto |
| F06 cria a transição para cancelado, mas F02 já trata o estado | `updateEvent`, `publishEvent` | Estado sem caminho pela tela até a F06 | Os testes de F02 gravam `cancelled` direto no banco |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Vagas | contagem em view, sem coluna contadora | Contador pode divergir dos ingressos; o índice basta para eventos pequenos |
| Concorrência | trava da linha do evento | Serializa só o mesmo evento. Serializable exigiria repetir transações |
