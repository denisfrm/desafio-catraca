#!/usr/bin/env bash
# Sem argumento: checagem de tipos, lint e todos os testes.
# Com caminhos (ex.: tests/f01): só os testes desses caminhos.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$root"

project="catraca-gates-$(printf '%s' "$root" | cksum | cut -d ' ' -f 1)"

compose() {
  docker compose --progress quiet -p "$project" -f compose.gates.yml "$@"
}

cleanup() {
  compose down -v --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM

run() {
  compose run --rm -T gates "$@" </dev/null
}

compose build gates

if [ "$#" -eq 0 ]; then
  echo '== Checagem de tipos (tsc)'
  run npx tsc
  echo '== Lint (biome)'
  run npx biome ci .
fi

echo '== Testes (vitest)'
run npx vitest run --reporter=verbose "$@"
