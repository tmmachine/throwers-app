#!/usr/bin/env bash
# Backup online y consistente de SQLite con retención local/remota y copia
# externa a Oracle Cloud Object Storage (API S3 compatible).
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

# Carga KEY=VALUE de .env sin sobreescribir variables ya definidas en el entorno.
load_env_file() {
  local file="${ENV_FILE:-/srv/throwers/.env}"
  [[ -f "$file" ]] || return 0

  local line key value
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" =~ ^[[:space:]]*$ ]] && continue
    line="${line#export }"
    key="${line%%=*}"
    [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    value="${line#*=}"
    if [[ "$value" == \'*\' && ${#value} -ge 2 ]]; then
      value="${value:1:${#value}-2}"
    elif [[ "$value" == \"*\" && ${#value} -ge 2 ]]; then
      value="${value:1:${#value}-2}"
    fi
    if [[ -z "${!key+x}" ]]; then
      export "$key=$value"
    fi
  done < "$file"
}

notify_failure() {
  local message="$1"
  [[ -n "${BACKUP_ALERT_WEBHOOK_URL:-}" ]] || return 0

  local escaped="${message//\\/\\\\}"
  escaped="${escaped//\"/\\\"}"
  escaped="${escaped//$'\n'/\\n}"

  if command -v curl >/dev/null 2>&1; then
    if ! curl -fsS --max-time 10 -X POST \
      -H 'Content-Type: application/json' \
      -d "{\"text\":\"${escaped}\"}" \
      "$BACKUP_ALERT_WEBHOOK_URL" >/dev/null 2>&1; then
      echo "WARN: no se pudo enviar el aviso a BACKUP_ALERT_WEBHOOK_URL" >&2
    fi
  else
    echo "WARN: curl no está disponible; no se pudo enviar el aviso del backup" >&2
  fi
}

fail() {
  local message="$1"
  echo "ERROR: $message" >&2
  notify_failure "Backup SQLite fallido: $message"
  exit 1
}

load_env_file

DATABASE_PATH="${DATABASE_PATH:-/srv/throwers/data/throwers.db}"
BACKUP_DIR="${BACKUP_DIR:-/srv/throwers/backups}"
BACKUP_S3_ENDPOINT="${BACKUP_S3_ENDPOINT:-}"
BACKUP_S3_BUCKET="${BACKUP_S3_BUCKET:-}"
BACKUP_S3_REGION="${BACKUP_S3_REGION:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
BACKUP_ALERT_WEBHOOK_URL="${BACKUP_ALERT_WEBHOOK_URL:-}"
AWS_CLI_BIN="${AWS_CLI_BIN:-aws}"

export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
if [[ -n "$BACKUP_S3_REGION" ]]; then
  export AWS_DEFAULT_REGION="$BACKUP_S3_REGION"
fi

umask 077

command -v sqlite3 >/dev/null 2>&1 || fail "sqlite3 no está instalado"
command -v gzip >/dev/null 2>&1 || fail "gzip no está instalado"
[[ -f "$DATABASE_PATH" ]] || fail "No existe la base de datos $DATABASE_PATH"

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/throwers-backup.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT

TMP_DB="$TMP_DIR/throwers.db"
if ! sqlite3 "$DATABASE_PATH" ".timeout 5000" ".backup '$TMP_DB'"; then
  fail "No se pudo crear el snapshot online de $DATABASE_PATH"
fi

integrity="$(sqlite3 "$TMP_DB" 'PRAGMA integrity_check;' 2>&1 || true)"
if [[ "$integrity" != "ok" ]]; then
  fail "PRAGMA integrity_check falló sobre el snapshot: $integrity"
fi

timestamp_utc="$(date -u +%Y%m%d-%H%M%S)"
iso_week="$(date -u +%G-W%V)"
DAILY_FILE="$BACKUP_DIR/daily/throwers-${timestamp_utc}.db.gz"
WEEKLY_FILE="$BACKUP_DIR/weekly/throwers-${iso_week}.db.gz"

# Copia diaria: compresión, publicación atómica y verificación antes de subirla.
gzip -9 -n -c "$TMP_DB" > "${DAILY_FILE}.tmp"
mv -f -- "${DAILY_FILE}.tmp" "$DAILY_FILE"
if ! bash "$SCRIPT_DIR/verify-sqlite-backup.sh" "$DAILY_FILE" >/dev/null; then
  rm -f -- "$DAILY_FILE"
  fail "La copia diaria no pasó la verificación"
fi

# Copia semanal: se crea una vez por semana ISO a partir del mismo snapshot.
if [[ ! -f "$WEEKLY_FILE" ]]; then
  gzip -9 -n -c "$TMP_DB" > "${WEEKLY_FILE}.tmp"
  mv -f -- "${WEEKLY_FILE}.tmp" "$WEEKLY_FILE"
  if ! bash "$SCRIPT_DIR/verify-sqlite-backup.sh" "$WEEKLY_FILE" >/dev/null; then
    rm -f -- "$WEEKLY_FILE"
    fail "La copia semanal no pasó la verificación"
  fi
fi

upload_to_s3() {
  local file="$1" key="$2"
  if [[ -z "$BACKUP_S3_BUCKET" || -z "$BACKUP_S3_ENDPOINT" || -z "$BACKUP_S3_REGION" || -z "$AWS_ACCESS_KEY_ID" || -z "$AWS_SECRET_ACCESS_KEY" ]]; then
    fail "Configuración de Object Storage incompleta (BACKUP_S3_BUCKET, BACKUP_S3_ENDPOINT, BACKUP_S3_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)"
  fi
  if ! command -v "$AWS_CLI_BIN" >/dev/null 2>&1; then
    fail "AWS CLI no está instalado ($AWS_CLI_BIN)"
  fi

  if ! "$AWS_CLI_BIN" s3 cp "$file" "s3://${BACKUP_S3_BUCKET}/${key}" \
    --endpoint-url "$BACKUP_S3_ENDPOINT" \
    --region "$BACKUP_S3_REGION" \
    --only-show-errors; then
    fail "No se pudo subir $key a Object Storage; se conserva la copia local $file"
  fi
}

upload_to_s3 "$DAILY_FILE" "daily/$(basename "$DAILY_FILE")"
upload_to_s3 "$WEEKLY_FILE" "weekly/$(basename "$WEEKLY_FILE")"

prune_local() {
  local dir="$1" keep="$2"
  local files=() i
  mapfile -t files < <(
    find "$dir" -maxdepth 1 -type f -name '*.db.gz' -printf '%T@ %p\n' \
      | sort -nr \
      | cut -d' ' -f2-
  )
  for ((i = keep; i < ${#files[@]}; i++)); do
    rm -f -- "${files[$i]}"
  done
}

prune_remote() {
  local prefix="$1" keep="$2"
  local listing keys=() i

  if ! command -v "$AWS_CLI_BIN" >/dev/null 2>&1; then
    return 0
  fi
  if ! listing="$("$AWS_CLI_BIN" s3 ls "s3://${BACKUP_S3_BUCKET}/${prefix}/" \
    --endpoint-url "$BACKUP_S3_ENDPOINT" \
    --region "$BACKUP_S3_REGION" 2>/dev/null)"; then
    echo "WARN: no se pudo listar s3://${BACKUP_S3_BUCKET}/${prefix}/ para la retención remota" >&2
    return 0
  fi

  mapfile -t keys < <(
    printf '%s\n' "$listing" \
      | awk '{print $4}' \
      | grep -E '\.db\.gz$' \
      | sort
  )
  for ((i = 0; i < ${#keys[@]} - keep; i++)); do
    if ! "$AWS_CLI_BIN" s3 rm "s3://${BACKUP_S3_BUCKET}/${prefix}/${keys[$i]}" \
      --endpoint-url "$BACKUP_S3_ENDPOINT" \
      --region "$BACKUP_S3_REGION" \
      --only-show-errors; then
      echo "WARN: no se pudo eliminar la copia remota antigua ${keys[$i]}" >&2
    fi
  done
}

# La retención se aplica solo después de verificar y subir las copias nuevas.
prune_local "$BACKUP_DIR/daily" 7
prune_local "$BACKUP_DIR/weekly" 4
prune_remote "daily" 7
prune_remote "weekly" 4

echo "OK: backup diario  $DAILY_FILE"
echo "OK: backup semanal $WEEKLY_FILE"
