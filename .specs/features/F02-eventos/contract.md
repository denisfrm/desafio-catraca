# F02 Eventos e vagas: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- F01 na main.
- Ingressos para os itens de vagas são inseridos por `sql`, porque a compra só chega na F03.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | Como A, criar evento com dados válidos | 303 para `/organizador/eventos/{id}`; estado rascunho; página mostra os dados |
| K02 | Criar com cada campo vazio, lotação `0`, `-1`, `1.5`, preço `0`, `-5`, e data de ontem | 422 com mensagem do campo e valores mantidos; nenhum evento novo |
| K03 | Editar o evento com os mesmos valores inválidos | 422; o evento não muda |
| K04 | Criar com nome de 201 caracteres, lotação `99999999999` e preço `99999999999` | 422 em todos; nenhum 500 |
| K05 | Criar com preço `100`, `100,00`, `100.00` e `1.000` | Os três primeiros mostram `R$ 100,00`; o último é rejeitado |
| K06 | Criar com `startsAt` no mês seguinte às 21:00 | 21:00 na gestão e na vitrine |
| K07 | Abrir `/` e `/eventos/{id}` deslogado com o evento em rascunho | Fora da vitrine; 404 na página pública |
| K08 | Publicar e repetir K07 | Aparece nas duas, com nome, data, local, preço e vagas |
| K09 | Publicar de novo | 409; continua publicado |
| K10 | Abrir `/` sem nenhum evento publicado | `Nenhum evento à venda no momento` |
| K11 | Criar e publicar evento com nome `<script>alert(1)</script>` | O nome aparece como texto; o HTML da página o traz escapado |
| K12 | Em evento de lotação 5, inserir um ingresso de cada status | Vagas disponíveis: 3 |
| K13 | Completar a lotação com ingressos `confirmed` | A vitrine mostra `Ingressos esgotados` |
| K14 | Com 2 vagas ocupadas, editar a lotação para 1, 2 e 3 | 422 sem mudar nada; aceito; aceito |
| K15 | Marcar o evento como `cancelled` por `sql`; abrir a vitrine e a gestão, editar e publicar | Fora da vitrine; zero vagas; sem formulário de edição; 409 nas duas ações |
| K16 | Como A e como B, abrir `/organizador` | Cada um vê só os próprios eventos |
| K17 | Como B, participante e visitante, abrir a URL de gestão do evento de A | B: 404 igual ao de id inexistente. Participante: 403. Visitante: `/entrar`. Nenhum nome ou número do evento |
| K18 | Como B, enviar edição válida, edição inválida e publicação para um rascunho de A | 404 nas três; o rascunho não muda |
| K19 | Enviar edição com campos inválidos para um evento `cancelled` | 409; o formulário não é reexibido |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F02-AC01 | K01 |
| F02-AC02 | K02, K03, K04, K19 |
| F02-AC03 | K07, K08 |
| F02-AC04 | K08, K10, K11, K13 |
| F02-AC05 | K12, K15 |
| F02-AC06 | K14 |
| F02-AC07 | K01, K03, K06, K08 |
| F02-AC08 | K16 |
| F02-AC09 | K17, K18 |
| X01 | K01, K16 |
