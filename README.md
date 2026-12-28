# Catraca

Venda de ingressos para eventos pequenos: vitrine para participantes, área de gestão para organizadores e API para parceiros. O que o produto faz está em [docs/BRIEF.md](docs/BRIEF.md).

## Como rodar

Pré-requisitos: Linux ou macOS, Docker com Compose v2, Git e Node.js LTS. Não é preciso rodar `npm install` nem criar arquivo `.env`.

| Comando | O que faz |
| --- | --- |
| `npm run up` | Constrói e sobe o produto. Só termina quando ele responde, com a seed carregada |
| `npm run down` | Encerra todos os containers e portas. Os dados do banco ficam guardados |
| `npm run gates` | Roda checagem de tipos, lint e testes em containers e banco próprios |
| `npm run flow` | Executa os passos 1 a 17 do Fluxo do avaliador em um clone limpo do commit atual, em cerca de 3 minutos |

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `bash scripts/gates.sh tests/f01` | Roda só os testes de um caminho |
| `bash scripts/check-env.sh` | Prova o ambiente em um clone limpo: sobe, roda os gates, derruba e sobe de novo |
| `docker compose down -v` | Derruba e apaga também os dados do banco |

O `npm run flow` escolhe projeto e porta próprios, usa os atrasos reais do gateway e imprime uma linha por verificação, com o valor obtido. Ele para no primeiro passo com falha, com código de saída 1, e remove tudo que criou, inclusive com Ctrl+C. Também usa `curl`, como o fluxo do brief. O produto que já estiver no ar não é tocado.

Se a porta 3000 estiver ocupada, escolha outra: `CATRACA_PORT=3100 npm run up`. Para manter duas cópias no ar, dê também um nome a cada uma com `COMPOSE_PROJECT_NAME`, e use as mesmas variáveis ao derrubar.

## Endereços

| O quê | Endereço |
| --- | --- |
| Produto (`$WEB`) | `http://localhost:3000` |
| Área do organizador | `http://localhost:3000/organizador` |
| API de parceiros (`$API`) | `http://localhost:3000`, com as rotas sob `/api/partner` |

## Credenciais

Criadas pela seed em toda subida, sem duplicar. Servem só para o ambiente local.

| Conta | E-mail | Senha |
| --- | --- | --- |
| Organizador A | `organizador.a@catraca.test` | `organizador-a` |
| Organizador B | `organizador.b@catraca.test` | `organizador-b` |
| Participante | `participante@catraca.test` | `participante` |

Chave de parceiro (`$KEY`, cabeçalho `X-Api-Key`): `catraca-parceiro-local`

## Mapa dos artefatos

| Artefato | Onde |
| --- | --- |
| Brief | [docs/BRIEF.md](docs/BRIEF.md) |
| PRD, com features, dependências e waves | [docs/PRD.md](docs/PRD.md) |
| Como cada feature é avaliada | [docs/EVALUATION.md](docs/EVALUATION.md) |
| Estado do projeto, por feature | [.specs/progress.json](.specs/progress.json) |
| Decisões de projeto | [.specs/STATE.md](.specs/STATE.md) |
| Commits citados nos relatórios e seus códigos atuais | [docs/COMMITS.md](docs/COMMITS.md) |
| Porta de entrada dos agentes | [AGENTS.md](AGENTS.md) |

Cada feature tem uma pasta com a spec, o plano (`tasks.md`, com as etapas, e `design.md`, com as decisões técnicas), o contrato e, na subpasta `evaluations`, um relatório por avaliação. O mais recente de cada uma está em [.specs/progress.json](.specs/progress.json).

| Feature | Spec | Plano | Contrato | Avaliações |
| --- | --- | --- | --- | --- |
| [F01 Plataforma, contas e acesso](.specs/features/F01-plataforma) | [spec](.specs/features/F01-plataforma/spec.md) | [tasks](.specs/features/F01-plataforma/tasks.md), [design](.specs/features/F01-plataforma/design.md) | [contrato](.specs/features/F01-plataforma/contract.md) | [01](.specs/features/F01-plataforma/evaluations/01-1a1a643.md) |
| [F02 Eventos e vagas](.specs/features/F02-eventos) | [spec](.specs/features/F02-eventos/spec.md) | [tasks](.specs/features/F02-eventos/tasks.md), [design](.specs/features/F02-eventos/design.md) | [contrato](.specs/features/F02-eventos/contract.md) | [01](.specs/features/F02-eventos/evaluations/01-d23c6e9.md) |
| [F03 Compra, gateway e ingressos](.specs/features/F03-compra) | [spec](.specs/features/F03-compra/spec.md) | [tasks](.specs/features/F03-compra/tasks.md), [design](.specs/features/F03-compra/design.md) | [contrato](.specs/features/F03-compra/contract.md) | [01](.specs/features/F03-compra/evaluations/01-1e2c181.md) |
| [F04 API de parceiros](.specs/features/F04-api-parceiros) | [spec](.specs/features/F04-api-parceiros/spec.md) | [tasks](.specs/features/F04-api-parceiros/tasks.md), [design](.specs/features/F04-api-parceiros/design.md) | [contrato](.specs/features/F04-api-parceiros/contract.md) | [01](.specs/features/F04-api-parceiros/evaluations/01-969edb6.md), [02](.specs/features/F04-api-parceiros/evaluations/02-952fb9e.md) |
| [F05 Check-in](.specs/features/F05-checkin) | [spec](.specs/features/F05-checkin/spec.md) | [tasks](.specs/features/F05-checkin/tasks.md), [design](.specs/features/F05-checkin/design.md) | [contrato](.specs/features/F05-checkin/contract.md) | [01](.specs/features/F05-checkin/evaluations/01-b8465b4.md) |
| [F06 Cancelamento de evento](.specs/features/F06-cancelamento) | [spec](.specs/features/F06-cancelamento/spec.md) | [tasks](.specs/features/F06-cancelamento/tasks.md), [design](.specs/features/F06-cancelamento/design.md) | [contrato](.specs/features/F06-cancelamento/contract.md) | [01](.specs/features/F06-cancelamento/evaluations/01-81142c0.md) |
| [F07 Painel do evento](.specs/features/F07-painel) | [spec](.specs/features/F07-painel/spec.md) | [tasks](.specs/features/F07-painel/tasks.md), [design](.specs/features/F07-painel/design.md) | [contrato](.specs/features/F07-painel/contract.md) | [01](.specs/features/F07-painel/evaluations/01-d9fe48b.md) |

### PRs da wave paralela

A wave W4 foi implementada ao mesmo tempo, com uma branch, uma worktree e um PR por feature. Horários de Brasília, em 27/12/2026:

| Feature | PR | Primeiro commit | Último commit |
| --- | --- | --- | --- |
| F04 API de parceiros | <https://github.com/denisfrm/desafio-catraca/pull/4> | 22:44:58 | 22:58:25 |
| F05 Check-in | <https://github.com/denisfrm/desafio-catraca/pull/5> | 22:44:20 | 23:03:02 |
| F06 Cancelamento de evento | <https://github.com/denisfrm/desafio-catraca/pull/6> | 22:44:41 | 23:21:35 |

## Decisões

- **Stack**: um único app TypeScript em Fastify serve as páginas, com HTML montado no servidor, e a API, sobre Postgres. São poucas peças e nenhum build de frontend, e o banco é quem garante as regras que dependem de concorrência. O Node 24 executa o TypeScript direto; `tsc` só checa os tipos.
- **Subida**: o app aplica as migrations e a seed antes de abrir a porta, e o comando de subir espera o produto responder. Quando ele termina, tudo está pronto.
- **Gates isolados**: os testes usam um Postgres descartável, em outro projeto Compose, com um banco por arquivo de teste. Rodam com o produto no ar sem tocar nos dados dele, e várias worktrees rodam ao mesmo tempo.
- **Senhas e sessões**: a senha é guardada como hash `scrypt` com sal próprio. A sessão vive no banco, por 7 dias, e o banco guarda só o hash do token. Sair apaga a sessão, então o cookie antigo deixa de valer.
- **Área do organizador**: uma única verificação cobre tudo sob `/organizador`, inclusive endereço inexistente. Visitante vai para o login e participante recebe 403.
- **Vagas**: são contadas a partir dos ingressos, em uma única view do banco (`event_seats`), sem contador guardado que possa divergir. Editar e publicar travam a linha do evento antes de conferir estado e vagas, então a lotação nunca fica abaixo do que já foi vendido.
- **Lotação sob compras simultâneas (R07)**: toda venda, da vitrine ou da API, passa por uma única função, `purchaseTicket`. Em uma transação, ela trava a linha do evento (`SELECT ... FOR UPDATE`), conta as vagas em outro comando e só então cria o ingresso. As compras do mesmo evento formam fila na trava, e a contagem, feita depois da espera, já enxerga os ingressos das que vieram antes, porque no isolamento READ COMMITTED cada comando lê o que foi confirmado até ele começar. Contar no mesmo comando que trava usaria uma leitura antiga. Mudar a lotação usa a mesma trava, e eventos diferentes não esperam um pelo outro. A prova está em `tests/f03/concurrency.test.ts`: 30 compras simultâneas em lotação 5, em 10 eventos novos, vendem sempre 5.
- **Resposta assíncrona do gateway**: a compra grava, na mesma transação, o ingresso pendente e um registro em `gateway_requests` com a resposta que o gateway simulado vai dar e a hora em que ela vence. A página responde logo depois, sem esperar. Um worker no próprio app consulta o banco a cada 250 ms e aplica as respostas vencidas, só a ingressos ainda pendentes: a aprovação confirma, a recusa libera a vaga, e uma resposta tardia não muda mais nada. Como nada fica na memória, reiniciar o app não perde respostas: as que venceram com ele parado são aplicadas na subida.
- **Cancelamento contra respostas tardias**: cancelar muda o evento e todos os ingressos em uma única transação, sob a mesma trava das compras: confirmados viram estornados e pendentes viram cancelados. A resposta do gateway só muda ingresso ainda pendente (`UPDATE ... WHERE status = 'pending'`, em `settleTicket`). Se ela chega depois, não encontra nenhum e nada muda. Se chega durante o cancelamento, um espera o outro no ingresso e relê o status, então um ingresso recém-confirmado também vira estornado. Uma compra simultânea entra antes e é cancelada junto, ou espera a trava e é recusada. As provas estão em `tests/f06/late-answers.test.ts` e `tests/f06/concurrency.test.ts`.
- **Painel**: os números são contados a partir dos ingressos a cada leitura, sem total acumulado, e a receita soma o preço gravado em cada compra. O check-in continua registrado em ingresso estornado, mas o painel só conta check-in de confirmado.
- **Avaliação isolada do implementador**: quem implementa não avalia. Cada avaliação é feita por um agente novo, de contexto vazio, que recebe só o contrato, a spec, o design, o brief e o [roteiro de avaliação](docs/EVALUATION.md), nunca uma explicação de quem implementou. Ele sobe a própria cópia do commit, executa cada item do contrato, registra a evidência e não corrige nada. Cada rodada gera um relatório novo, que não é alterado depois do commit. A F04 mostra o ciclo: a [primeira avaliação](.specs/features/F04-api-parceiros/evaluations/01-969edb6.md) reprovou um id com codificação percentual inválida, que recebia 400 em vez do 401 do contrato; depois da correção, a [segunda](.specs/features/F04-api-parceiros/evaluations/02-952fb9e.md) executou o contrato inteiro de novo e aprovou.
- **Cartão**: o banco guarda só os 4 últimos dígitos, e o número completo não vai para os logs.
