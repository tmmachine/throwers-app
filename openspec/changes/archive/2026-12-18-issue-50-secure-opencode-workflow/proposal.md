# Proposal

## Why

El workflow `.github/workflows/opencode.yml` se dispara con cualquier comentario de issue o de revisión que contenga `/opencode` o `/oc`, sin comprobar la asociación del autor. En un repositorio público, un usuario externo puede provocar ejecuciones con permisos de escritura (`contents`, `pull-requests`, `issues` e `id-token`), acceso al secret `GEMINI_API_KEY` y una acción de terceros sin fijar (`anomalyco/opencode/github@latest`).

El flujo SDD documentado ya se cubre con `Agent dispatch` (`agent-issue-dispatch.yml`), que restringe la ejecución a actores confiables y no usa esa acción. Además, `.github/scripts/validate-issue.mjs` es código muerto que importa `../../scripts/lib/spec.mjs`, un módulo eliminado anteriormente, y ningún workflow lo invoca.

La issue [#50](https://github.com/tmmachine/throwers-app/issues/50) pide asegurar el workflow de OpenCode o retirarlo si es redundante, eliminar el script roto y actualizar la documentación.

## What Changes

- Eliminar `.github/workflows/opencode.yml`: entrada heredada, no documentada y redundante con `Agent dispatch`, que aporta permisos amplios, secretos y una acción de terceros sin pin sin una función necesaria para el flujo SDD.
- Retirar los comandos `/opencode` y `/oc`: ningún workflow los atenderá y la documentación dejará constancia de su retirada.
- Endurecer `.github/workflows/agent-issue-dispatch.yml` añadiendo a nivel de job la comprobación de `author_association` (`OWNER`, `MEMBER` o `COLLABORATOR`) para comentarios de issue que empiecen por `/agent` o `/approve`, excluyendo bots. Si el actor no es confiable, el job ni siquiera se inicia. Se mantiene el guard de paso existente como defensa en profundidad.
- Mantener sin cambios los disparadores por etiquetas (`agent:plan`, `agent:implement`, `status:approved`) y `workflow_dispatch`, así como los permisos, secretos y el comportamiento de fases de `Agent dispatch`. `Spec Review` ya aplica el mismo filtro de actor a nivel de job y no se modifica.
- Eliminar `.github/scripts/validate-issue.mjs` (y el directorio vacío resultante) por ser código muerto sin consumidores.
- Actualizar `AGENTS.md` y `README.md` para documentar los comandos soportados (`/agent`, `/approve`, `/review`), la retirada de `/opencode` y `/oc`, la exigencia de actores confiables y la eliminación del script.
- Añadir la capacidad nueva `workflow-security` en OpenSpec.

## Capabilities

### New Capabilities
- `workflow-security`: controles de actor confiable, retiro de entrypoints heredados, minimización de superficie de workflows disparados por comentarios y limpieza de scripts obsoletos.

### Modified Capabilities

(ninguna)

## Impact

- **Archivos:** se eliminan `.github/workflows/opencode.yml` y `.github/scripts/validate-issue.mjs`; se modifica la condición `if` del job en `.github/workflows/agent-issue-dispatch.yml`; se actualizan `AGENTS.md` y `README.md`; se añade `openspec/changes/issue-50-secure-opencode-workflow/specs/workflow-security/spec.md`.
- **Sin cambios:** `ci.yml`, `ci-openspec.yml`, `gitflow.yml`, `release.yml`, `spec-review.yml`, la aplicación, dependencias, etiquetas, secretos y permisos no se alteran. No se añaden secretos ni se amplían permisos.
- **Flujo SDD:** los comentarios confiables `/agent` y `/approve`, las etiquetas de fase y `workflow_dispatch` siguen funcionando igual; los comentarios de actores no confiables dejan de iniciar jobs privilegiados.
- **Verificación:** los workflows disparados por comentarios se ejecutan desde la rama por defecto, por lo que la comprobación local es estática (ausencia de archivos, referencias, sintaxis y revisión de condiciones) y la prueba de comportamiento en GitHub se documenta como smoke check posterior al merge en `main`.

## Out of Scope

- Rediseñar la automatización de agentes, cambiar el modelo de IA (`OPENCODE_MODEL`, `GEMINI_API_KEY`) o las fases de `Agent dispatch`.
- Añadir una nueva automatización por comentarios en pull requests; si en el futuro se necesita, se planificará en un change propio con guard de actor, permisos mínimos, acción fijada y timeout.
- Autenticación de la aplicación (#48), despliegue (#54), PWA (#52), analítica (#53) o cambios funcionales de entrenamiento.
- Modificar permisos, secretos o reglas de protección de ramas, o auditar workflows no disparados por comentarios más allá de verificar que no se rompen.
- Recuperar `validate-issue.mjs` o su utilidad; la validación de especificaciones corresponde a OpenSpec y a `ci-openspec.yml`.
