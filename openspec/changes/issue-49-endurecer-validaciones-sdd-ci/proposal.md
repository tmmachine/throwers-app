# Proposal

**Issue:** #49 — https://github.com/tmmachine/throwers-app/issues/49

## Why

Endurecer las validaciones SDD/CI para evitar que se puedan pasar por alto o falsear checks de OpenSpec sin un change activo real, asegurar que la fase plan proteja el código de producción, unificar la exigencia de referencias a especificaciones en Gitflow y fijar la versión de Node 24 en todo el entorno y empaquetado.

## What Changes

- Modificar `scripts/ci-spec-gate.mjs` y `.github/workflows/ci-openspec.yml` para que el gate exija un change real: un change activo en `openspec/changes/<change>/` con `proposal.md` y al menos un `specs/**/spec.md`, o un change archivado en la misma PR en `openspec/changes/archive/<fecha>-issue-<num>-*/` con `proposal.md`, `design.md`, `specs/**/spec.md` y `tasks.md` junto con la actualización de `openspec/specs/`. Se descartan las menciones en el cuerpo de la PR y los cambios parciales en `archive/` sin la spec principal actualizada. La etiqueta `spec:skip` se mantiene como excepción justificada para cambios sin comportamiento observable.
- Extender el paso existente `Verify phase plan boundary` de `.github/workflows/agent-issue-dispatch.yml` en la fase `plan` para rechazar explícitamente cualquier commit o modificación en archivos de producción (`src/**`, `drizzle/**`, `public/**`, `package.json`, `package-lock.json`, `next.config.*`, `tsconfig.json`, `drizzle.config.*`, `eslint.config.*`) o la creación de `tasks.md`, usando la misma lista de patrones que el gate de CI.
- Ajustar `.github/workflows/gitflow.yml` para exigir estrictamente el formato `Spec: #<num>` (por ejemplo `Spec: #49`) en PRs de `feature/*`, y alinear `AGENTS.md`, `.github/pull_request_template.md` y la documentación con ese formato.
- Añadir `.nvmrc` con `24` y actualizar `engines.node` en `package.json` para requerir Node 24, alineado con los workflows de CI que ya usan Node 24.
- Actualizar `README.md` y `AGENTS.md` para documentar estas restricciones y requerimientos de entorno.

## Capabilities

### New Capabilities
- `sdd-validation-hardening`: Reglas de validación robustas para el gate de CI y el dispatch agéntico que aseguran la existencia de un change real (activo o archivado en la misma PR con la spec principal actualizada) y evitan alteraciones de producción en fase plan.
- `node-runtime-pinning`: Declaración estricta de la versión de Node 24 soportada mediante `.nvmrc` y `engines` en `package.json`.

### Modified Capabilities
- (Ninguna capability existente requiere modificación de requisitos funcionales de usuario, solo endurecimiento de infraestructura/CI y runtime).

## Out of Scope

- Cambios en la lógica de negocio de la aplicación web, el modelo de datos o las migraciones.
- Añadir tests E2E o unitarios completos.
- Rediseñar el flujo de agentes o cambiar el modelo de IA.
- Cambiar la plataforma de despliegue.

## Impact

- Entorno de CI/CD, scripts de validación OpenSpec (`scripts/ci-spec-gate.mjs`), workflows de GitHub Actions (`agent-issue-dispatch.yml`, `gitflow.yml`, `ci-openspec.yml`), `package.json`, `.nvmrc`, `.github/pull_request_template.md` y documentación.
- No afecta a la lógica de negocio de la aplicación web ni a la base de datos de producción.
