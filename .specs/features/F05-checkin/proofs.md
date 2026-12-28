# F05-checkin proofs

**HEAD**: 4dc017c
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 11 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| F05-01 | `run all` | pass |
| F05-02 | `run all` | pass |
| F05-03 | `run all` | pass |
| F05-04 | `run all` | pass |
| F05-05 | `run all` | pass |
| F05-06 | `run all` | pass |
| F05-20 | `run all` | pass |
| X-07 | `run all` | pass |
| X-08 | `run all` | pass |
| X-16 | `run all` | pass |
| Build | `npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f05/order.test.ts > F05-03 ingresso cancelled em evento não cancelado não libera a entrada nem registra check-in 9ms
 ✓ tests/f05/order.test.ts > F05-03 ingresso refunded em evento não cancelado não libera a entrada nem registra check-in 8ms
 ✓ tests/f05/order.test.ts > F05-03 ingresso já utilizado e depois estornado exibe Ingresso não confirmado 11ms
 ✓ tests/f05/order.test.ts > F05-05 ingresso já utilizado não libera de novo e mantém o primeiro registro 14ms
 ✓ tests/f05/concurrency.test.ts > F05-06 10 check-ins simultâneos liberam uma entrada, ingresso 7 13ms
 ✓ tests/f05/concurrency.test.ts > F05-06 10 check-ins simultâneos liberam uma entrada, ingresso 8 14ms
 ✓ tests/f05/concurrency.test.ts > F05-06 10 check-ins simultâneos liberam uma entrada, ingresso 9 15ms
 ✓ tests/f05/concurrency.test.ts > F05-06 10 check-ins simultâneos liberam uma entrada, ingresso 10 17ms
 ✓ tests/f05/concurrency.test.ts > F05-06 check-ins simultâneos de ingressos diferentes liberam todos 28ms
 ✓ tests/f05/concurrency.test.ts > F05-02 check-in que espera um cancelamento encontra o evento cancelado 12ms

 Test Files  6 passed (6)
      Tests  46 passed (46)
   Start at  02:00:00
   Duration  991ms (tests 66%, transform 17%, import 16%, worker 1%)
```
