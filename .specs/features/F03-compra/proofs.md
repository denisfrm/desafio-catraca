# F03-compra proofs

**HEAD**: a5bd3f7
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 18 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| F03-01 | `run all` | pass |
| F03-02 | `run all` | pass |
| F03-05 | `run all` | pass |
| F03-10 | `run all` | pass |
| F03-21 | `run all` | pass |
| X-04 | `run all` | pass |
| F03-06 | `run all` | pass |
| F03-20 | `run all` | pass |
| F03-08 | `run all` | pass |
| F03-03 | `run all` | pass |
| F03-04 | `run all` | pass |
| F03-22 | `run all` | pass |
| F03-09 | `run all` | pass |
| F03-11 | `run all` | pass |
| F03-07 | `run all` | pass |
| F03-23 | `run all` | pass |
| X-02 | `run all` | pass |
| Build | `npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f03/gateway.test.ts > F03-03 o worker aplica as respostas rápidas entre 2 e 5 s depois da compra 3233ms
 ✓ tests/f03/gateway.test.ts > F03-03 os atrasos podem ser trocados pelo ambiente, e um valor inválido impede a subida 1ms
 ✓ tests/f03/gateway.test.ts > F03-04 aprovação confirma e mantém a vaga; recusa libera a vaga para nova compra 32ms
 ✓ tests/f03/gateway.test.ts > F03-04 respostas entregues por dois processos ao mesmo tempo valem uma vez cada 35ms
 ✓ tests/f03/gateway.test.ts > F03-22 resposta para ingresso confirmed não muda o status 11ms
 ✓ tests/f03/gateway.test.ts > F03-22 resposta para ingresso declined não muda o status 7ms
 ✓ tests/f03/gateway.test.ts > F03-22 resposta para ingresso cancelled não muda o status 9ms
 ✓ tests/f03/gateway.test.ts > F03-22 resposta para ingresso refunded não muda o status 8ms
 ✓ tests/f03/restart.test.ts > F03-09 depois de cair, o app aplica a resposta vencida em 1 s e a outra no prazo 7294ms
 ✓ tests/f03/restart.test.ts > F03-11 o número completo do cartão não vai para o banco nem para os logs 133ms

 Test Files  6 passed (6)
      Tests  71 passed (71)
   Start at  01:30:46
   Duration  8.30s (tests 91%, import 4%, transform 4%)
```
