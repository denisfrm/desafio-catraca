# F06 Cancelamento de evento Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds
Uma página de confirmação e uma ação que cancela o evento publicado. Na mesma transação e sob a trava do evento, os ingressos confirmados viram estornados e os pendentes viram cancelados. Não há tarefa em segundo plano.

## How the system works today, per these files
F02 fornece `lockEvent`, `findOwned` e as recusas de edição e publicação em evento cancelado. F03 só vende em evento publicado, sob a mesma trava, e `settleTicket` só muda ingresso pendente. F05 lê o estado do evento sob a trava. Todos esses comportamentos constam nos designs de origem.

## Findings

None - verificados a disputa com compra, worker e check-in, a reavaliação do `CASE` em READ COMMITTED após espera, o ciclo de travas, a resposta tardia e cada símbolo citado. A ordem de validação da edição em evento cancelado está em F02 R1.
