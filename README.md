# Catraca

Venda de ingressos para eventos pequenos: vitrine para participantes, área de gestão para organizadores e API para parceiros. O que o produto faz está em [docs/BRIEF.md](docs/BRIEF.md).

## Como rodar

Pré-requisitos: Docker com Compose v2, Git e Node.js LTS. Não é preciso rodar `npm install` nem criar arquivo `.env`.

| Comando | O que faz |
| --- | --- |
| `npm run up` | Constrói e sobe o produto. Só termina quando ele responde, com a seed carregada |
| `npm run down` | Encerra todos os containers e portas. Os dados do banco ficam guardados |
| `npm run gates` | Roda checagem de tipos, lint e testes em containers e banco próprios |

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `bash scripts/gates.sh tests/f01` | Roda só os testes de um caminho |
| `bash scripts/check-env.sh` | Prova o ambiente em um clone limpo: sobe, roda os gates, derruba e sobe de novo |
| `docker compose down -v` | Derruba e apaga também os dados do banco |

Se a porta 3000 estiver ocupada, escolha outra: `CATRACA_PORT=3100 npm run up`. Para manter duas cópias no ar, dê também um nome a cada uma com `COMPOSE_PROJECT_NAME`, e use as mesmas variáveis ao derrubar.

## Endereços

| O quê | Endereço |
| --- | --- |
| Produto (`$WEB`) | `http://localhost:3000` |
| Área do organizador | `http://localhost:3000/organizador` |
| API de parceiros (`$API`) | `http://localhost:3000`, com as rotas sob `/api/partner` (entram com a feature F04) |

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
| Porta de entrada dos agentes | [AGENTS.md](AGENTS.md) |

A pasta de cada feature tem a spec (`spec.md`), o plano (`design.md` e `tasks.md`) e o contrato (`contract.md`). Os relatórios de avaliação entram na subpasta `evaluations`.

| Feature | Pasta |
| --- | --- |
| F01 Plataforma, contas e acesso | [.specs/features/F01-plataforma](.specs/features/F01-plataforma) |
| F02 Eventos e vagas | [.specs/features/F02-eventos](.specs/features/F02-eventos) |
| F03 Compra, gateway e ingressos | [.specs/features/F03-compra](.specs/features/F03-compra) |
| F04 API de parceiros | [.specs/features/F04-api-parceiros](.specs/features/F04-api-parceiros) |
| F05 Check-in | [.specs/features/F05-checkin](.specs/features/F05-checkin) |
| F06 Cancelamento de evento | [.specs/features/F06-cancelamento](.specs/features/F06-cancelamento) |
| F07 Painel do evento | [.specs/features/F07-painel](.specs/features/F07-painel) |

## Decisões

- **Stack**: um único app TypeScript em Fastify serve as páginas, com HTML montado no servidor, e a API, sobre Postgres. São poucas peças e nenhum build de frontend, e o banco é quem garante as regras que dependem de concorrência. O Node 24 executa o TypeScript direto; `tsc` só checa os tipos.
- **Subida**: o app aplica as migrations e a seed antes de abrir a porta, e o comando de subir espera o produto responder. Quando ele termina, tudo está pronto.
- **Gates isolados**: os testes usam um Postgres descartável, em outro projeto Compose, com um banco por arquivo de teste. Rodam com o produto no ar sem tocar nos dados dele, e várias worktrees rodam ao mesmo tempo.
- **Senhas e sessões**: a senha é guardada como hash `scrypt` com sal próprio. A sessão vive no banco, por 7 dias, e o banco guarda só o hash do token. Sair apaga a sessão, então o cookie antigo deixa de valer.
- **Área do organizador**: uma única verificação cobre tudo sob `/organizador`, inclusive endereço inexistente. Visitante vai para o login e participante recebe 403.
- **Vagas**: são contadas a partir dos ingressos, em uma única view do banco (`event_seats`), sem contador guardado que possa divergir. Editar e publicar travam a linha do evento antes de conferir estado e vagas, então a lotação nunca fica abaixo do que já foi vendido.
- **Lotação sob compras simultâneas (R07)**: toda venda, da vitrine ou da API, passa por uma única função, `purchaseTicket`. Em uma transação, ela trava a linha do evento (`SELECT ... FOR UPDATE`), conta as vagas em outro comando e só então cria o ingresso. As compras do mesmo evento formam fila na trava, e a contagem, feita depois da espera, já enxerga os ingressos das que vieram antes, porque no isolamento READ COMMITTED cada comando lê o que foi confirmado até ele começar. Contar no mesmo comando que trava usaria uma leitura antiga. Mudar a lotação usa a mesma trava, e eventos diferentes não esperam um pelo outro. A prova está em `tests/f03/concurrency.test.ts`: 30 compras simultâneas em lotação 5, em 10 eventos novos, vendem sempre 5.
- **Resposta assíncrona do gateway**: a compra grava, na mesma transação, o ingresso pendente e um registro em `gateway_requests` com a resposta que o gateway simulado vai dar e a hora em que ela vence. A página responde logo depois, sem esperar. Um worker no próprio app consulta o banco a cada 250 ms e aplica as respostas vencidas, só a ingressos ainda pendentes: a aprovação confirma, a recusa libera a vaga, e uma resposta tardia não muda mais nada. Como nada fica na memória, reiniciar o app não perde respostas: as que venceram com ele parado são aplicadas na subida.
- **Cartão**: o banco guarda só os 4 últimos dígitos, e o número completo não vai para os logs.
