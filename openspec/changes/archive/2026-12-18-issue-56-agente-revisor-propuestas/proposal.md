# Proposal

## Why

El flujo SDD ya dispone de `agent-issue-dispatch.yml` para planificar, implementar y cerrar changes, pero la revisión de calidad antes de `/approve` se hace manualmente. En las propuestas pendientes de aprobación (#44, #45, #46, #48, #50, #52 y #53) se detectaron problemas recurrentes: artefactos en inglés cuando `openspec/config.yaml` exige español, falta de enlace a la issue o de sección de fuera de alcance, decisiones técnicas abiertas, errores de SQL, supuestos incorrectos sobre Next.js 16 o `crypto`, y requisitos insuficientes frente a los criterios de aceptación.

La issue [#56](https://github.com/tmmachine/throwers-app/issues/56) propone automatizar esa primera revisión con un segundo LLM en tier gratuito, preferentemente de otro proveedor, como paso **advisory** previo a la aprobación humana. El agente revisor no aprueba, no modifica código, no hace push y no tiene permisos de escritura sobre el repositorio.

## What Changes

- Añadir `.github/workflows/spec-review.yml` con disparadores controlados: etiqueta `status:awaiting-approval`, comentario `/review` de un actor confiable (`OWNER`, `MEMBER` o `COLLABORATOR`) y `workflow_dispatch` con número de issue.
- Añadir `.opencode/agents/spec-reviewer.md`, un perfil de OpenCode en modo solo lectura con permisos restringidos a `read`, `glob` y `grep`; denegar `edit`, `shell`, `webfetch`, `websearch`, `subagent` y acceso a directorios externos.
- Configurar el modelo revisor con la variable de repositorio `REVIEW_MODEL` (por defecto `openrouter/z-ai/glm-5.3:free`) y el secret `REVIEW_API_KEY`, con soporte opcional para los modelos gratuitos de OpenCode (`opencode/*`) sin clave.
- Validar el change con `openspec validate <change> --strict` antes de llamar al modelo; si falla, publicar un comentario `BLOQUEADA` con la salida de validación.
- Pedir al modelo una revisión en español con veredicto estructurado `LISTA`, `CAMBIOS` o `BLOQUEADA`, bloqueantes, avisos y sugerencias, contrastando la issue, `proposal.md`, `design.md`, `specs/` y el código/specs existentes.
- Aislar la ejecución de OpenCode de los tokens de GitHub: el paso del modelo no recibe `GH_TOKEN`, `AGENT_PAT` ni permisos de escritura; el comentario y las etiquetas se publican después desde un paso separado con `GITHUB_TOKEN` limitado a `contents: read` e `issues: write`.
- Publicar el comentario con SHA revisado, modelo usado, aviso de revisión automática advisory y actualizar de forma informativa las etiquetas `review:listed`, `review:changes-requested` o `review:unavailable`, sin tocar `status:*`.
- Gestionar fallos del proveedor, rate limits, timeouts o salidas inválidas con un comentario `Revisión no disponible`, sin aprobar ni modificar el estado de aprobación.
- Documentar disparadores, configuración del proveedor, etiquetas, límites y activación tras release en `AGENTS.md` y `README.md`.

## Capabilities

### New Capabilities
- `automated-spec-review`: workflow advisory de revisión automática de propuestas OpenSpec pendientes de aprobación, con disparo controlado, validación previa, aislamiento de permisos, salida estructurada y manejo de fallos del proveedor.

### Modified Capabilities

(ninguna)

## Impact

- Archivos nuevos previstos: `.github/workflows/spec-review.yml` y `.opencode/agents/spec-reviewer.md`.
- Documentación actualizada: `AGENTS.md` y `README.md`.
- Configuración del repositorio: variable `REVIEW_MODEL`, secret `REVIEW_API_KEY` (solo si el proveedor elegido la requiere) y etiquetas `review:listed`, `review:changes-requested` y `review:unavailable`.
- Sin cambios en código de producción de la aplicación (`src/**`, `drizzle/**`, `package.json`), base de datos ni despliegue.
- Consumo de cuota gratuita del proveedor del modelo; el workflow no ejecuta código de la rama revisada ni instala dependencias del proyecto.
- Los workflows disparados por `issues` e `issue_comment` se activan cuando el archivo está en la rama por defecto (`main`); la activación real ocurrirá tras el release que integre el change en `main`.

## Out of Scope

- Aprobar propuestas, publicar `/approve`, hacer merge o implementar cambios automáticamente.
- Sustituir la revisión y aprobación humana; la revisión automática es advisory y no bloqueante.
- Revisar pull requests de código, cambios ya implementados o issues sin change OpenSpec.
- Consenso entre varios modelos o revisión multi-proveedor simultánea.
- Crear cuentas, claves o facturación en el proveedor del modelo desde el workflow.
- Modificar el flujo o el modelo de `agent-issue-dispatch.yml` y del agente implementador.
- Garantizar disponibilidad del tier gratuito del proveedor o asumir coste de pago.
