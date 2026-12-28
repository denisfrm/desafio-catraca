# F04 API de parceiros: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- F01, F02 e F03 na main.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | As três rotas sem `X-Api-Key` e com chave errada, inclusive com corpo inválido e ids inexistentes | 401 e `{"error":"unauthorized"}` em todas |
| K02 | As três rotas com a chave da seed | 200, 202 e 200 |
| K03 | Listar com um rascunho, um publicado e um cancelado por `sql` | Só o publicado, com exatamente `id`, `name`, `startsAt`, `priceCents`, `availableSeats`; `startsAt` termina em `-03:00` |
| K04 | Publicar um evento e comparar a listagem com a vitrine | Mesmo preço e mesmas vagas |
| K05 | Comprar com o corpo do exemplo do brief | 202 em menos de 1 s, com exatamente `ticketId`, `code` e `status: "pending"` |
| K06 | Comprar sem corpo, com JSON quebrado, `[]`, sem `buyerEmail`, `ana@`, cartão `123`, cartão numérico e `Content-Type: text/plain` com texto | 422 e `{"error":"invalid_request"}` em todos; nenhum ingresso criado |
| K07 | Corpo inválido em evento inexistente; corpo válido em inexistente, rascunho e cancelado; corpo válido em esgotado | 422; 404 `event_not_available` nos três; 409 `sold_out` |
| K08 | Consultar um ingresso da API e um da vitrine | 200 com exatamente `ticketId`, `code`, `eventId`, `status`, `checkedIn: false` |
| K09 | Consultar `tkt_nada` e `%00` | 404 e `{"error":"ticket_not_found"}` |
| K10 | Comprar na vitrine e listar; esgotar pela API e abrir a vitrine; consultar após 5 s | `availableSeats` cai em 1; vitrine mostra `Ingressos esgotados`; status `confirmed` |
| K11 | Comando do passo 15 do Fluxo do avaliador, em 5 eventos novos | 5 respostas 202 e 25 respostas 409 em cada |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F04-AC01 | K03, K05, K08 |
| F04-AC02 | K01 |
| F04-AC03 | K06, K07 |
| F04-AC04 | K03 |
| F04-AC05 | K08, K09 |
| F04-AC06 | K11 |
| X03 | K02 |
| X05 | K04 |
| X06 | K10 |
