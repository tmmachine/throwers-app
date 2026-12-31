#!/usr/bin/env bash
# Restaura una copia local o de Object Storage tras verificarla, con parada
# de servicios, copia previa de la base actual y confirmación explícita.
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat >&2 <<'EOF'
Uso: restore-sqlite-backup.sh [--yes] <copia>
  copia: ruta local a un .db.gz/.db, clave daily/... o weekly/... del bucket,
         o URI s3://bucket/clave
  --yes: omite la confirmación interactiva (para automatización controlada)
EOF
}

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

load_env_file

DATABASE_PATH="${DATABASE_PATH:-/srv/throwers/data/throwers.db}"
BACKUP_S3_ENDPOINT="${BACKUP_S3_ENDPOINT:-}"
BACKUP_S3_BUCKET="${BACKUP_S3_BUCKET:-}"
BACKUP_S3_REGION="${BACKUP_S3_REGION:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
COMPOSE_DIR="${COMPOSE_DIR:-/srv/throwers}"
DATA_UID="${DATA_UID:-1001}"
DATA_GID="${DATA_GID:-1001}"

export AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
if [[ -n "$BACKUP_S3_REGION" ]]; then
  export AWS_DEFAULT_REGION="$BACKUP_S3_REGION"
fi

ASSUME_YES=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --yes|-y)
      ASSUME_YES=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    --)
      shift
      break
      ;;
    -*)
      echo "ERROR: opción desconocida: $1" >&2
      usage
      exit 2
      ;;
    *)
      break
      ;;
  esac
done

if [[ $# -ne 1 ]]; then
  usage
  exit 2
fi

SOURCE_REF="$1"

command -v sqlite3 >/dev/null 2>&1 || { echo "ERROR: sqlite3 no está instalado" >&2; exit 1; }
command -v gzip >/dev/null 2>&1 || { echo "ERROR: gzip no está instalado" >&2; exit 1; }

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/throwers-restore.XXXXXX")"
trap 'rm -rf "$TMP_DIR"' EXIT

compose() {
  (cd "$COMPOSE_DIR" && docker compose "$@")
}

download_from_s3() {
  local uri="$1" destination="$2"
  command -v aws >/dev/null 2>&1 || { echo "ERROR: AWS CLI (aws) no está instalado" >&2; exit 1; }
  if [[ -z "$BACKUP_S3_ENDPOINT" || -z "$AWS_ACCESS_KEY_ID" || -z "$AWS_SECRET_ACCESS_KEY" ]]; then
    echo "ERROR: faltan BACKUP_S3_ENDPOINT, AWS_ACCESS_KEY_ID o AWS_SECRET_ACCESS_KEY para descargar de Object Storage" >&2
    exit 1
  fi
  if ! aws s3 cp "$uri" "$destination" \
    --endpoint-url "$BACKUP_S3_ENDPOINT" \
    --region "${BACKUP_S3_REGION:-}" \
    --only-show-errors; then
    echo "ERROR: no se pudo descargar $uri" >&2
    exit 1
  fi
}

if [[ -f "$SOURCE_REF" ]]; then
  SOURCE_FILE="$SOURCE_REF"
elif [[ "$SOURCE_REF" == s3://* ]]; then
  SOURCE_FILE="$TMP_DIR/$(basename "$SOURCE_REF")"
  download_from_s3 "$SOURCE_REF" "$SOURCE_FILE"
else
  if [[ -z "$BACKUP_S3_BUCKET" ]]; then
    echo "ERROR: '$SOURCE_REF' no es un fichero local y BACKUP_S3_BUCKET no está definido" >&2
    exit 1
  fi
  S3_URI="s3://${BACKUP_S3_BUCKET}/${SOURCE_REF#/}"
  SOURCE_FILE="$TMP_DIR/$(basename "$SOURCE_REF")"
  download_from_s3 "$S3_URI" "$SOURCE_FILE"
fi

# Verificación previa obligatoria antes de tocar la base de producción.
if ! bash "$SCRIPT_DIR/verify-sqlite-backup.sh" "$SOURCE_FILE"; then
  echo "ERROR: la copia no pasó la verificación; no se restaura nada" >&2
  exit 1
fi

RESTORE_DB="$TMP_DIR/restore.db"
if [[ "$SOURCE_FILE" == *.gz ]]; then
  gzip -dc -- "$SOURCE_FILE" > "$RESTORE_DB"
else
  cp -- "$SOURCE_FILE" "$RESTORE_DB"
fi

echo "Origen:  $SOURCE_REF"
echo "Destino: $DATABASE_PATH"
echo "Se detendrán app y caddy, se guardará una copia previa de la base actual y se restaurará la copia verificada."

if [[ "$ASSUME_YES" -ne 1 ]]; then
  if [[ ! -t 0 ]]; then
    echo "ERROR: entrada no interactiva; usa --yes solo si estás seguro" >&2
    exit 1
  fi
  read -r -p "Escribe RESTAURAR para confirmar: " answer
  if [[ "$answer" != "RESTAURAR" ]]; then
    echo "Restauración cancelada." >&2
    exit 1
  fi
fi

echo "→ Deteniendo app y caddy…"
compose stop app caddy

mkdir -p "$(dirname "$DATABASE_PATH")"

if [[ -f "$DATABASE_PATH" ]]; then
  PRE_RESTORE="${DATABASE_PATH}.pre-restore-$(date -u +%Y%m%d-%H%M%S)"
  for suffix in "" "-wal" "-shm"; do
    if [[ -f "${DATABASE_PATH}${suffix}" ]]; then
      cp -p -- "${DATABASE_PATH}${suffix}" "${PRE_RESTORE}${suffix}"
    fi
  done
  echo "Copia previa conservada en: $PRE_RESTORE"
fi

rm -f -- "${DATABASE_PATH}-wal" "${DATABASE_PATH}-shm" "${DATABASE_PATH}-journal"

TMP_DEST="${DATABASE_PATH}.restore.tmp"
cp -- "$RESTORE_DB" "$TMP_DEST"
if [[ "${EUID}" -eq 0 ]]; then
  chown "${DATA_UID}:${DATA_GID}" "$TMP_DEST"
fi
chmod 0660 "$TMP_DEST"
mv -f -- "$TMP_DEST" "$DATABASE_PATH"

integrity="$(sqlite3 "$DATABASE_PATH" 'PRAGMA integrity_check;' 2>&1 || true)"
if [[ "$integrity" != "ok" ]]; then
  echo "ERROR: la base restaurada no pasó PRAGMA integrity_check: $integrity" >&2
  exit 1
fi

echo "→ Arrancando app y caddy…"
compose up -d --no-deps app caddy

echo "OK: base restaurada desde $SOURCE_REF"
