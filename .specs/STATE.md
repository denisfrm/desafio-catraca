# STATE

## Decisions

### AD-001
- **Decision**: O produto é um único app TypeScript em Fastify, com HTML renderizado no servidor e a API de parceiros, sobre Postgres. Tudo roda em container.
- **Reason**: menos peças, sem build de frontend, e o lock de linha do Postgres garante a lotação. Pergunta: "Qual stack usamos no produto Catraca?" Usuário: "Fastify + Postgres (Recommended)".
- **Trade-off**: interface menos rica que a de um app React.
- **Scope**: todas as features
- **Date**: 2026-12-27
- **Status**: active

### AD-002
- **Decision**: Um subagente implementa cada feature. Na wave paralela, cada um trabalha na própria worktree. Um avaliador novo, de contexto vazio, faz cada avaliação. Cada avaliação gera um arquivo novo em `evaluations/`, nunca alterado depois do commit, e o ciclo se repete até aprovar tudo.
- **Reason**: o desafio exige paralelismo real e avaliação independente. Pergunta: "Quem implementa e avalia as features?" Usuário: "Subagentes (Recommended)".
- **Trade-off**: mais tokens e conflitos de merge.
- **Scope**: processo de todas as features
- **Date**: 2026-12-27
- **Status**: active

### AD-003
- **Decision**: O agente faz push da main e das branches, abre os PRs e faz o merge depois da avaliação aprovada, com `gh`. Sem force-push.
- **Reason**: o desafio exige PRs visíveis no GitHub. Pergunta: "Como tratamos o GitHub?" Usuário: "Eu faço tudo com gh (Recommended)".
- **Trade-off**: depende de o usuário instalar e autenticar o `gh`.
- **Scope**: entrega
- **Date**: 2026-12-27
- **Status**: active

### AD-004
- **Decision**: Evento publicado continua na vitrine, na API e à venda depois da data de início.
- **Reason**: R02 ao pé da letra. Pergunta: "Um evento publicado cuja data de início já passou continua na vitrine e à venda?" Usuário: "Continua à venda (Recommended)".
- **Trade-off**: é possível comprar ingresso de evento já iniciado.
- **Scope**: F02, F03, F04
- **Date**: 2026-12-27
- **Status**: active

### AD-005
- **Decision**: Mensagens de commit, nomes de branch e textos de PR não citam ferramenta de IA nem método de especificação, e não levam linha de coautoria. O repositório não tem arquivo específico de ferramenta: a porta de entrada é o `AGENTS.md`. Só os relatórios de avaliação registram ferramenta e modelo, porque o brief obriga.
- **Reason**: pedido do usuário ao aprovar as specs.
- **Trade-off**: quem usa uma ferramenta que não lê `AGENTS.md` precisa indicá-lo.
- **Scope**: todas as features
- **Date**: 2026-12-27
- **Status**: active

## Testing

> Repositório sem código. Definido no design da F01; confirmado junto com os planos.

| Camada | Tipo de teste | Profundidade | Local | Comando |
| --- | --- | --- | --- | --- |
| Regra e banco | integração com Postgres real | um teste por critério e por caso listado | `tests/fNN/*.test.ts` | `bash scripts/gates.sh tests/fNN` |
| Rota e página | integração com `app.inject`; rajada HTTP com porta aberta | sucesso, borda e erro | `tests/fNN/*.test.ts` | `bash scripts/gates.sh tests/fNN` |
| Função pura | unitário | todos os ramos | `tests/fNN/*.test.ts` | `bash scripts/gates.sh tests/fNN` |
| Ambiente | script | subir, derrubar, subir de novo | `scripts/check-env.sh` | `bash scripts/check-env.sh` |
| Produto inteiro | script do Fluxo do avaliador | passos 1 a 17 | `scripts/flow.sh` | `npm run flow` |

## Handoff

