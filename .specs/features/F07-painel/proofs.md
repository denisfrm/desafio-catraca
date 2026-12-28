# F07-painel proofs

**HEAD**: dce88a3
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 11 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `npm run flow` | pass |
| F07-01 | `run all` | pass |
| F07-02 | `run all` | pass |
| F07-03 | `run all` | pass |
| X-11 | `run all` | pass |
| X-12 | `run all` | pass |
| X-13 | `run all` | pass |
| X-14 | `run all` | pass |
| X-15 | `run all` | pass |
| F07-20 | `check C1` | pass |
| Build | `npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f07/dashboard.test.ts > F07-01 cada rótulo aparece uma única vez na página de gestão 6ms
 ✓ tests/f07/dashboard.test.ts > F07-02 a receita sai no formato R$ 1.350,00, com espaço comum 5ms
 ✓ tests/f07/dashboard.test.ts > F07-02 a soma passa do maior inteiro de 32 bits sem erro 12ms
 ✓ tests/f07/dashboard.test.ts > F07-03 sem vendas, rascunho e publicado mostram zeros e a lotação inteira 5ms
 ✓ tests/f07/dashboard.test.ts > X-12 a receita soma o preço de cada compra, sem pendente nem recusado 14ms
 ✓ tests/f07/encounters.test.ts > X-11 mudar a lotação na gestão muda as vagas disponíveis do painel 27ms
 ✓ tests/f07/encounters.test.ts > X-11 outro organizador recebe o 404 de evento inexistente, sem nenhum número 7ms
 ✓ tests/f07/encounters.test.ts > X-13 uma compra da vitrine e uma da API somam nos mesmos números 13ms
 ✓ tests/f07/encounters.test.ts > X-14 um check-in aumenta só Check-ins, e repetir o código não conta de novo 14ms
 ✓ tests/f07/encounters.test.ts > X-15 cancelar zera tudo, inclusive o check-in feito, e conta os estornados 14ms

 Test Files  2 passed (2)
      Tests  11 passed (11)
   Start at  02:41:02
   Duration  718ms (tests 63%, transform 21%, import 16%, worker 1%)
```

`npm run flow` - exit 0

```
ok     passo 16: GET /events com chave errada responde 401 unauthorized [{"status":401,"body":{"error":"unauthorized"}}]
ok     passo 16: POST /events/{id}/purchases sem o cabeçalho responde 401 unauthorized [{"status":401,"body":{"error":"unauthorized"}}]
ok     passo 16: POST /events/{id}/purchases com chave errada responde 401 unauthorized [{"status":401,"body":{"error":"unauthorized"}}]
ok     passo 16: GET /tickets/{id} sem o cabeçalho responde 401 unauthorized [{"status":401,"body":{"error":"unauthorized"}}]
ok     passo 16: GET /tickets/{id} com chave errada responde 401 unauthorized [{"status":401,"body":{"error":"unauthorized"}}]
ok     passo 16: compra com "cardNumber":"123" responde 422 invalid_request [{"status":422,"body":{"error":"invalid_request"}}]
ok     passo 16: consulta de ticketId inexistente responde 404 ticket_not_found [{"status":404,"body":{"error":"ticket_not_found"}}]
Passos 2 a 16: 69 verificações aprovadas
ok     passo 17: o comando de gates passa, com testes automatizados [Tests  420 passed]
ok     passo 17: nenhuma porta que a subida abriu responde [35063]
ok     passo 17: nenhum container do projeto continua rodando [nenhum]
ok     passo 17: subir de novo funciona, e as credenciais da seed continuam entrando
Fluxo aprovado
npm notice run catraca@1.0.0 flow
npm notice run bash scripts/flow.sh
```
