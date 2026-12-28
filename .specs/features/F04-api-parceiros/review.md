# F04 API de parceiros Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds
Um plugin Fastify em `/api/partner` com as três rotas do contrato fixo: listar eventos, comprar e consultar ingresso. Verifica a chave antes de ler o corpo, valida o corpo com funções próprias e traduz o resultado das operações existentes para os status e códigos do brief.

## How the system works today, per these files
F01 fornece `partnerFromKey` e `toIsoBrasilia`; F02, `listOnSale`; F03, `isValidCard`, `purchaseTicket` e `findTicket`. Lotação e estado do evento são decididos dentro de `purchaseTicket`. A validação de e-mail que o design cita não tem função no design de F01.

## Findings

None - verificados os campos e status do contrato, a ordem 401, 422, 404 e 409, corpo ausente ou inválido, a rajada por HTTP e cada símbolo citado. As lacunas que a afetam estão em F01: R1 (rota inexistente), R3 (origem do `gateway`) e R4 (validação de e-mail).
