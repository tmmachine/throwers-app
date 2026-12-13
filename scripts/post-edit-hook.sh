#!/usr/bin/env bash
# Verificación rápida tras editar código. No ejecuta el build completo.
# Modos:
#   POST_EDIT_MODE=changed (por defecto) -> solo archivos cambiados/nuevos
#   POST_EDIT_MODE=ci                    -> todos los archivos versionados
#   POST_EDIT_SKIP_TYPECHECK=1           -> omite tsc
#   POST_EDIT_SKIP_LINT=1                -> omite ESLint
set -uo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT"

MODE="${POST_EDIT_MODE:-changed}"
FAIL=0

log() { printf '\n[post-edit-hook] %s\n' "$*"; }

collect_files() {
  if [ "$MODE" = "ci" ]; then
    git ls-files '*.ts' '*.tsx' '*.js' '*.jsx' '*.mjs' '*.cjs'
  else
    {
      git diff --name-only --diff-filter=ACMR
      git diff --cached --name-only --diff-filter=ACMR
      git ls-files --others --exclude-standard
    } | sort -u
  fi
}

FILES=()
while IFS= read -r file; do
  case "$file" in
    ""|node_modules/*|.next/*|dist/*|build/*|coverage/*|openspec/*|.agents/*) continue ;;
    *.d.ts) continue ;;
  esac
  [ -f "$file" ] && FILES+=("$file")
done < <(collect_files | grep -E '\.(ts|tsx|js|jsx|mjs|cjs)$' || true)

if [ "$MODE" != "ci" ] && [ "${#FILES[@]}" -eq 0 ]; then
  log "Sin archivos de código cambiados."
  exit 0
fi

if [ "${POST_EDIT_SKIP_LINT:-0}" != "1" ] && [ "${#FILES[@]}" -gt 0 ]; then
  log "ESLint (${#FILES[@]} archivo(s))"
  if [ -x "$ROOT/node_modules/.bin/eslint" ]; then
    "$ROOT/node_modules/.bin/eslint" "${FILES[@]}" || FAIL=1
  else
    npx eslint "${FILES[@]}" || FAIL=1
  fi
fi

if [ "${POST_EDIT_SKIP_TYPECHECK:-0}" != "1" ]; then
  log "TypeScript"
  npm run typecheck || FAIL=1
fi

if [ "$FAIL" -ne 0 ]; then
  log "FALLÓ. Corrige los errores antes de marcar la tarea como completada."
  exit 1
fi

log "OK"
exit 0
