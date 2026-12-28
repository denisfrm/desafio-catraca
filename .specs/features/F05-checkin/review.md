# F05 Check-in Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds
Um campo de código na página de gestão que responde com uma das cinco mensagens de R10, na ordem do brief. A operação trava o evento e depois o ingresso, decide e grava `checked_in_at` na mesma transação. O resultado aparece na própria resposta do POST, sem redirecionar.

## How the system works today, per these files
F02 fornece `lockEvent`, `findOwned`, a lista de seções, o `notice` de `renderManagePage` e a coluna `checked_in_at`. F03 grava os ingressos e muda o status pelo worker. F06 cancela sob a mesma trava do evento. F04 lê o check-in pelo campo `checkedIn` de `findTicket`.

## Findings

None - verificados a ordem de R10, dez check-ins simultâneos, a disputa com o worker e com o cancelamento, código de outro evento, acesso de não dono e cada símbolo citado.
