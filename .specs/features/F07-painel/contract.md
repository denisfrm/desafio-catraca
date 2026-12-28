# F07 Painel do evento: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- F01 a F06 na main.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | Abrir a gestão de um evento sem vendas, lotação 5 | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 5, Receita `R$ 0,00`, Estornados 0 |
| K02 | Vender dois a R$ 100,00, mudar o preço para R$ 150,00 e vender mais um; somar um pendente (0003) e um recusado (0002) | Confirmados 3, Pendentes 1, Receita `R$ 350,00` |
| K03 | Confirmar uma compra na vitrine e uma na API | Confirmados 2; receita soma as duas |
| K04 | Fazer um check-in | Check-ins sobe 1; Confirmados e Receita iguais |
| K05 | Aumentar a lotação em 2 | Vagas disponíveis sobe 2 |
| K06 | Abrir a gestão como B | 404, sem nenhum número |
| K07 | Cancelar um evento com 2 confirmados, um deles com check-in, e 1 pendente | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita `R$ 0,00`, Estornados 2 |
| K08 | Comparar cada número de K02 e K07 com uma contagem por `sql` | Iguais |
| K09 | `npm run flow` | Código 0, com uma linha aprovada para cada verificação dos passos 1 a 17 |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F07-AC01 | K01, K02, K08 |
| F07-AC02 | K02, K07, K08 |
| F07-AC03 | K01 |
| X11 | K05, K06 |
| X12 | K02 |
| X13 | K03 |
| X14 | K04 |
| X15 | K07 |
