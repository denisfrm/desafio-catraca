# F03 Compra, gateway e ingressos Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds
A operação única `purchaseTicket`, que trava o evento, conta as vagas e grava o ingresso pendente junto com a resposta futura do gateway simulado. Um worker no mesmo processo consulta o banco a cada 250 ms e aplica as respostas vencidas só a ingressos pendentes. Inclui o formulário de compra na página do evento e a página "Meus ingressos".

## How the system works today, per these files
F01 fornece sessão, `withTx` e IDs. F02 fornece `lockEvent`, `seatsOf`, `findOnSale`, a tabela `tickets` e a página pública do evento, que F03 amplia. Todos esses nomes constam nos designs de origem. A edição de lotação usa a mesma trava da compra.

## Findings

None - verificados a contagem de vagas após a trava em READ COMMITTED, a compra simultânea a edição e cancelamento, a ordem das travas do worker, o reinício com pendentes, o vazamento do cartão e o prazo de cada final. A origem do `gateway` nas rotas está em F01 R3.
