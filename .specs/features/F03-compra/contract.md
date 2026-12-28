# F03 Compra, gateway e ingressos: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- F01 e F02 na main.
- Atrasos padrão do gateway, sem variáveis `GATEWAY_*`.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | Criar conta nova e comprar com final 0001 | 303 em menos de 1 s para `/meus-ingressos`; ingresso `pendente`; vagas caem em 1 |
| K02 | Recarregar 5 s depois | `confirmado`, com evento e código |
| K03 | Comprar com final 0002 | `recusado` em até 5 s; a vaga volta |
| K04 | Comprar com `4111111111111234` | `recusado` em até 5 s |
| K05 | Comprar com finais 0003 e 0004, olhar aos 28 s e aos 41 s | Aos 28 s, ambos `pendente` e ocupando vaga; aos 41 s, `confirmado` e `recusado` |
| K06 | Comprar com cartão de 15 e de 17 dígitos, com letras e com espaços | 422; nenhum ingresso criado |
| K07 | Esgotar um evento de lotação 1 com a página de compra já aberta; enviar essa compra e abrir a página do evento | 409 com `Ingressos esgotados`; a página mostra `Ingressos esgotados` no lugar do formulário |
| K08 | Aumentar a lotação do evento de K07 para 2 e comprar; depois reduzir para 1 | Compra aceita; redução rejeitada |
| K09 | `bash scripts/gates.sh tests/f03`, três vezes seguidas | Verde nas três, com `F03-06` e `F03-20` na saída |
| K10 | 30 `POST /eventos/{id}/compras` simultâneos com o cookie de um participante, em evento de lotação 5; repetir em mais 2 eventos | 5 respostas 303 e 25 respostas 409 em cada; `sql` mostra 5 ingressos por evento |
| K11 | Mudar o preço do evento de R$ 100,00 para R$ 150,00 entre duas compras | `price_cents` 10000 e 15000 por `sql` |
| K12 | Comprar com final 0003, `docker compose restart app` e esperar 45 s | `confirmado` |
| K13 | Comprar com final 0001, `docker compose stop app`, esperar 10 s e iniciar | `confirmado` em até 1 s depois de a página responder |
| K14 | Enviar compra como visitante, como organizador e em evento rascunho, cancelado e inexistente | `/entrar`; 403; 404 nos três; nenhum ingresso criado |
| K15 | Comprar o mesmo evento duas vezes; abrir `/meus-ingressos` com outra conta e com conta sem compra | Dois códigos diferentes; a outra conta não vê os ingressos; conta sem compra vê `Você ainda não comprou ingressos` |
| K16 | Procurar o número completo do cartão em `docker compose logs` e em `pg_dump` | Nenhuma ocorrência |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F03-AC01 | K01 |
| F03-AC02 | K06 |
| F03-AC03 | K02, K03, K04, K05 |
| F03-AC04 | K02, K03, K05 |
| F03-AC05 | K07 |
| F03-AC06 | K09, K10 |
| F03-AC07 | K02, K15 |
| F03-AC08 | K11 |
| F03-AC09 | K12, K13 |
| F03-AC10 | K14 |
| F03-AC11 | K16 |
| X02 | K01, K15 |
| X04 | K08, K14 |
