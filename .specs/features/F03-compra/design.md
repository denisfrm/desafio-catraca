# F03 Compra, gateway e ingressos Design

**Spec**: `.specs/features/F03-compra/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

A compra e o pedido ao gateway são gravados na mesma transação. Um worker no próprio processo entrega as respostas vencidas. Nada depende da memória, então reiniciar não perde respostas.

```mermaid
sequenceDiagram
  participant C as Vitrine ou API
  participant P as purchaseTicket
  participant D as Postgres
  participant W as Worker do gateway
  C->>P: evento, comprador, cartão
  P->>D: BEGIN, trava o evento, lê vagas
  P->>D: INSERT ticket pending + gateway_requests
  P->>D: COMMIT
  P-->>C: pending, sem esperar
  W->>D: a cada 250 ms, busca respostas vencidas
  W->>D: UPDATE ticket WHERE status = pending
```

## Code Reuse Analysis

| Component | Location | How to Use |
| --- | --- | --- |
| Trava e vagas | `src/events/events.ts` | `lockEvent`, `seatsOf`, `findOnSale` |
| Sessão | `src/accounts/` | `request.user` |
| Tabela `tickets` | `migrations/002_events_tickets.sql` | F03 é a única que insere |

## Components

### Compra (`src/tickets/purchase.ts`)

- `isValidCard(value: unknown): value is string`: string com `^\d{16}$`.
- `purchaseTicket(pool, {eventId, channel: 'web' | 'partner', buyerId: string | null, buyerEmail, cardNumber}, gateway): Promise<{ok: true, ticket: Ticket} | {ok: false, error: 'event_not_available' | 'sold_out'}>`

Ordem dentro da transação: `lockEvent`; recusa se não estiver publicado; `seatsOf` em comando separado; recusa se `available < 1`; insere o ingresso com `price_cents` lido da linha travada; `gateway.submit(tx, ticketId, cardNumber)`; COMMIT. O chamador valida o cartão antes.

O código tem 8 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, com `crypto.randomInt`. A inserção usa `ON CONFLICT (code) DO NOTHING` e sorteia outro quando nada é inserido.

### Ingressos (`src/tickets/tickets.ts`)

- `type Ticket = {id, eventId, code, status, priceCents, checkedIn: boolean}`
- `findTicket(db, id): Promise<Ticket | null>`: F04 usa.
- `listByBuyer(db, userId): Promise<(Ticket & {eventName, startsAt})[]>`
- `statusLabel(status): string`: `pendente`, `confirmado`, `recusado`, `cancelado`, `estornado`.
- `settleTicket(tx, ticketId, outcome: 'approved' | 'declined'): Promise<void>`: um `UPDATE ... WHERE id = $1 AND status = 'pending'`. É o único caminho da resposta do gateway até o ingresso.

### Gateway simulado (`src/gateway/simulated.ts`)

- `interface Gateway { submit(tx, ticketId, cardNumber): Promise<void> }`
- `decide(cardNumber): {outcome: 'approved' | 'declined', speed: 'fast' | 'slow'}`: função pura.
- Atraso sorteado: `fast` de 2.000 a 4.000 ms e `slow` de 31.000 a 38.000 ms. A folga até 5 s e 40 s cobre o intervalo do worker. `GATEWAY_FAST_MS` e `GATEWAY_SLOW_MS`, no formato `min-max`, mudam o atraso; o compose não as define.
- `deliverDue(pool): Promise<number>`: repete, uma transação por resposta: pega uma linha vencida com `FOR UPDATE SKIP LOCKED LIMIT 1`, chama `settleTicket`, marca `delivered_at`. Para quando não há vencida.
- `startWorker(pool, log): {stop(): Promise<void>}`: chama `deliverDue` a cada 250 ms, sem sobrepor execuções. Um erro é registrado e a próxima volta tenta de novo.

### Rotas

| Rota | Efeito |
| --- | --- |
| `GET /eventos/:id` | ganha o formulário de compra para participante, link para entrar para visitante, ou `Ingressos esgotados` |
| `POST /eventos/:id/compras` | campo `cardNumber`; sucesso responde 303 para `/meus-ingressos` |
| `GET /meus-ingressos` | exige participante |

Ordem no POST: sessão e papel, cartão, compra. `src/server.ts` cria o gateway a partir de `config` e inicia o worker quando `runWorker` é verdadeiro.

## Data Models

`003_gateway.sql`: `gateway_requests(ticket_id text pk fk tickets, outcome text check in (approved, declined), due_at timestamptz, delivered_at timestamptz null)`, com índice parcial em `due_at` onde `delivered_at is null`. A tabela faz o papel do sistema externo: guarda o que ele vai responder e quando.

## Error Handling

- Falha em qualquer passo da compra desfaz ingresso e pedido juntos: não existe pendente sem resposta agendada.
- Travas: a compra segura o evento; o worker segura um pedido e um ingresso; o cancelamento (F06) segura o evento e depois os ingressos. Não há ciclo entre elas.

## Must never

| # | Mechanism |
| --- | --- |
| N1 | `lockEvent` serializa as compras do evento. `seatsOf` roda depois da trava, em outro comando, e em READ COMMITTED enxerga as compras já confirmadas. `updateEvent` usa a mesma trava. |
| N7 | `purchaseTicket` grava `cardNumber.slice(-4)`; a coluna só aceita 4 dígitos. `gateway_requests` guarda o resultado, não o cartão. O logger não registra corpo. |
| N8 | O pedido é gravado na transação da compra, e o worker lê do banco ao subir. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| 30 compras disputam o pool de conexões | `src/db.ts` | Espera, não erro | Pool de 10 sem limite de espera; `withTx` usa uma conexão por compra |
| Teste de rajada passa por sorte | `tests/f03/` | Falsa segurança | 10 eventos por execução, com `purchaseTicket` em paralelo sobre o Postgres real |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Resposta assíncrona | tabela e worker por consulta | `setTimeout` perderia respostas ao reiniciar; fila externa seria mais um container |
| Base da garantia | [READ COMMITTED do Postgres](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED) | Cada comando enxerga o que foi confirmado antes de ele começar |
