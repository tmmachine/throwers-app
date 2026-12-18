# Proposal

## Why

Endurecer las validaciones SDD/CI para evitar que se puedan pasar por alto o falsear checks de OpenSpec sin un change activo real, asegurar que la fase plan proteja el código de producción, unificar la exigencia de referencias a especificaciones en Gitflow y fijar la versión de Node 24 en todo el entorno y empaquetado.

## What Changes

- Modificar `scripts/ci-spec-gate.mjs` y `.github/workflows/ci-openspec.yml` para que el gate exija un change activo real bajo `openspec/changes/<change>/` con `proposal.md` y specs válidos, descartando falsos positivos basados solo en la mención en el cuerpo de la PR o en la presencia de cambios en `archive/`.
- Actualizar `.github/workflows/agent-issue-dispatch.yml` en la fase `plan` para rechazar explícitamente cualquier commit o modificación en carpetas de producción (`src/**`, `drizzle/**`, `package.json`, etc.) o la creación de `tasks.md`.
- Ajustar `gitflow.yml` para exigir estrictamente el formato `Spec: #N` en PRs de `feature/*`, alineado con la documentación de `AGENTS.md`.
- Añadir `.nvmrc` con `24` y actualizar `engines` en `package.json` para requerir Node 24.
- Actualizar `README.md` y `AGENTS.md` si fuera necesario para documentar estas restricciones y requerimientos de entorno.

## Capabilities

### New Capabilities
- `sdd-validation-hardening`: Reglas de validación robustas para el gate de CI y el dispatch agéntico que aseguran la existencia de un change activo y evitan alteraciones de producción en fase plan.
- `node-runtime-pinning`: Declaración estricta de la versión de Node 24 soportada mediante `.nvmrc` y `engines` en `package.json`.

### Modified Capabilities
- (Ninguna capability existente requiere modificación de requisitos funcionales de usuario, solo endurecimiento de infraestructura/CI y runtime).

## Impact

- Entorno de CI/CD, scripts de validación OpenSpec (`scripts/ci-spec-gate.mjs`), workflows de GitHub Actions (`agent-issue-dispatch.yml`, `gitflow.yml`, `ci-openspec.yml`), `package.json`, `.nvmrc` y documentación.
- No afecta a la lógica de negocio de la aplicación web ni a la base de datos de producción.
