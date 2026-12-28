# F05 Check-in Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

Na primeira tentativa, evento cancelado continuava deixando gente entrar. O check-in precisa olhar o estado do evento e do ingresso no mesmo instante em que libera a entrada.

## Goals

- [ ] As cinco mensagens de R10 aparecem exatas e na ordem definida.
- [ ] Um ingresso libera uma entrada, no máximo.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Leitura de QR code, desfazer check-in | O brief não pede |
| Check-in pela API | O contrato fixo não prevê |
| Limitar o check-in ao dia do evento | O brief não pede |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N2 | Um ingresso estornado, cancelado, recusado ou pendente liberar a entrada | F05-03 |
| N3 | O mesmo ingresso liberar duas entradas | F05-06 |

## External behavior

None - nenhum terceiro é chamado.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |

**Open questions:** none

## Answers

- Q1 aprovação do PRD, com P6 (código aceita minúsculas e espaços nas pontas): "Sim aprovo" - criteria F05-20

## User Stories

### P1: Validar a entrada ⭐ MVP

**User Story**: As a organizador, I want informar um código e saber se a pessoa entra so that só entre quem pagou.

**Why P1**: R10.

**Acceptance Criteria**:

1. **F05-01** IF o código está vazio, não existe ou é de outro evento THEN o sistema SHALL exibir `Ingresso inválido para este evento`, mesmo em evento cancelado.
2. **F05-02** IF o evento está cancelado e o código é dele THEN o sistema SHALL exibir `Evento cancelado`, qualquer que seja o status do ingresso.
3. **F05-03** IF o ingresso está `pending`, `declined`, `cancelled` ou `refunded` em evento não cancelado THEN o sistema SHALL exibir `Ingresso não confirmado` e não registrar check-in.
4. **F05-04** WHEN o ingresso está `confirmed` e sem check-in THEN o sistema SHALL exibir `Entrada liberada` e registrar o check-in, sem mudar o status.
5. **F05-05** IF o ingresso já passou pelo check-in THEN o sistema SHALL exibir `Ingresso já utilizado`.
6. **F05-06** WHEN 10 check-ins simultâneos do mesmo código chegam THEN o sistema SHALL responder `Entrada liberada` uma vez e `Ingresso já utilizado` nove vezes.
7. **F05-20** WHEN o código é digitado em minúsculas ou com espaços nas pontas THEN o sistema SHALL tratá-lo como o código original.

**Independent Test**: passo 10 do Fluxo do avaliador.

### P1: Encontro com as outras features ⭐ MVP

**User Story**: As a organizador, I want que o check-in valha para todo ingresso do meu evento so that o canal de venda não importe.

**Why P1**: as falhas da primeira tentativa estavam nos encontros.

**Acceptance Criteria**:

1. **X-07** IF outro organizador, participante ou visitante envia um check-in THEN o sistema SHALL recusar sem registrar, e código do evento E2 na página de E1 SHALL exibir `Ingresso inválido para este evento`.
2. **X-08** WHEN o código mostrado em "Meus ingressos" é usado THEN o sistema SHALL exibir `Ingresso não confirmado` antes da aprovação ou após recusa, e `Entrada liberada` depois da aprovação.
3. **X-16** WHEN um ingresso vendido pela API passa no check-in THEN a consulta da API SHALL responder `checkedIn: true` e `status: "confirmed"`.

**Independent Test**: comprar pela API, fazer o check-in e consultar o ingresso.

## Sources

- `docs/PRD.md` - critérios F05-AC01 a F05-AC06, X07, X08 e X16
- `docs/BRIEF.md` - R10
