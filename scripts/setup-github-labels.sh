#!/usr/bin/env bash
# Crea o actualiza las etiquetas del flujo SDD/gitflow. Idempotente.
set -euo pipefail

REPO="${1:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"

create() {
  gh label create "$1" --color "$2" --description "$3" --repo "$REPO" --force >/dev/null
  printf '  ✓ %s\n' "$1"
}

echo "Configurando etiquetas en $REPO…"

create "agent:plan" "0e8a16" "Planificación agéntica desde una issue"
create "agent:implement" "1d76db" "Implementación agéntica aprobada"
create "status:awaiting-approval" "fbca04" "Esperando /approve de un maintainer"
create "status:approved" "0e8a16" "Change aprobado para implementar"
create "status:in-progress" "1d76db" "Implementación en curso"
create "status:blocked" "b60205" "Bloqueado por información o dependencia"
create "status:done" "6f42c1" "Cambio completado y archivado"
create "spec:skip" "d4c5f9" "Excepción justificada al gate de OpenSpec"
create "spec" "6f42c1" "Especificación SDD"
create "sdd" "1d76db" "Spec-Driven Development"
create "gitflow" "fbca04" "Ramas, releases y merges"
create "ci" "c5def5" "Integración continua"
create "release" "0052cc" "Publicación de versiones"
create "automation" "bfd4f2" "Automatización de entorno y GitHub"
create "dependencies" "0366d6" "Actualizaciones de dependencias"
create "infrastructure" "d4c5f9" "Infraestructura y DevOps"

echo "Etiquetas listas."
