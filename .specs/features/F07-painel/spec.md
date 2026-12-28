# F07 Painel do evento Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

Na primeira tentativa, o painel somava estorno como receita. O painel precisa contar os ingressos como eles estão, dos dois canais, com as definições de R12.

## Goals

- [ ] Os seis números batem com o estado dos ingressos em todos os encontros.
- [ ] O Fluxo do avaliador, passos 1 a 17, roda por script na branch e, depois do merge, na main.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Gráficos, exportação, filtro por canal | O brief não pede |
| Atualização em tempo real | PRD, Fora de escopo |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N5 | A receita incluir estorno ou usar preço diferente do pago | F07-02 |

## External behavior

None - nenhum terceiro é chamado.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |

**Open questions:** none

## Answers

- Q1 aprovação do PRD, com os objetivos e X15 (check-ins zerados após cancelamento): "Sim aprovo" - criteria F07-20, X-15

## User Stories

### P1: Ver os números do evento ⭐ MVP

**User Story**: As a organizador, I want ver vendas, check-ins e receita so that eu acompanhe o evento.

**Why P1**: R12.

**Acceptance Criteria**:

1. **F07-01** The página de gestão SHALL mostrar `Confirmados`, `Pendentes`, `Check-ins`, `Vagas disponíveis`, `Receita` e `Estornados`, com as definições de R12.
2. **F07-02** The receita SHALL ser a soma do valor pago pelos ingressos `confirmed`, no formato `R$ 1.350,00`, com espaço comum depois de `R$`.
3. **F07-03** WHILE o evento não tem vendas o painel SHALL mostrar zeros, `R$ 0,00` e a lotação inteira como vagas disponíveis.

**Independent Test**: passo 9 do Fluxo do avaliador.

### P1: Números certos nos encontros ⭐ MVP

**User Story**: As a organizador, I want que o painel reflita as outras features so that eu confie nele.

**Why P1**: o painel é onde os encontros aparecem.

**Acceptance Criteria**:

1. **X-11** WHEN o dono muda a lotação THEN o painel SHALL mostrar as novas vagas disponíveis, e outro organizador SHALL continuar recebendo 404 sem números.
2. **X-12** WHEN há confirmados a R$ 100,00, R$ 100,00 e R$ 150,00, mais um pendente e um recusado THEN o painel SHALL mostrar Receita `R$ 350,00`, Confirmados 3 e Pendentes 1.
3. **X-13** WHEN há uma compra confirmada na vitrine e uma na API THEN o painel SHALL mostrar Confirmados 2 e a soma das duas.
4. **X-14** WHEN um check-in é liberado THEN o painel SHALL aumentar Check-ins em 1, sem mudar Confirmados nem Receita.
5. **X-15** WHEN o evento é cancelado com confirmados, um deles com check-in, e pendentes THEN o painel SHALL mostrar Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita `R$ 0,00` e Estornados igual aos antigos confirmados.

**Independent Test**: passos 10 e 14 do Fluxo do avaliador.

### P1: Produto inteiro ⭐ MVP

**User Story**: As a time, I want rodar o fluxo público por script so that a integração seja cobrada antes da entrega.

**Why P1**: relatório verde é promessa; o fluxo é a cobrança.

**Acceptance Criteria**:

1. **F07-20** WHEN `npm run flow` roda THEN, em um clone limpo do commit atual, o sistema SHALL passar em cada verificação dos passos 1 a 17 do Fluxo do avaliador.

**Independent Test**: o próprio comando.

## Sources

- `docs/PRD.md` - critérios F07-AC01 a F07-AC03 e X11 a X15
- `docs/BRIEF.md` - R12 e Fluxo do avaliador
