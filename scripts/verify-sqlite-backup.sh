#!/usr/bin/env bash
# Verifica una copia comprimida de SQLite: descompresión en temporal,
# PRAGMA integrity_check, tablas principales y recuentos.
set -Eeuo pipefail

usage() {
  echo "Uso: $0 <backup.db.gz | backup.db>" >&2
}

if [[ $# -ne 1 ]]; then
  usage
  exit 2
fi

BACKUP_FILE="$1"
[[ -f "$BACKUP_FILE" ]] || { echo "ERROR: no existe el fichero $BACKUP_FILE" >&2; exit 1; }
command -v sqlite3 >/dev/null 2>&1 || { echo "ERROR: sqlite3 no está instalado" >&2; exit 1; }
command -v gzip >/dev/null 2>&1 || { echo "ERROR: gzip no está instalado" >&2; exit 1; }

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/throwers-verify.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT
TMP_DB="$TMP_DIR/backup.db"

if [[ "$BACKUP_FILE" == *.gz ]]; then
  if ! gzip -dc -- "$BACKUP_FILE" > "$TMP_DB"; then
    echo "ERROR: no se pudo descomprimir $BACKUP_FILE" >&2
    exit 1
  fi
else
  cp -- "$BACKUP_FILE" "$TMP_DB"
fi

if [[ ! -s "$TMP_DB" ]]; then
  echo "ERROR: la copia está vacía" >&2
  exit 1
fi

integrity="$(sqlite3 "$TMP_DB" 'PRAGMA integrity_check;' 2>&1 || true)"
if [[ "$integrity" != "ok" ]]; then
  echo "ERROR: PRAGMA integrity_check falló: $integrity" >&2
  exit 1
fi

REQUIRED_TABLES=(
  athletes
  sessions
  implements
  exercises
  throw_blocks
  strength_blocks
  athlete_maxes
  readiness_logs
  niggle_reports
)

tables="$(sqlite3 "$TMP_DB" "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;")"
for table in "${REQUIRED_TABLES[@]}"; do
  if ! grep -qx -- "$table" <<< "$tables"; then
    echo "ERROR: falta la tabla principal '$table' en la copia" >&2
    exit 1
  fi
done

echo "OK: backup verificado ($BACKUP_FILE)"
echo "Integridad: ok"
for table in "${REQUIRED_TABLES[@]}"; do
  count="$(sqlite3 "$TMP_DB" "SELECT COUNT(*) FROM \"${table}\";")"
  printf '  %-16s %s\n' "$table" "$count"
done
