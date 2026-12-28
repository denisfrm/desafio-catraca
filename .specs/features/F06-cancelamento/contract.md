# F06 Cancelamento de evento: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- F01 a F05 na main, e a main incorporada à branch.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | Como dono, usar "Cancelar evento" em evento publicado | Página de confirmação com aviso de irreversível; evento continua publicado |
| K02 | Confirmar | 303 para a gestão; estado `Cancelado` |
| K03 | Enviar o cancelamento para um rascunho e para o evento já cancelado | 409; nada muda |
| K04 | Abrir a gestão de edição, cancelar em outra aba e salvar a edição; tentar publicar | 409 nos dois; dados iguais; a gestão não mostra formulário de edição |
| K05 | Abrir a vitrine e a página pública; tentar comprar com a página já aberta | Fora da vitrine; 404 nas duas; vagas disponíveis 0 na gestão |
| K06 | Comprar pela API com 0003, 0001 e 0002, esperar 6 s e cancelar | Em até 10 s: `cancelled`, `refunded` e `declined` |
| K07 | Consultar os três ingressos 45 s depois da compra | Os mesmos status |
| K08 | Listar pela API e comprar o evento cancelado | Fora da listagem; 404 `event_not_available` |
| K09 | Informar no check-in o código do estornado e o do cancelado | `Evento cancelado` nos dois, no resultado ou no lugar do campo |
| K10 | Disparar 30 compras pela API e o cancelamento ao mesmo tempo, em 5 eventos | Nenhum ingresso `pending` ou `confirmed` ao final; nenhuma resposta 500 |
| K11 | `bash scripts/gates.sh tests/f06`, três vezes seguidas | Verde nas três, com `F06-05` e `X-18` na saída |
| K12 | Enviar o cancelamento como B, participante e visitante | 404, 403 e `/entrar`; o evento continua publicado |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F06-AC01 | K01, K02, K03, K12 |
| F06-AC02 | K04, K05 |
| F06-AC03 | K06 |
| F06-AC04 | K07 |
| F06-AC05 | K10, K11 |
| X09 | K04, K05 |
| X10 | K06, K07 |
| X17 | K06, K08 |
| X18 | K09, K11 |
