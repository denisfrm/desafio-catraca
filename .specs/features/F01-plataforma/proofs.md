# F01-plataforma proofs

**HEAD**: 8c9157c
**Tree**: clean
**Shell**: /usr/bin/bash -o pipefail
**Result**: 15 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `bash scripts/check-env.sh` | pass |
| F01-01 | `check C1` | pass |
| F01-02 | `check C1` | pass |
| F01-03 | `check C1` | pass |
| F01-04 | `run all` | pass |
| F01-24 | `run all` | pass |
| F01-05 | `run all` | pass |
| F01-06 | `run all` | pass |
| F01-07 | `run all` | pass |
| F01-20 | `run all` | pass |
| F01-21 | `run all` | pass |
| F01-22 | `run all` | pass |
| F01-23 | `run all` | pass |
| F01-08 | `run all` | pass |
| Build | `test ! -f package.json // npm run gates` | pass |

## Output

`Run all` - exit 0

```
 ✓ tests/f01/login.test.ts > F01-04 a conta organizador.b@catraca.test da seed entra com a senha documentada 28ms
 ✓ tests/f01/login.test.ts > F01-04 a conta participante@catraca.test da seed entra com a senha documentada 29ms
 ✓ tests/f01/signup.test.ts > F01-06 cadastro com e-mail já usado em maiúsculas é rejeitado sem criar conta 30ms
 ✓ tests/f01/signup.test.ts > F01-06 cadastro com senha de 7 caracteres é rejeitado sem criar conta 1ms
 ✓ tests/f01/signup.test.ts > F01-06 cadastro com senha com caractere nulo é rejeitado sem criar conta 1ms
 ✓ tests/f01/signup.test.ts > F01-06 cadastro sem corpo é rejeitado com a mensagem de cada campo 1ms
 ✓ tests/f01/signup.test.ts > F01-06 o formulário rejeitado volta com nome escapado e sem a senha 1ms
 ✓ tests/f01/signup.test.ts > F01-06 dois cadastros simultâneos com o mesmo e-mail criam uma única conta 37ms
 ✓ tests/f01/signup.test.ts > F01-07 campo de papel no cadastro é ignorado 32ms
 ✓ tests/f01/logs.test.ts > F01-05 a senha não aparece nos logs do servidor, nem quando o pedido falha 131ms

 Test Files  8 passed (8)
      Tests  65 passed (65)
   Start at  00:50:24
   Duration  947ms (tests 73%, import 15%, transform 12%, worker 1%)
```

`bash scripts/check-env.sh` - exit 0

```
Clone limpo de 8c9157c em http://localhost:35807
ok     F01-01 um comando sobe o clone limpo, com a seed carregada
ok     F01-03 os gates passam sem tocar nos dados nem deixar container
ok     F01-02 derrubar encerra containers e porta
ok     F01-02 subir de novo preserva os dados e as credenciais
ok     F01-24 todo caminho citado no README.md e no AGENTS.md existe
Ambiente aprovado
```
