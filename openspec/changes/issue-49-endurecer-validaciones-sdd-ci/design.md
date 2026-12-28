# Design

## Context

Véase `proposal.md` para la motivación (issue #49: https://github.com/tmmachine/throwers-app/issues/49). Actualmente, el gate (`scripts/ci-spec-gate.mjs`) acepta cualquier `.md` bajo `openspec/changes/` (incluidos `archive/`, `design.md` y `tasks.md`) o una mención en el cuerpo de la PR, sin comprobar que exista un change completo. Además, el flujo documentado en `AGENTS.md` archiva el change antes de abrir la PR de implementación (por ejemplo, la PR #76 contiene el change archivado y la spec principal actualizada), por lo que el gate debe aceptar ese flujo y no romperlo. El dispatch agéntico ya tiene el paso `Verify phase plan boundary`, pero solo valida etiquetas de estado y la presencia de `tasks.md`/`archive/`, sin auditar los patrones de producción. Existen discrepancias en la exigencia de formato `Spec: #N` entre `gitflow.yml` y la documentación. Además, el entorno local y de empaquetado carece de `.nvmrc` y `engines` para Node 24.

## Goals / Non-Goals

**Goals:**
- Reforzar `scripts/ci-spec-gate.mjs` para verificar la existencia real de un change: activo en `openspec/changes/<change>/` con `proposal.md` y `specs/**/spec.md`, o archivado en la misma PR en `openspec/changes/archive/<fecha>-issue-<num>-*/` con `proposal.md`, `design.md`, `specs/**/spec.md` y `tasks.md` junto con cambios en `openspec/specs/`.
- Extender el paso `Verify phase plan boundary` de `.github/workflows/agent-issue-dispatch.yml` para auditar y bloquear cambios en ficheros de producción o `tasks.md` durante la fase `plan`.
- Alinear `gitflow.yml` para exigir estrictamente `Spec: #<num>` y actualizar `AGENTS.md` y la plantilla de PR para que documenten ese mismo formato.
- Añadir `.nvmrc` con `24` y el bloque `engines` en `package.json`.

**Non-Goals:**
- Cambiar la lógica de negocio de la aplicación web, el modelo de datos o las migraciones.
- Añadir tests E2E o unitarios completos.
- Reestructurar el funcionamiento general de OpenSpec fuera del gate y los workflows especificados.

## Decisions

- **Decisión 1**: Modificar `scripts/ci-spec-gate.mjs` para aceptar un change real de una de estas dos formas: (a) change activo en `openspec/changes/<change>/` con `proposal.md` y al menos un `specs/**/spec.md`; o (b) change archivado en la misma PR en `openspec/changes/archive/<fecha>-issue-<num>-*/` con `proposal.md`, `design.md`, `specs/**/spec.md` y `tasks.md`, acompañado de cambios en `openspec/specs/`. Se excluyen del recuento los `.md` sueltos como `design.md` o `tasks.md` sin `proposal.md`/specs, y se elimina la aceptación de menciones en el cuerpo de la PR. La opción (b) mantiene compatible el flujo actual de `AGENTS.md`, que archiva el change antes de abrir la PR de implementación; la alternativa de archivar después del merge queda descartada porque cambiaría el flujo SDD y la trazabilidad de las PR ya documentado. La etiqueta `spec:skip` se mantiene como excepción para PR sin cambios de comportamiento.
- **Decisión 2**: Extender el paso existente `Verify phase plan boundary` de `agent-issue-dispatch.yml` que compare `git diff --name-only origin/develop...HEAD` en fase `plan` y falle si detecta cambios prohibidos. La lista de patrones de producción es explícita y coincide con `AGENTS.md` y `CODE_PATTERNS` de `ci-spec-gate.mjs`: `src/**`, `drizzle/**`, `public/**`, `package.json`, `package-lock.json`, `next.config.*`, `tsconfig.json`, `drizzle.config.*`, `eslint.config.*`. También se prohíbe crear `tasks.md` o archivar en `openspec/changes/archive/`. Solo se permiten artefactos de planificación bajo `openspec/changes/<change>/` sin `tasks.md` y cambios de documentación justificados por el flujo de plan.
- **Decisión 3**: Actualizar `gitflow.yml` para validar en PRs de `feature/*` la línea `Spec: #<num>` mediante una expresión estricta (equivalente a `/(^|\n)\s*Spec:\s*#\d+\b/m`), rechazando `Refs: #N`, `Closes: #N` y `Fixes: #N` como única referencia. En el mismo change se alinea `AGENTS.md` (sustituyendo la referencia ambigua `Spec: openspec/changes/...` por `Spec: #<num>` y la ruta del change en texto aparte) y `.github/pull_request_template.md`.
- **Decisión 4**: Añadir `.nvmrc` con `24` y `engines.node` en `package.json` con el rango `>=24 <25`, de modo que se acepten parches de Node 24 y se rechacen Node 18/22 y versiones superiores. Se actualiza `README.md` para indicar Node 24 y el uso de `.nvmrc`.

## Risks / Trade-offs

- [Riesgo] Un falso positivo en el gate si la estructura de directorios cambia. → [Mitigación] Mantener la validación acoplada a la estructura estándar de OpenSpec (`openspec/changes/<change>/proposal.md` y `specs/**/spec.md`).
- [Riesgo] Bloqueo accidental en fase `plan` si el agente intenta guardar notas en archivos no permitidos. → [Mitigación] Definir explícitamente la lista de exclusión en el workflow de dispatch (`openspec/changes/**` sin `tasks.md` y documentación permitida, prohibiendo los patrones de producción listados).
- [Riesgo] PRs de `feature/*` existentes que usen `Refs: #N` o `Closes: #N` dejen de pasar el check de Gitflow. → [Mitigación] Actualizar `AGENTS.md` y la plantilla de PR en el mismo change y documentar el nuevo formato en la descripción de la PR.
- [Riesgo] `engines.node` demasiado restrictivo dificulte el desarrollo con parches menores. → [Mitigación] Usar el rango `>=24 <25`, que acepta cualquier parche de Node 24.
