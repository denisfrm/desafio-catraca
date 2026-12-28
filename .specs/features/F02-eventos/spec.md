# F02 Eventos e vagas Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

O organizador precisa criar e operar eventos, e o público precisa vê-los. O cálculo de vagas nasce aqui, em um só lugar, para que vitrine, API e painel nunca discordem.

## Goals

- [ ] Evento percorre rascunho e publicado com todas as validações de R01 a R04.
- [ ] Uma única definição de vagas, usada por todas as features.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Botão de cancelar | F06 |
| Comprar, check-in e painel | F03, F05, F07 |
| Tirar da venda evento já iniciado | AD-004 |
| Excluir evento, voltar para rascunho | O brief não pede |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N6 | Um organizador ver ou operar evento de outro | F02-09 |

## External behavior

None - nenhum terceiro é chamado.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Limites dos campos | Nome e local até 200 caracteres; lotação até 1.000.000; preço até R$ 1.000.000,00 | O brief não dá teto; sem teto, número gigante vira erro 500 | y - Q3 |
| Gestão de evento alheio | Página 404 igual à de evento inexistente | Não revela nem que o evento existe | y - Q3 |

**Open questions:** none

## Answers

- Q1 aprovação do PRD, com P3 (publicar rascunho vencido), P4 (editar publicado), P7 (esgotado fica na vitrine) e P10 (horário de Brasília): "Sim aprovo" - criteria F02-04, F02-07, F02-21, F02-22
- Q2 evento já iniciado continua à venda?: "Continua à venda (Recommended)" - criteria F02-04 / AD-004
- Q3 aprovação das specs com os padrões da tabela acima: "Sim, aprovo tudo" - criteria F02-02, F02-09, F02-20

## User Stories

### P1: Criar e publicar evento ⭐ MVP

**User Story**: As a organizador, I want criar, editar e publicar um evento so that o público possa encontrá-lo.

**Why P1**: sem evento não há venda.

**Acceptance Criteria**:

1. **F02-01** WHEN o organizador envia nome, data e hora, local, lotação e preço válidos THEN o sistema SHALL criar o evento como rascunho, em seu nome, e abrir a página de gestão dele.
2. **F02-02** IF um campo falta, a lotação não é inteiro de 1 a 1.000.000, o preço não é maior que zero e até R$ 1.000.000,00, ou a data não está no futuro THEN o sistema SHALL responder 422, ao criar e ao editar, sem gravar nada.
3. **F02-20** IF nome ou local passam de 200 caracteres THEN o sistema SHALL responder 422 sem gravar nada.
4. **F02-21** WHEN o organizador digita `2027-01-20T21:00` THEN o sistema SHALL guardar e exibir 21:00 no horário de Brasília (UTC-3).
5. **F02-23** WHEN um formulário é rejeitado THEN o sistema SHALL mostrá-lo de novo com os valores digitados e uma mensagem por campo inválido.
6. **F02-24** WHEN o preço é digitado como `100`, `100,00` ou `100.00` THEN o sistema SHALL gravar 10000 centavos, e `1.000` SHALL ser rejeitado por ambíguo.
7. **F02-07** The página de gestão SHALL ter URL própria por evento, em `/organizador/eventos/{id}`, onde o dono edita todos os campos e publica.
8. **F02-22** IF a ação de publicar chega para evento que não é rascunho, ou a de editar para evento cancelado THEN o sistema SHALL responder 409 sem mudar o evento.

**Independent Test**: criar um evento, tentar ontem como data, corrigir, publicar.

### P1: Vitrine ⭐ MVP

**User Story**: As a visitante, I want ver os eventos à venda sem login so that eu escolha um.

**Why P1**: é a porta de entrada da venda.

**Acceptance Criteria**:

1. **F02-03** WHILE o evento é rascunho o sistema SHALL mantê-lo fora da vitrine, e a página pública dele SHALL responder 404; depois de publicado, ambas SHALL mostrá-lo.
2. **F02-04** The vitrine SHALL listar, sem login, todos os eventos publicados e não cancelados, por data de início, com nome, data, local, preço e vagas disponíveis, e SHALL exibir `Ingressos esgotados` nos que têm zero vagas.
3. **F02-25** WHEN não há evento à venda THEN a vitrine SHALL exibir `Nenhum evento à venda no momento`.
4. **F02-26** The sistema SHALL exibir nome e local como texto, mesmo quando contêm HTML.

**Independent Test**: abrir `/` deslogado antes e depois de publicar.

### P1: Vagas e lotação ⭐ MVP

**User Story**: As a organizador, I want que a lotação respeite o que já vendi so that ninguém fique sem lugar.

**Why P1**: R03 e R05 sustentam toda a venda.

**Acceptance Criteria**:

1. **F02-05** The sistema SHALL calcular vagas disponíveis como lotação menos ingressos `pending` e `confirmed`, ignorar `declined`, `cancelled` e `refunded`, e devolver zero em evento cancelado.
2. **F02-06** IF a edição deixa a lotação menor que as vagas ocupadas THEN o sistema SHALL responder 422 sem gravar nenhum campo; lotação igual às ocupadas ou maior SHALL ser aceita.

**Independent Test**: com 2 ocupadas, tentar lotação 1, depois 2, depois 3.

### P1: Só os próprios eventos ⭐ MVP

**User Story**: As a organizador, I want ver e operar só os meus eventos so that outro organizador não interfira.

**Why P1**: R13.

**Acceptance Criteria**:

1. **F02-08** The lista em `/organizador` SHALL mostrar só os eventos do organizador logado, com nome, data e estado.
2. **F02-09** IF outro organizador abre ou envia ação a `/organizador/eventos/{id}` THEN o sistema SHALL responder 404 igual ao de evento inexistente, sem dado do evento e sem efeito.
3. **X-01** WHEN o organizador A da seed cria um evento THEN o sistema SHALL mostrá-lo na lista de A e não na de B.

**Independent Test**: criar como A, abrir a URL como B.

## Sources

- `docs/PRD.md` - critérios F02-AC01 a F02-AC09 e X01
- `docs/BRIEF.md` - R01 a R05 e R13
