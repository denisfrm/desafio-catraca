# F02-eventos proofs

**HEAD**: 1c359d8
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 18 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| F02-01 | `run all` | pass |
| F02-02 | `run all` | pass |
| F02-20 | `run all` | pass |
| F02-21 | `run all` | pass |
| F02-23 | `run all` | pass |
| F02-24 | `run all` | pass |
| F02-07 | `run all` | pass |
| F02-22 | `run all` | pass |
| F02-03 | `run all` | pass |
| F02-04 | `run all` | pass |
| F02-25 | `run all` | pass |
| F02-26 | `run all` | pass |
| F02-05 | `run all` | pass |
| F02-06 | `run all` | pass |
| F02-08 | `run all` | pass |
| F02-09 | `run all` | pass |
| X-01 | `run all` | pass |
| Build | `npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f02/form.test.ts > F02-24 preço 100 vale 10000 centavos 2ms
 ✓ tests/f02/form.test.ts > F02-24 preço 100,00 vale 10000 centavos 2ms
 ✓ tests/f02/form.test.ts > F02-24 preço 100.00 vale 10000 centavos 2ms
 ✓ tests/f02/form.test.ts > F02-24 preço com separador de milhar é rejeitado 3ms
 ✓ tests/f02/showcase.test.ts > F02-22 duas publicações simultâneas: uma publica e a outra recebe 409 18ms
 ✓ tests/f02/showcase.test.ts > F02-22 edição válida de evento cancelado responde 409, sem formulário 9ms
 ✓ tests/f02/showcase.test.ts > F02-22 edição inválida de evento cancelado responde 409, sem formulário 7ms
 ✓ tests/f02/showcase.test.ts > F02-22 edição que espera um cancelamento em andamento responde 409 65ms
 ✓ tests/f02/showcase.test.ts > F02-25 vitrine sem evento à venda diz isso 12ms
 ✓ tests/f02/showcase.test.ts > F02-26 nome e local com HTML aparecem como texto em todas as páginas 9ms

 Test Files  5 passed (5)
      Tests  70 passed (70)
   Start at  01:03:02
   Duration  779ms (tests 71%, import 16%, transform 12%, worker 1%)
```
