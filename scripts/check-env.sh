#!/usr/bin/env bash
# Prova o ambiente a partir de um clone limpo do commit atual: subir, gates com
# o produto no ar, derrubar e subir de novo. Usa projeto e porta próprios.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd -P)"
work="$(mktemp -d)"
work="$(cd "$work" && pwd -P)"
clone="$work/catraca"
unset COMPOSE_FILE COMPOSE_PROFILES
export COMPOSE_PROJECT_NAME="catraca-check-$$"
CATRACA_PORT="$(node -e 'const s = require("node:net").createServer(); s.listen(0, () => { console.log(s.address().port); s.close(); })')"
export CATRACA_PORT
web="http://localhost:$CATRACA_PORT"
gates_project="catraca-gates-$(printf '%s' "$clone" | cksum | cut -d ' ' -f 1)"

cleanup() {
  if [ -f "$clone/compose.yml" ]; then
    (cd "$clone" && docker compose down -v --remove-orphans --rmi local) >/dev/null 2>&1 || true
  fi
  docker image rm "$gates_project-gates" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

ok() { echo "ok     $*"; }
fail() {
  echo "FALHOU $*" >&2
  exit 1
}

quiet() {
  "$@" >"$work/log" 2>&1 || {
    cat "$work/log" >&2
    fail "$*"
  }
}

sql() { docker compose exec -T db psql -U catraca -d catraca -tAc "$1" </dev/null; }

status() { curl -s -o /dev/null -w '%{http_code}' "$@" || true; }

# Entrar responde 303 para a página inicial do papel.
can_login() {
  local destination
  destination="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$web/entrar" \
    --data-urlencode "email=$1" --data-urlencode "password=$2")"
  [ "$destination" = "303 $web$3" ] || fail "$4: $1 não entrou ($destination)"
}

seed_can_login() {
  can_login organizador.a@catraca.test organizador-a /organizador "$1"
  can_login organizador.b@catraca.test organizador-b /organizador "$1"
  can_login participante@catraca.test participante / "$1"
}

containers() { docker ps -aq --filter "label=com.docker.compose.project=$1"; }

if [ -n "$(git -C "$root" status --porcelain)" ]; then
  echo 'aviso  há mudanças sem commit; só o que está no commit atual é verificado'
fi
commit="$(git -C "$root" rev-parse HEAD)"
git clone -q "$root" "$clone"
git -C "$clone" checkout -q --detach "$commit"
cd "$clone"
echo "Clone limpo de ${commit:0:7} em $web"

[ ! -e .env ] || fail 'F01-01 o clone tem arquivo .env'
quiet npm run up
[ "$(status "$web/")" = 200 ] || fail 'F01-01 a vitrine não respondeu 200'
seed_can_login F01-01
ok 'F01-01 um comando sobe o clone limpo, com a seed carregada'

created="$(status "$web/cadastro" --data-urlencode 'name=Conta do check' \
  --data-urlencode 'email=check@example.com' --data-urlencode 'password=conta-do-check')"
[ "$created" = 303 ] || fail "F01-02 o cadastro respondeu $created"

snapshot='SELECT md5(string_agg(u::text, chr(10) ORDER BY id)) FROM users u'
before="$(sql "$snapshot")"
quiet npm run gates
for step in 'tsc' 'biome' 'vitest'; do
  grep -q "$step" "$work/log" || fail "F01-03 os gates não rodaram $step"
done
grep -qE 'Tests +[0-9]+ passed' "$work/log" || fail 'F01-03 nenhum teste passou nos gates'
[ "$(sql "$snapshot")" = "$before" ] || fail 'F01-03 os gates mudaram os dados do produto'
[ -z "$(containers "$gates_project")" ] || fail 'F01-03 sobrou container dos gates'
ok 'F01-03 os gates passam sem tocar nos dados nem deixar container'

quiet npm run down
[ -z "$(containers "$COMPOSE_PROJECT_NAME")" ] || fail 'F01-02 sobrou container do produto'
if curl -s -o /dev/null "$web/"; then fail 'F01-02 a porta ainda responde'; fi
ok 'F01-02 derrubar encerra containers e porta'

quiet npm run up
[ "$(sql "$snapshot")" = "$before" ] || fail 'F01-02 as contas mudaram depois de subir de novo'
[ "$(sql 'SELECT count(*) FROM partners')" = 1 ] || fail 'F01-04 a seed duplicou o parceiro'
seed_can_login F01-02
can_login check@example.com conta-do-check / F01-02
ok 'F01-02 subir de novo preserva os dados e as credenciais'

for doc in README.md AGENTS.md; do
  paths="$(
    {
      grep -oE '\]\([^)#]+' "$doc" | cut -c 3- | grep -v '^http' || true
      grep -oE '`(src|tests|scripts|docs|migrations|\.specs)/[^` ]*`' "$doc" | tr -d '`' | grep -vE '[<*]|NN' || true
    } | sort -u
  )"
  [ -n "$paths" ] || fail "F01-24 $doc não aponta para nenhum artefato"
  while IFS= read -r path; do
    [ -e "$path" ] || fail "F01-24 $doc cita $path, que não existe"
  done <<<"$paths"
done
ok 'F01-24 todo caminho citado no README.md e no AGENTS.md existe'

echo 'Ambiente aprovado'
