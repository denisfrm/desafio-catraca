# F04 API de parceiros Design

**Spec**: `.specs/features/F04-api-parceiros/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

Um plugin Fastify traduz HTTP para as operações que F02 e F03 já oferecem. Ele não consulta tabelas nem repete regra.

```mermaid
flowchart LR
  R[Requisição] --> K{chave válida?}
  K -- não --> E1[401]
  K -- sim --> B{corpo válido?}
  B -- não --> E2[422]
  B -- sim --> P[purchaseTicket]
  P -- event_not_available --> E3[404]
  P -- sold_out --> E4[409]
  P -- ok --> OK[202]
```

## Code Reuse Analysis

| Component | Location | How to Use |
| --- | --- | --- |
| Chave | `src/accounts/` | `partnerFromKey` |
| Eventos à venda | `src/events/events.ts` | `listOnSale` |
| Compra e consulta | `src/tickets/` | `isValidCard`, `purchaseTicket`, `findTicket` |
| Datas | `src/web/format.ts` | `toIsoBrasilia` |
| E-mail | `src/accounts/` | `isValidEmail` |

## Components

### Plugin (`src/partner/routes.ts`)

- Prefixo `/api/partner`. Hook `onRequest` verifica a chave antes de o corpo ser lido. O plugin registra o próprio `setNotFoundHandler`, para que o hook valha também em rota inexistente sob o prefixo, que responde 404 `{"error":"not_found"}`.
- Assinatura `FeatureRoutes`: `pool` e `gateway` vêm de `deps`.
- Interpretador de corpo próprio para qualquer `Content-Type`: lê como texto e tenta `JSON.parse`. Falha vira corpo inválido, e não o 400 ou 415 do Fastify.
- `setErrorHandler` do plugin: erro inesperado responde 500 `{"error":"internal_error"}`; corpo grande demais responde 422.
- A resposta é montada campo a campo. O objeto interno nunca é devolvido inteiro.
- `buyerId` é nulo e `channel` é `partner`.

## Error Handling

A ordem de F04-03 vem da estrutura: o corpo é validado na rota; estado e vagas, nessa ordem, dentro de `purchaseTicket`. Um `eventId` mal formado é evento inexistente.

## Must never

| # | Mechanism |
| --- | --- |
| N1 | A rota só vende por `purchaseTicket`, que trava o evento (F03). |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| `app.inject` não passa pela rede | `tests/f04/` | A rajada pode não reproduzir a concorrência real | F04-06 abre porta e usa `fetch` |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Validação | funções próprias | O formato de erro é fixo e simples; o schema do Fastify devolveria outro |
