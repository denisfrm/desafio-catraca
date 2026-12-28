# F03 Compra, gateway e ingressos Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

Na primeira tentativa, um show de 100 lugares vendeu 112 ingressos. A compra precisa de uma operação única, usada pela vitrine e pela API, que garanta a lotação sob concorrência e receba a resposta do gateway depois.

## Goals

- [ ] Vagas ocupadas nunca passam da lotação, provado por rajadas repetidas.
- [ ] Todo ingresso pendente recebe resposta, mesmo depois de reiniciar o app.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Rotas `/api/partner` | F04 |
| Gateway real, mais de um ingresso por compra | PRD, Fora de escopo |
| Atualizar a tela sozinha | PRD, Fora de escopo |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Vender acima da lotação | F03-06 |
| N7 | O número completo do cartão ir para o banco ou para os logs | F03-11 |
| N8 | Um ingresso ficar pendente para sempre porque o app reiniciou | F03-09 |

## External behavior

None - o gateway é simulado dentro do produto; nenhum terceiro é chamado.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Clique duplo em "Comprar" | Cria duas compras | P1 permite várias compras; depois da compra a página redireciona, então recarregar não compra de novo | y - Q2 |
| Cartão digitado com espaços | Rejeitado | "Fora disso, a compra é rejeitada": vale igual para vitrine e API | y - Q2 |

**Open questions:** none

## Answers

- Q1 aprovação do PRD, com P1 (vários ingressos, um por compra) e P2 (organizador não compra): "Sim aprovo" - criteria F03-10, F03-21
- Q2 aprovação das specs com os padrões da tabela acima: "Sim, aprovo tudo" - criteria F03-01, F03-02

## User Stories

### P1: Comprar na vitrine ⭐ MVP

**User Story**: As a participante, I want comprar um ingresso so that eu possa ir ao evento.

**Why P1**: é o produto.

**Acceptance Criteria**:

1. **F03-01** WHEN o participante compra em evento com vaga THEN o sistema SHALL criar um ingresso `pending`, que já ocupa vaga, e redirecionar para `/meus-ingressos` sem esperar o gateway.
2. **F03-02** IF o cartão não tem exatamente 16 dígitos THEN o sistema SHALL responder 422 com mensagem e não criar ingresso.
3. **F03-05** IF não há vaga THEN o sistema SHALL exibir `Ingressos esgotados` no lugar do formulário e como resposta 409 a uma tentativa já aberta, sem criar ingresso.
4. **F03-10** IF um visitante, um organizador ou qualquer pessoa em evento rascunho, cancelado ou inexistente tenta comprar THEN o sistema SHALL recusar sem criar ingresso: visitante vai para `/entrar`, organizador recebe 403, evento indisponível responde 404.
5. **F03-21** WHEN o mesmo participante compra duas vezes o mesmo evento THEN o sistema SHALL criar dois ingressos com códigos diferentes.
6. **X-04** WHEN o organizador aumenta a lotação de um evento esgotado THEN o sistema SHALL aceitar nova compra, e reduzir abaixo dos ingressos vendidos SHALL continuar rejeitado.

**Independent Test**: comprar com final 0001 e ver o ingresso pendente em "Meus ingressos".

### P1: Lotação sob concorrência ⭐ MVP

**User Story**: As a organizador, I want que a lotação valha no pico so that eu não venda lugar que não existe.

**Why P1**: foi a falha mais cara da primeira tentativa.

**Acceptance Criteria**:

1. **F03-06** WHEN 30 compras simultâneas chegam a um evento de lotação 5 THEN o sistema SHALL aceitar exatamente 5 e recusar 25 por falta de vaga, em cada um de 10 eventos novos.
2. **F03-20** WHEN compras e reduções de lotação do mesmo evento acontecem ao mesmo tempo THEN o sistema SHALL terminar com vagas ocupadas menores ou iguais à lotação.
3. **F03-08** The ingresso SHALL guardar o preço vigente no momento da compra, e mudar o preço do evento SHALL valer só para as compras seguintes.

**Independent Test**: rodar a rajada de 30 em 10 eventos.

### P1: Resposta do gateway ⭐ MVP

**User Story**: As a participante, I want saber se o pagamento passou so that eu saiba se tenho ingresso.

**Why P1**: define o status do ingresso.

**Acceptance Criteria**:

1. **F03-03** The gateway simulado SHALL aprovar o final 0001 e recusar o 0002 em 2 a 5 s, aprovar o 0003 e recusar o 0004 em 30 a 40 s, e recusar qualquer outro final em 2 a 5 s.
2. **F03-04** WHEN o gateway aprova um ingresso pendente THEN o sistema SHALL deixá-lo `confirmed`; quando recusa, SHALL deixá-lo `declined` e liberar a vaga.
3. **F03-22** IF a resposta chega para ingresso que não está `pending` THEN o sistema SHALL manter o status atual.
4. **F03-09** WHEN o app reinicia com ingressos pendentes THEN o sistema SHALL aplicar a resposta de cada um no prazo original ou, se vencido, em até 1 segundo após a subida.
5. **F03-11** The sistema SHALL guardar só os 4 últimos dígitos do cartão e nunca escrever o número completo em log.

**Independent Test**: comprar com 0001 e 0002, recarregar após 5 s.

### P1: Meus ingressos ⭐ MVP

**User Story**: As a participante, I want ver meus ingressos so that eu tenha o código na entrada.

**Why P1**: R09.

**Acceptance Criteria**:

1. **F03-07** The página `/meus-ingressos` SHALL mostrar evento, status pelo rótulo do brief e código único de cada ingresso do participante logado, do mais novo ao mais antigo, e nenhum de outra conta.
2. **F03-23** WHEN o participante não tem ingresso THEN a página SHALL exibir `Você ainda não comprou ingressos`.
3. **X-02** WHEN uma conta recém-criada compra THEN o sistema SHALL mostrar o ingresso em "Meus ingressos" dela e não no de outra conta.

**Independent Test**: comprar com duas contas e comparar as páginas.

## Sources

- `docs/PRD.md` - critérios F03-AC01 a F03-AC11, X02 e X04
- `docs/BRIEF.md` - R03, R05 a R09 e gateway simulado
