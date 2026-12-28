# Como avaliar uma feature

O avaliador é um agente de contexto vazio. Ele recebe este arquivo, o `contract.md`, o `spec.md` e o `design.md` da feature, `docs/BRIEF.md` e a branch. Não recebe explicação do implementador e não corrige nada.

## Ambiente comum a todos os contratos

1. Na worktree da branch, anote `git rev-parse HEAD`. A árvore precisa estar limpa.
2. Suba uma cópia isolada: `COMPOSE_PROJECT_NAME=eval-<feature> CATRACA_PORT=<porta livre> npm run up`. `$WEB` e `$API` são `http://localhost:<porta>`.
3. Contas da seed e `$KEY` estão no `README.md`.
4. Entre e envie formulários com `curl` e um arquivo de cookies por pessoa, ou com o navegador. Os campos e as rotas estão no `design.md` da feature.
5. `sql` significa `docker compose -p eval-<feature> exec -T db psql -U catraca -d catraca -c "<comando>"`.
6. Ao final, derrube a cópia: `docker compose -p eval-<feature> down -v`.

## Regras

- Execute cada item do contrato e registre o que observou. Teste automatizado verde não substitui o item, exceto quando o próprio item é o comando de teste.
- Cada item recebe `aprovado` ou `reprovado`. Item que não pôde ser executado é `reprovado`, com o motivo.
- Problema fora do contrato vai em "Observações" e, se quebra uma regra do brief, reprova a feature.
- O veredito geral só é `APROVADO` com todos os itens aprovados.

## Relatório

Um arquivo novo por avaliação: `.specs/features/<feature>/evaluations/<NN>-<commit curto>.md`. Depois do commit, ele nunca é alterado. Uma nova rodada gera outro arquivo.

Conteúdo obrigatório: data e hora, commit avaliado, ferramenta e versão, modelo, veredito geral, tabela com item, veredito e evidência, e a saída dos comandos que sustentam cada evidência.
