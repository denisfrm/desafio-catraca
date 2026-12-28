# F04-api-parceiros proofs

**HEAD**: 9a1ff07
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 11 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| F04-02 | `run all` | pass |
| X-03 | `run all` | pass |
| F04-04 | `run all` | pass |
| F04-01 | `run all` | pass |
| F04-03 | `run all` | pass |
| F04-20 | `run all` | pass |
| F04-06 | `run all` | pass |
| X-05 | `run all` | pass |
| F04-05 | `run all` | pass |
| X-06 | `run all` | pass |
| Build | `npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f04/purchase.test.ts > F04-03 evento draft responde 404, mesmo sem vaga, e não vende 7ms
 ✓ tests/f04/purchase.test.ts > F04-03 evento cancelled responde 404, mesmo sem vaga, e não vende 8ms
 ✓ tests/f04/purchase.test.ts > F04-03 evento inexistente ou com id mal formado responde 404 4ms
 ✓ tests/f04/purchase.test.ts > F04-03 evento sem vaga responde 409 e não cria ingresso 6ms
 ✓ tests/f04/purchase.test.ts > F04-03 falha inesperada responde 500 em JSON, sem detalhe, e desfaz a compra 6ms
 ✓ tests/f04/burst.test.ts > F04-06 30 compras simultâneas por HTTP em lotação 5 dão 5 vezes 202 e 25 vezes 409, evento 1 193ms
 ✓ tests/f04/burst.test.ts > F04-06 30 compras simultâneas por HTTP em lotação 5 dão 5 vezes 202 e 25 vezes 409, evento 2 52ms
 ✓ tests/f04/burst.test.ts > F04-06 30 compras simultâneas por HTTP em lotação 5 dão 5 vezes 202 e 25 vezes 409, evento 3 46ms
 ✓ tests/f04/burst.test.ts > F04-06 30 compras simultâneas por HTTP em lotação 5 dão 5 vezes 202 e 25 vezes 409, evento 4 41ms
 ✓ tests/f04/burst.test.ts > F04-06 30 compras simultâneas por HTTP em lotação 5 dão 5 vezes 202 e 25 vezes 409, evento 5 39ms

 Test Files  6 passed (6)
      Tests  83 passed (83)
   Start at  01:54:37
   Duration  1.08s (tests 68%, transform 16%, import 15%, worker 1%)
```
