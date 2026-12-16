# Proposal

## Why

El workflow de GitHub Actions `.github/workflows/opencode.yml` se dispara con cualquier comentario que contenga `/opencode` o `/oc` sin verificar la asociación del autor (`author_association`), exponiendo el repositorio a ejecuciones no confiables con privilegios elevados y secretos (`GEMINI_API_KEY`). Además, contiene un script obsoleto (`.github/scripts/validate-issue.mjs`) que importa un módulo inexistente. Este cambio asegura el flujo de automatización y limpia el código muerto.

## What Changes

- Modificar o eliminar `.github/workflows/opencode.yml` para restringir estrictamente las ejecuciones a actores confiables (`OWNER`, `MEMBER`, `COLLABORATOR`), o eliminarlo si resulta redundante frente a `agent-issue-dispatch.yml`.
- Eliminar el script obsoleto `.github/scripts/validate-issue.mjs` que importa módulos inexistentes.
- Actualizar la documentación de workflows en `AGENTS.md` si es necesario para reflejar los cambios de seguridad y automatización.

## Capabilities

### New Capabilities
- `workflow-security`: Define los controles de seguridad, restricciones de actor y minimización de permisos para los workflows de automatización e integración continua de GitHub Actions.

### Modified Capabilities
- `development-workflow`: Se actualiza para asegurar que cualquier punto de entrada por comentarios de GitHub compruebe la asociación del autor de manera consistente con `agent-issue-dispatch.yml`.

## Impact

- GitHub Actions (`.github/workflows/opencode.yml`).
- Limpieza de scripts obsoletos en `.github/scripts/validate-issue.mjs`.
- Documentación de desarrollo y seguridad en el repositorio.
