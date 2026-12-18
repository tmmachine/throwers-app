# Design

## Context

Véase `proposal.md` para la motivación. Actualmente, el gate (`scripts/ci-spec-gate.mjs`) acepta menciones en el cuerpo de la PR o cambios en `archive/` como válidos para pasar el requisito de spec. Asimismo, el dispatch agéntico carece de comprobaciones estrictas para evitar que en fase `plan` se escriba código o `tasks.md`, y existen pequeñas discrepancias en la exigencia de formato `Spec: #N` entre `gitflow.yml` y la documentación. Además, el entorno local y de empaquetado carece de `.nvmrc` y `engines` para Node 24.

## Goals / Non-Goals

**Goals:**
- Reforzar `scripts/ci-spec-gate.mjs` para verificar la existencia real de un directorio activo bajo `openspec/changes/<change>/` que contenga `proposal.md` y no esté en `archive/`.
- Actualizar `.github/workflows/agent-issue-dispatch.yml` para auditar y bloquear cambios en ficheros de producción o `tasks.md` durante la fase `plan`.
- Alinear `gitflow.yml` para exigir estrictamente `Spec: #N`.
- Añadir `.nvmrc` con `24` y el bloque `engines` en `package.json`.

**Non-Goals:**
- Cambiar la lógica de negocio de la aplicación web o modificar las migraciones de base de datos.
- Reestructurar el funcionamiento general de OpenSpec fuera del gate y los workflows especificados.

## Decisions

- **Decisión 1**: Modificar `scripts/ci-spec-gate.mjs` para buscar activamente ficheros en `openspec/changes/*` excluyendo `archive/`, verificando que exista un `proposal.md` real.
- **Decisión 2**: Añadir un paso de validación en `agent-issue-dispatch.yml` que compruebe `git diff --name-only` contra `origin/develop` en fase `plan` y falle si detecta cambios prohibidos (`src/**`, `drizzle/**`, `package.json`, `tasks.md`, etc.).
- **Decisión 3**: Actualizar `gitflow.yml` para asegurar la validación exacta de `Spec: #N`.

## Risks / Trade-offs

- [Riesgo] Un falso positivo en el gate si la estructura de directorios cambia. → [Mitigación] Mantener la validación acoplada a la estructura estándar de OpenSpec (`openspec/changes/<change>/proposal.md`).
- [Riesgo] Bloqueo accidental en fase `plan` si el agente intenta guardar notas en archivos no permitidos. → [Mitigación] Definir claramente la lista de exclusión en el workflow de dispatch (`openspec/changes/**` y documentación permitida, prohibiendo `src/**`, `drizzle/**`, `package.json`, etc.).
