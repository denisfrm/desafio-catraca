#!/usr/bin/env bash
# Passos 1 a 17 do "Fluxo do avaliador" (docs/BRIEF.md) em um clone limpo do
# commit atual, com projeto e porta próprios. Os passos 2 a 16 estão em flow.mjs.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd -P)"
work="$(mktemp -d)"
work="$(cd "$work" && pwd -P)"
clone="$work/catraca"
unset COMPOSE_FILE COMPOSE_PROFILES COMPOSE_ENV_FILES
export COMPOSE_PROJECT_NAME="catraca-flow-$$"
gates_project="catraca-gates-$(printf '%s' "$clone" | cksum | cut -d ' ' -f 1)"
child=''
# A limpeza pode começar dentro de um comando com a saída desviada para o log.
exec 3>&2

of_projects() {
  local project
  for project in "$COMPOSE_PROJECT_NAME" "$gates_project"; do
    "$@" --filter "label=com.docker.compose.project=$project"
  done
}

remove_projects() {
  [ -f "$clone/compose.yml" ] || return 0
  (
    cd "$clone"
    docker compose down -v --remove-orphans --rmi local
    docker compose -p "$gates_project" -f compose.gates.yml down -v --remove-orphans --rmi local
  ) >/dev/null 2>&1 || true
}

cleanup() {
  trap '' INT TERM HUP
  if [ -n "$child" ]; then
    echo 'Interrompido: limpando' >&3
    kill -TERM -- "-$child" 2>/dev/null || true
    remove_projects
    wait "$child" 2>/dev/null || true
  fi
  remove_projects
  if [ -n "$(of_projects docker ps -aq)$(of_projects docker volume ls -q)" ]; then
    echo "aviso  sobrou container ou volume de $COMPOSE_PROJECT_NAME ou $gates_project" >&3
  fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

ok() { echo "ok     passo $*"; }
fail() {
  echo "FALHOU passo $*" >&2
  exit 1
}

# Em segundo plano e em um grupo próprio: o bash só atende um sinal na hora
# durante um `wait`, e a limpeza precisa encerrar o comando com os filhos dele.
run() {
  local code=0
  set -m
  "$@" </dev/null &
  child=$!
  set +m
  wait "$child" || code=$?
  child=''
  return "$code"
}

# Roda um comando documentado. A saída só aparece se ele falhar.
quiet() {
  local step="$1"
  shift
  run "$@" >"$work/log" 2>&1 || {
    cat "$work/log" >&2
    fail "$step: \`$*\` falhou"
  }
}

responds() {
  node -e '
    const socket = require("node:net").connect(Number(process.argv[1]), "localhost");
    socket.setTimeout(2000, () => process.exit(1));
    socket.on("connect", () => process.exit(0)).on("error", () => process.exit(1));
  ' "$1"
}

# As credenciais que estão no README.
seed_can_login() {
  local accounts email password destination count=0
  accounts="$(sed -nE 's/^\|[^|]+\| `([^` ]+@[^` ]+)` \| `([^` ]+)` \|$/\1 \2/p' README.md)"
  while read -r email password; do
    destination="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$WEB/entrar" \
      --data-urlencode "email=$email" --data-urlencode "password=$password" || true)"
    case "$email $destination" in
      organizador*" 303 $WEB/organizador" | participante*" 303 $WEB/") ;;
      *) fail "$1: $email não entrou ($destination)" ;;
    esac
    count=$((count + 1))
  done <<<"$accounts"
  [ "$count" = 3 ] || fail "$1: o README.md tem $count contas da seed, e não 3"
}

if [ -n "$(git -C "$root" status --porcelain)" ]; then
  echo 'aviso  há mudanças sem commit; só o que está no commit atual é verificado'
fi
commit="$(git -C "$root" rev-parse HEAD)"
git clone -q "$root" "$clone"
git -C "$clone" checkout -q --detach "$commit"
cd "$clone"

CATRACA_PORT="$(node -e 'const s = require("node:net").createServer(); s.listen(0, () => { console.log(s.address().port); s.close(); })')"
export CATRACA_PORT
export WEB="http://localhost:$CATRACA_PORT"
echo "Fluxo do avaliador em um clone limpo de ${commit:0:7}, em $WEB"

quiet 1 npm run up
showcase="$(curl -s -o /dev/null -w '%{http_code}' "$WEB/" || true)"
[ "$showcase" = 200 ] || fail "1: a vitrine respondeu $showcase"
ok "1: um comando sobe o clone limpo e o produto fica acessível [$showcase]"
seed_can_login 1
ok '1: a seed está carregada, e as três contas do README entram'

run node scripts/flow.mjs || exit 1

quiet 17 npm run gates
tests="$(grep -oE 'Tests +[0-9]+ passed' "$work/log" || true)"
[ -n "$tests" ] || fail '17: os gates não rodaram nenhum teste'
ok "17: o comando de gates passa, com testes automatizados [$tests]"

ports="$(of_projects docker ps --format '{{.Ports}}' | grep -oE ':[0-9]+->' | tr -cd '0-9\n' | sort -u)"
grep -qx "$CATRACA_PORT" <<<"$ports" || fail "17: a subida não abriu a porta $CATRACA_PORT"
quiet 17 npm run down
for port in $ports; do
  if responds "$port"; then fail "17: a porta $port ainda responde depois de derrubar"; fi
done
ok "17: nenhuma porta que a subida abriu responde [$(echo $ports)]"
left="$(of_projects docker ps -a --format '{{.Names}}')"
[ -z "$left" ] || fail "17: sobrou container do projeto: $left"
ok '17: nenhum container do projeto continua rodando [nenhum]'

quiet 17 npm run up
seed_can_login 17
ok '17: subir de novo funciona, e as credenciais da seed continuam entrando'

echo 'Fluxo aprovado'
