# F01 Plataforma, contas e acesso: contrato

Acordo entre implementador e avaliador. Ambiente comum e formato do relatório: [EVALUATION.md](../../../docs/EVALUATION.md).

## Pré-requisitos

- Docker e Node, sem `npm install`.
- Nenhum arquivo `.env`.

## Itens

| Item | Ação | Resultado esperado |
| --- | --- | --- |
| K01 | `git clone` da branch em pasta vazia e `npm run up`, com projeto e porta próprios | Termina com código 0; em seguida `GET /` responde 200 e o organizador A consegue entrar |
| K02 | Criar uma conta, `npm run down`, `docker ps` e `curl` na porta | Nenhum container do projeto; conexão recusada |
| K03 | `npm run up` de novo | Código 0; as contas da seed e a conta criada em K02 entram |
| K04 | Com o produto no ar, `npm run gates` | Código 0; mostra checagem de tipos, lint e testes; a contagem de `users` é igual antes e depois; nenhum container `catraca-gates` sobra |
| K05 | `docker compose restart app` e `sql` em `users` e `partners` | 2 organizadores e 1 participante da seed, 1 parceiro, sem duplicata |
| K06 | `docker compose config` e busca por chave de pagamento no repositório | Nenhuma variável de pagamento é exigida |
| K07 | Cadastrar nome, e-mail e senha válidos em `/cadastro` | Conta logada com papel `participant`; `password_hash` não contém a senha |
| K08 | `docker compose logs app` depois de K07 e de um login | A senha não aparece |
| K09 | Cadastrar com e-mail repetido, `ana@`, senha de 7 caracteres e nome vazio | 422 com mensagem em cada caso; nenhuma conta nova |
| K10 | Dois cadastros simultâneos com o mesmo e-mail | Uma única conta criada; nenhum 500 |
| K11 | Cadastrar enviando também `role=organizer` | Conta criada como `participant` |
| K12 | Entrar com senha errada e com e-mail inexistente | 401 e `E-mail ou senha inválidos` nos dois |
| K13 | Entrar com o e-mail em maiúsculas | Login aceito |
| K14 | Sair e reusar o cookie anterior | Tratado como visitante |
| K15 | `GET /organizador`, `GET /organizador/qualquer` e `POST /organizador/eventos` como visitante e como participante | Visitante: redirecionado para `/entrar`. Participante: 403 |
| K16 | Ler `AGENTS.md` e `README.md`; abrir cada caminho citado; usar as credenciais | Comandos, regras e mapa no `AGENTS.md`; README com comandos, endereços e credenciais que funcionam; todos os caminhos existem |

## Mapeamento

| Critério do PRD | Itens |
| --- | --- |
| F01-AC01 | K01, K06 |
| F01-AC02 | K02, K03 |
| F01-AC03 | K04 |
| F01-AC04 | K01, K05 |
| F01-AC05 | K07, K08, K12, K13, K14 |
| F01-AC06 | K09, K10 |
| F01-AC07 | K11 |
| F01-AC08 | K15 |
| F01-AC09 | K16 |
