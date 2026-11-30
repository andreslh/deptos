#!/usr/bin/env bash
# Publica la app en GitHub Pages (rama gh-pages).
# Uso: npm run deploy
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BASE_PATH=/deptos/ npm run build
npm run check:seed

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -R dist/. "$TMP/"

REMOTE="$(git remote get-url origin)"

cd "$TMP"
git init -q
git checkout -q -b gh-pages
git add -A
git -c user.name="deploy" -c user.email="deploy@local" \
  commit -q -m "Deploy $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push --force "$REMOTE" HEAD:gh-pages

echo "Listo: https://andreslh.github.io/deptos/"
