# F01 Plataforma, contas e acesso Design

**Spec**: `.specs/features/F01-plataforma/spec.md`
**Status**: Approved
**Reviewed**: review.md

## Architecture Overview

Um processo Node 24 serve as páginas e a API. Na subida, ele aplica as migrations, roda a seed e só então abre a porta. O TypeScript roda direto no Node, sem etapa de build; `tsc` só checa tipos.

```mermaid
flowchart LR
  U[npm run up] --> DB[(Postgres 17)]
  U --> A[container app]
  A --> M[migrations] --> S[seed] --> L[porta 3000]
  L --> H[/health consulta o banco/]
```

## Code Reuse Analysis

Repositório sem código. Este design define os padrões que as outras features reutilizam.

```
compose.yml            app + db, nome do projeto catraca
compose.gates.yml      gates + banco próprio, sem porta publicada
Dockerfile             node:24-alpine, npm ci, usuário node, init
migrations/NNN_nome.sql
scripts/               gates.sh, check-env.sh
src/server.ts          migrate, seed, listen, encerramento por SIGTERM
src/app.ts             buildApp(deps): FastifyInstance, registra as rotas de cada feature
src/config.ts          lê o ambiente uma vez, com padrão para tudo
src/db.ts              pool e withTx
src/seed.ts
src/ids.ts             newId(prefix)
src/web/html.ts        html``, raw, layout
src/web/format.ts      dinheiro e datas
src/accounts/          contas, sessão e rotas
tests/support/app.ts   app de teste com banco próprio
tests/fNN/*.test.ts
```

## Components

### Comandos

| Comando | O que faz |
| --- | --- |
| `npm run up` | `docker compose up -d --build --wait` |
| `npm run down` | `docker compose down --remove-orphans`; o volume do banco fica |
| `npm run gates` | `bash scripts/gates.sh`: tsc, biome e vitest em `compose.gates.yml` |
| `bash scripts/gates.sh tests/fNN` | só os testes do caminho, com o nome de cada um (`--reporter=verbose`) |

- Nenhum comando exige `npm install` na máquina.
- `db` tem healthcheck por TCP, `pg_isready -h 127.0.0.1`, porque durante a criação do banco a imagem responde só no socket. `app` espera com `depends_on: condition: service_healthy` e tem healthcheck em `/health`, que o `--wait` aguarda. `compose.gates.yml` segue a mesma regra.
- `gates.sh` usa o projeto Compose `catraca-gates-<hash do caminho da pasta>`, então worktrees rodam ao mesmo tempo. Um `trap` executa `down -v` em qualquer saída, e o código de saída é o dos testes.
- `CATRACA_PORT` (padrão 3000) e `COMPOSE_PROJECT_NAME` (padrão `catraca`) permitem subir uma cópia por worktree. O Postgres não publica porta.

### Banco (`src/db.ts`)

- `type Db = pg.Pool | pg.PoolClient`
- `withTx<T>(pool: pg.Pool, fn: (tx: pg.PoolClient) => Promise<T>): Promise<T>`: BEGIN, COMMIT, ROLLBACK em erro, sempre devolve a conexão. Isolamento READ COMMITTED.
- `migrate(pool)`: aplica os arquivos em ordem, um por transação, sob `pg_advisory_lock`, e registra em `schema_migrations`.
- `newId(prefix: 'usr' | 'evt' | 'tkt'): string`: prefixo, `_` e 12 caracteres `[a-z0-9]` de `crypto.randomInt`.

### Montagem do app (`src/app.ts`, `src/config.ts`)

- `type Range = [min: number, max: number]`
- `type Config = {port: number, databaseUrl: string, sessionDays: number, partnerKey: string, gatewayFastMs: Range, gatewaySlowMs: Range, runWorker: boolean}`. F03 acrescenta os três últimos campos.
- `type Deps = {pool: pg.Pool, config: Config, gateway: Gateway}`. F03 acrescenta `gateway`.
- `type FeatureRoutes = (scope: FastifyInstance, deps: Deps) => void`. Toda feature registra rotas com essa assinatura, em `publicRoutes` (`src/app.ts`) ou `organizerRoutes`.
- `buildApp(deps: Deps): Promise<FastifyInstance>`

### Contas e sessão (`src/accounts/`)

- `createParticipant(db, {name, email, password}): Promise<User | 'email_taken'>`: o índice único decide o duplicado, então dois cadastros simultâneos não criam duas contas.
- `authenticate(db, email, password): Promise<User | null>`: calcula o hash mesmo quando o e-mail não existe.
- `createSession(db, userId)`, `userFromSession(db, token)`, `deleteSession(db, token)`: token de 32 bytes no cookie `sid`, `HttpOnly`, `SameSite=Lax`, `Path=/`. O banco guarda só o SHA-256 dele.
- `request.user: User | null`, preenchido por um hook global. `User = {id, name, email, role: 'participant' | 'organizer'}`.
- Escopo `/organizador` (`src/organizer/scope.ts`): um plugin com hook `onRequest` aplica F01-08. Ele registra o próprio `setNotFoundHandler`; sem isso, o Fastify manda rota inexistente para o 404 da raiz e o hook não roda. As features entram na lista `organizerRoutes: FeatureRoutes[]` desse arquivo.
- `isValidEmail(value: unknown): value is string`: usada pelo cadastro e por F04.
- `partnerFromKey(db, key): Promise<{id} | null>`: compara o SHA-256 da chave. F04 consome.
- Rotas: `GET|POST /cadastro` (`name`, `email`, `password`), `GET|POST /entrar` (`email`, `password`), `POST /sair`. Depois de entrar, organizador vai para `/organizador` e participante para `/`.

### HTML e formatação (`src/web/`)

- `` html`...` `` escapa todo valor interpolado, exceto `Html` aninhado. Devolve `Html`.
- `layout({title, user, body}): string`: página completa, com navegação conforme o papel.
- `formatBRL(cents): string`: `R$ 1.350,00` com espaço comum, porque `Intl` usa espaço não separável.
- `formatDateTime(date): string`: `20/01/2027 21:00`. `toIsoBrasilia(date): string`: `2027-01-20T21:00:00-03:00`. `parseLocalDateTime(text): Date | null`. O deslocamento é fixo em `-03:00`, porque o Brasil não tem horário de verão desde 2019.

### Testes (`tests/support/app.ts`)

- `testApp(overrides?: Partial<Config>): Promise<{app, deps, pool, loginAs(email, password), close()}>`: cria um banco de nome aleatório, aplica migrations e seed e não inicia o worker do gateway. `loginAs` devolve o cookie. Cada arquivo de teste usa o seu banco, então rodam em paralelo.

## Data Models

`001_accounts.sql`

| Tabela | Colunas |
| --- | --- |
| `users` | `id text pk`, `name text`, `email text` guardado em minúsculas, `unique`, `password_hash text`, `role text check in (participant, organizer)`, `created_at timestamptz` |
| `sessions` | `token_hash text pk`, `user_id fk users`, `expires_at timestamptz` |
| `partners` | `id text pk`, `name text`, `key_hash text unique` |

Seed, com `ON CONFLICT DO NOTHING` por chave fixa:

| Conta | E-mail | Senha |
| --- | --- | --- |
| Organizador A | `organizador.a@catraca.test` | `organizador-a` |
| Organizador B | `organizador.b@catraca.test` | `organizador-b` |
| Participante | `participante@catraca.test` | `participante` |
| Chave de parceiro | - | `catraca-parceiro-local` |

## Error Handling

- Formulário inválido devolve 422 com a página; a validação termina antes de qualquer escrita.
- Um `setErrorHandler` devolve página 500 genérica e registra o erro sem o corpo da requisição.
- Caractere nulo em campo de texto conta como valor inválido, porque o Postgres o recusa.

## Must never

| # | Mechanism |
| --- | --- |
| N7 | `scrypt` com sal por senha em `createParticipant` e na seed. O logger do Fastify não registra corpo nem cookie. |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| --- | --- | --- | --- |
| Porta 3000 ocupada na máquina do avaliador | `compose.yml` | A subida falha | `CATRACA_PORT`, documentada no README |
| Pastas de ferramentas na raiz | raiz | Ruído no repositório público | Continuam fora do Git |
| Requisição forjada de outro site | formulários | Ação sem intenção do usuário | `SameSite=Lax` e nenhuma mudança por GET |

## Tech Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| Execução do TypeScript | Node 24 nativo, só sintaxe apagável | Sem build nem transpilador |
| Framework de testes | Vitest com `app.inject` e Postgres real | As regras críticas vivem no banco; dublê não provaria nada |
| Migrations | SQL numerado e executor próprio | Uma dependência a menos |
| Lint | Biome | Uma ferramenta para lint e formatação |
