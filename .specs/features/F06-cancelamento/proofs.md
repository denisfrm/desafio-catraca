# F06-cancelamento proofs

**HEAD**: e4bc4be
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 12 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| F06-20 | `run all` | pass |
| F06-01 | `run all` | pass |
| F06-02 | `run all` | pass |
| F06-21 | `run all` | pass |
| X-09 | `run all` | pass |
| F06-03 | `run all` | pass |
| F06-04 | `run all` | pass |
| F06-05 | `run all` | pass |
| X-10 | `run all` | pass |
| X-17 | `run all` | pass |
| X-18 | `run all` | pass |
| Build | `npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f06/concurrency.test.ts > F06-05 compras e respostas simultâneas ao cancelamento, evento 5 361ms
 ✓ tests/f06/concurrency.test.ts > F06-05 compras e respostas simultâneas ao cancelamento, evento 6 350ms
 ✓ tests/f06/concurrency.test.ts > F06-05 compras e respostas simultâneas ao cancelamento, evento 7 359ms
 ✓ tests/f06/concurrency.test.ts > F06-05 compras e respostas simultâneas ao cancelamento, evento 8 351ms
 ✓ tests/f06/concurrency.test.ts > F06-05 compras e respostas simultâneas ao cancelamento, evento 9 342ms
 ✓ tests/f06/concurrency.test.ts > F06-05 compras e respostas simultâneas ao cancelamento, evento 10 346ms
 ✓ tests/f06/concurrency.test.ts > F06-05 cancelamento que espera uma compra alcança o ingresso dela 216ms
 ✓ tests/f06/concurrency.test.ts > F06-05 cancelamento que espera a resposta approved termina em refunded, e compra que o espera é recusada 13ms
 ✓ tests/f06/concurrency.test.ts > F06-05 cancelamento que espera a resposta declined termina em declined, e compra que o espera é recusada 10ms
 ✓ tests/f06/concurrency.test.ts > F06-01 dois cancelamentos simultâneos: só um cancela 5ms

 Test Files  6 passed (6)
      Tests  67 passed (67)
   Start at  02:14:39
   Duration  9.75s (tests 91%, transform 5%, import 4%)
```
