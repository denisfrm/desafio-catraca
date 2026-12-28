# F01 Plataforma, contas e acesso Specification

**Approved**: 2026-12-27 - user: "Sim, aprovo tudo"

## Problem Statement

Agentes, avaliadores e o próprio produto precisam de um ambiente que suba com um comando e de contas com papéis. Sem isso, nenhuma outra feature pode ser construída nem avaliada.

## Goals

- [ ] Clone limpo até produto acessível com um comando.
- [ ] Participante se cadastra, entra e sai; a área de organizador fica fechada para quem não é organizador.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Cadastro de organizador, recuperação de senha | PRD, Fora de escopo |
| Limite de tentativas de login | Ambiente só local |

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N7 | A senha em texto puro ir para o banco ou para os logs | F01-05 |

## External behavior

None - nenhum terceiro é chamado; imagens Docker e pacotes npm só entram no build.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Duração da sessão | 7 dias, no servidor | O brief não define; cobre o uso normal sem renovar | y - Q2 |
| Resposta a quem não pode entrar na área de organizador | Visitante vai para o login; participante recebe página 403 | O brief só exige que não acessem | y - Q2 |

**Open questions:** none

## Answers

- Q1 aprovação do PRD, com P5 (senha e e-mail), P8 (seed só com contas) e P9 (derrubar preserva os dados): "Sim aprovo" - criteria F01-02, F01-04, F01-06, F01-23
- Q2 aprovação das specs com os padrões da tabela acima: "Sim, aprovo tudo" - criteria F01-08, F01-22, F01-24

## User Stories

### P1: Ambiente de um comando ⭐ MVP

**User Story**: As a agente ou avaliador, I want subir, derrubar e testar com um comando cada so that o ambiente não dependa de ninguém.

**Why P1**: tudo o mais depende disso.

**Acceptance Criteria**:

1. **F01-01** WHEN `npm run up` roda em um clone limpo, sem arquivo `.env` THEN o sistema SHALL responder em `http://localhost:3000` com a seed carregada antes de o comando terminar.
2. **F01-02** WHEN `npm run down` roda THEN o sistema SHALL encerrar todos os containers e portas da subida, e um novo `npm run up` SHALL funcionar com os dados anteriores preservados.
3. **F01-03** WHEN `npm run gates` roda THEN o sistema SHALL executar checagem de tipos, lint e todos os testes em banco próprio, sem alterar os dados do produto em execução e sem deixar container.
4. **F01-04** WHEN a seed roda duas vezes THEN o sistema SHALL manter exatamente dois organizadores, um participante e uma chave de parceiro, todos com as credenciais do README.

5. **F01-24** The raiz do repositório SHALL ter um `AGENTS.md` com os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos, e um `README.md` com comandos, endereços, credenciais da seed e chave de parceiro.

**Independent Test**: clonar em pasta vazia, subir, entrar como organizador A, derrubar, subir de novo e entrar outra vez.

### P1: Conta de participante ⭐ MVP

**User Story**: As a visitante, I want criar conta, entrar e sair so that eu possa comprar ingressos.

**Why P1**: a compra na vitrine exige participante.

**Acceptance Criteria**:

1. **F01-05** WHEN o visitante envia nome, e-mail e senha válidos no cadastro THEN o sistema SHALL criar uma conta de participante, deixá-la logada e guardar a senha só como hash com sal.
2. **F01-06** IF o nome está vazio, o e-mail é mal formado ou já usado, ou a senha tem menos de 8 caracteres THEN o sistema SHALL responder 422 com a mensagem do campo e não criar conta.
3. **F01-07** IF o cadastro recebe um campo de papel, como `role=organizer` THEN o sistema SHALL ignorá-lo e criar um participante.
4. **F01-20** IF o e-mail não existe ou a senha está errada THEN o sistema SHALL responder 401 com `E-mail ou senha inválidos`, a mesma mensagem nos dois casos.
5. **F01-21** WHEN o usuário usa "Sair" THEN o sistema SHALL invalidar a sessão no servidor, e o cookie antigo SHALL deixar de dar acesso.
6. **F01-22** WHILE a sessão tem mais de 7 dias o sistema SHALL tratar o portador como visitante.
7. **F01-23** WHEN o usuário entra com o e-mail em outra combinação de maiúsculas THEN o sistema SHALL reconhecer a mesma conta.

**Independent Test**: criar conta, sair, entrar com o e-mail em maiúsculas.

### P1: Área de organizador fechada ⭐ MVP

**User Story**: As a organizador, I want que só organizadores entrem na minha área so that meus dados não vazem.

**Why P1**: R13.

**Acceptance Criteria**:

1. **F01-08** IF um visitante ou participante pede qualquer endereço sob `/organizador`, por GET ou POST, existente ou não THEN o sistema SHALL redirecionar o visitante para `/entrar` e responder 403 ao participante, sem executar a ação.

**Independent Test**: abrir `/organizador` deslogado, como participante e como organizador.

## Sources

- `docs/PRD.md` - critérios F01-AC01 a F01-AC09
- `docs/BRIEF.md` - R13, requisito 3 e critérios de Ambiente e harness
