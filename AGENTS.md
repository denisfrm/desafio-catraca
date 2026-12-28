# Catraca: guia para agentes

Comece aqui. O produto é um app Fastify em TypeScript sobre Postgres, com HTML montado no servidor. Tudo roda em container.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run up` | Sobe o produto em `http://localhost:3000`, com a seed carregada |
| `npm run down` | Derruba tudo; os dados do banco ficam |
| `npm run gates` | Checagem de tipos, lint e todos os testes |
| `bash scripts/gates.sh tests/fNN` | Só os testes de uma feature, com o nome de cada um |
| `npm run flow` | Passos 1 a 17 do Fluxo do avaliador em um clone limpo do commit atual, com projeto e porta próprios |
| `bash scripts/check-env.sh` | Prova subir, gates, derrubar e subir de novo em um clone limpo do commit atual |

- Nenhum comando exige `npm install` na máquina nem arquivo `.env`.
- Em uma worktree, suba com nome e porta próprios: `COMPOSE_PROJECT_NAME=catraca-f02 CATRACA_PORT=3102 npm run up`. Ao terminar, `docker compose down -v` com as mesmas variáveis.
- Credenciais da seed e chave de parceiro: [README.md](README.md).

## Mapa dos artefatos

| Artefato | Onde |
| --- | --- |
| O que o produto faz, regras R01 a R13 | [docs/BRIEF.md](docs/BRIEF.md) |
| Features, dependências, waves e critérios | [docs/PRD.md](docs/PRD.md) |
| Como avaliar uma feature | [docs/EVALUATION.md](docs/EVALUATION.md) |
| Estado de cada feature e relatório mais recente | [.specs/progress.json](.specs/progress.json) |
| Decisões de projeto e estratégia de testes | [.specs/STATE.md](.specs/STATE.md) |
| Spec, plano e contrato por feature | [.specs/features](.specs/features) |
| Montagem do app e rotas públicas | [src/app.ts](src/app.ts) |
| Contas, sessão e chave de parceiro | [src/accounts](src/accounts) |
| API de parceiros | [src/partner/routes.ts](src/partner/routes.ts) |
| Escopo e rotas do organizador | [src/organizer/scope.ts](src/organizer/scope.ts) |
| Eventos: regras, formulário e rotas | [src/events](src/events) |
| Compra, ingressos e "Meus ingressos" | [src/tickets](src/tickets) |
| Gateway simulado e worker das respostas | [src/gateway/simulated.ts](src/gateway/simulated.ts) |
| Cancelamento de evento | [src/cancellation](src/cancellation) |
| Página de gestão e lista de seções | [src/events/manage](src/events/manage) |
| Check-in: regras, seção e rota | [src/checkin](src/checkin) |
| Painel do evento | [src/dashboard](src/dashboard) |
| HTML, formulários, dinheiro e datas | [src/web](src/web) |
| Migrations | [migrations](migrations) |
| Fluxo do avaliador por script | [scripts/flow.sh](scripts/flow.sh), [scripts/flow.mjs](scripts/flow.mjs) |
| Apoio dos testes | [tests/support](tests/support) |

## Processo

- Leia a pasta da feature antes de mexer: `spec.md`, `design.md`, `tasks.md` e `contract.md`. Os nomes e as assinaturas do design são o acordo com as outras features.
- Cada fatia de `tasks.md` vira um único commit, com código, testes e a caixa marcada, depois de o gate dela passar.
- Quem implementa não avalia. A avaliação é de outro agente, de contexto vazio, seguindo [docs/EVALUATION.md](docs/EVALUATION.md).
- Relatório de avaliação é imutável depois do commit. Uma nova rodada gera um arquivo novo.
- `spec.md`, `design.md` e `contract.md` não mudam durante a implementação. Um desvio pequeno e inevitável vai em "Settled mid-build", no `tasks.md`.

## Commits e PRs

- Conventional commits em inglês, no imperativo e em minúsculas: `feat: add participant sign-up`.
- Mensagens, branches, PRs e arquivos não citam ferramenta de IA nem método de especificação, e não levam linha de coautoria. A exceção são os relatórios de avaliação, que registram ferramenta e modelo.
- Uma branch e um PR por feature. Sem force-push.

## Código

- Identificadores em inglês; textos para o usuário em português. Comentário só para um porquê que não é óbvio.
- O Node executa o TypeScript direto: só sintaxe apagável (sem `enum` nem propriedades de parâmetro) e imports com a extensão `.ts`.
- O ambiente é lido uma vez, em `src/config.ts`, com padrão para tudo. O resto recebe `config` por `deps`.
- Toda feature registra rotas com `FeatureRoutes`, `(scope, deps) => void`, em `publicRoutes` (`src/app.ts`) ou `organizerRoutes` (`src/organizer/scope.ts`). Em `organizerRoutes`, os caminhos são relativos a `/organizador`, e o acesso já foi verificado.
- Transação só por `withTx`. Funções de domínio recebem `Db`, para servir dentro e fora de transação.
- Vagas vêm só de `seatsOf` ou de `EventWithSeats`, nunca de outra contagem. O que depende de vagas ou do estado do evento chama `lockEvent` primeiro e lê depois, em outro comando.
- Evento para o organizador vem de `findOwned`, que filtra pelo dono; sem linha, responda `sendNotFound`.
- IDs vêm de `newId`. Mudança de esquema é um arquivo novo `NNN_nome.sql`; migration já integrada nunca é editada.
- Só `purchaseTicket` cria ingresso, nos dois canais; quem chama valida o cartão antes, com `isValidCard`. A resposta do gateway chega ao ingresso só por `settleTicket`, que muda apenas o que está `pending`.
- Todo HTML passa por `html`, que escapa os valores. `raw` só para texto fixo do próprio código.
- Formulário: leia com `textField`, valide tudo antes de escrever, responda 422 com a página e os valores digitados, e 303 no sucesso. Nenhuma mudança por GET. Caractere nulo é valor inválido.
- Senha, cookie, corpo de requisição e número de cartão nunca vão para o log.

## Testes

- Ficam em `tests/fNN/*.test.ts` e usam Postgres real, por `testApp()`. Cada arquivo tem o próprio banco.
- O nome começa com o ID do requisito que o teste prova: `F01-05 cadastro válido cria participante`. Todo critério tem ao menos um teste.
- Para ter um ingresso `pending`, `confirmed` ou `declined`, use `buyTicket` (`tests/support/tickets.ts`), que compra de verdade; `answerNow` antecipa a resposta do gateway. `testApp()` só inicia o worker com `runWorker: true`.
- O teste sai do critério, não da implementação, e confere o estado resultante, não chamadas.
- Nunca pule, apague nem afrouxe um teste para o gate passar.
