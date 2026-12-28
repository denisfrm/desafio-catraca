# F05 Check-in: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- F01 a F04 na main, e a main incorporada à branch.
- Ingressos vêm de compras reais. Status de evento cancelado é gravado por `sql`, porque a F06 ainda não entrou.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | Informar `ZZZZZZZZ`, vazio e o código de um ingresso de outro evento | `Ingresso inválido para este evento` nos três |
| K02 | Informar o código de um ingresso confirmado | `Entrada liberada`; `checked_in_at` preenchido; status continua `confirmed` |
| K03 | Informar o mesmo código de novo | `Ingresso já utilizado` |
| K04 | Informar código de ingresso pendente e de recusado | `Ingresso não confirmado`; nenhum check-in registrado |
| K05 | Com o evento em `cancelled` por `sql`, informar um código dele e um de outro evento | `Evento cancelado`; `Ingresso inválido para este evento` |
| K06 | Informar um código em minúsculas com espaços nas pontas | Mesmo resultado do código original |
| K07 | 10 `POST` simultâneos do mesmo código confirmado | 1 `Entrada liberada` e 9 `Ingresso já utilizado` |
| K08 | Enviar check-in no evento de A como B, participante e visitante | 404, 403 e `/entrar`; nenhum check-in registrado |
| K09 | Código do evento E2, do organizador B, na página de E1 | `Ingresso inválido para este evento` |
| K10 | Comprar na vitrine com final 0003 e usar o código de "Meus ingressos" antes e depois da aprovação | `Ingresso não confirmado`; depois `Entrada liberada` |
| K11 | Comprar pela API, esperar a confirmação, fazer o check-in e consultar | `Entrada liberada`; a consulta traz `checkedIn: true` e `confirmed` |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F05-AC01 | K01, K09 |
| F05-AC02 | K05 |
| F05-AC03 | K04 |
| F05-AC04 | K02 |
| F05-AC05 | K03 |
| F05-AC06 | K07 |
| X07 | K08, K09 |
| X08 | K04, K10 |
| X16 | K11 |
