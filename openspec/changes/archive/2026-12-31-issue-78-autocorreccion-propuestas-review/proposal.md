# Proposal

**Issue:** #78 — https://github.com/tmmachine/throwers-app/issues/78

## Why

Cuando `Spec Review` emite `CAMBIOS` aplica la etiqueta `review:changes-requested`, pero corregir la propuesta exige intervención manual. El `Agent dispatch` actual solo tiene las fases `plan`, `implement` y `approve`: en fase `plan` no hace checkout de la rama existente y no recibe como contexto la revisión automática, mientras que `implement` y `approve` están orientados a implementar código. Tampoco existe un comando de GitHub para solicitar la corrección ni un bucle controlado que vuelva a revisar la propuesta corregida.

Además, la etiqueta `review:changes-requested` añadida por `Spec Review` con `GITHUB_TOKEN` no dispara otros workflows, porque GitHub suprime los eventos recursivos generados por ese token. Por eso el flujo debe combinar un disparo explícito mediante `workflow_dispatch` y un trigger por etiqueta para las activaciones manuales de maintainers.

## What Changes

- Añadir la fase `fix` a `Agent dispatch` y el comando `/agent fix` para actualizar una propuesta existente en su rama, aplicando los avisos de la última revisión `Spec Review` sin implementar código ni crear `tasks.md`.
- Hacer que `Spec Review`, cuando el veredicto sea `CAMBIOS`, dispare automáticamente la fase `fix` si la issue está abierta, en `status:awaiting-approval`, con rama y change válidos y sin superar el límite de intentos.
- Hacer que la etiqueta `review:changes-requested` añadida manualmente por un maintainer también dispare la fase `fix`, después de verificar que la última revisión `Spec Review` tiene veredicto `CAMBIOS` y que la issue sigue pendiente de aprobación.
- Limitar el bucle a 2 intentos automáticos por issue mediante un comentario marcador `<!-- spec-autofix-attempt -->`; al agotar el límite se detiene la automatización y se pide intervención manual sin aprobar ni bloquear la issue.
- Verificar en el workflow que la corrección solo modifica `proposal.md`, `design.md` y `specs/**/spec.md` del change de la issue; rechazar cambios en `tasks.md`, `archive/` o archivos de producción y validar con `openspec validate <change> --strict`.
- Tras una corrección válida, hacer commit y push a la rama de la issue, publicar de nuevo `proposal.md` completo en la issue, mantener `status:awaiting-approval` y relanzar `Spec Review` automáticamente.
- Actualizar `AGENTS.md`, `README.md`, la skill `openspec-github-workflow` y las specs de automatización para documentar `/agent fix`, la fase `fix`, la autocorrección por `review:changes-requested`, el límite de intentos y la aprobación humana obligatoria.

## Capabilities

### New Capabilities
- `automated-spec-fix`: corrección manual y automática de propuestas con veredicto `CAMBIOS`, con alcance restringido a artefactos de planificación, límite de intentos, verificación de diff y re-revisión posterior.

### Modified Capabilities
- `automated-spec-review`: al emitir `CAMBIOS` dispara la corrección automática, registra el intento y amplía sus permisos de token para `workflow_dispatch` sin exponerlos al paso de OpenCode.
- `development-workflow`: reconoce `/agent fix` y la fase `fix` para actualizar propuestas existentes sin aprobar ni implementar.
- `workflow-security`: actualiza los disparadores y el mínimo privilegio para admitir `/agent fix`, la etiqueta `review:changes-requested` y el disparo de `Agent dispatch` desde `Spec Review`, sin añadir secretos nuevos.

## Out of Scope

- Implementar cambios de código de producción, crear `tasks.md`, archivar el change o abrir PRs desde la fase `fix`.
- Cambiar automáticamente el veredicto de `Spec Review`, aprobar propuestas o modificar `status:approved`/`status:in-progress`.
- Corregir automáticamente propuestas con veredicto `BLOQUEADA` o issues cerradas.
- Cambiar el modelo de IA de `Agent dispatch`, añadir proveedores o añadir secretos nuevos.
- Modificar el comportamiento funcional de la aplicación web, la base de datos o el despliegue.

## Impact

- `.github/workflows/agent-issue-dispatch.yml`, `.github/workflows/spec-review.yml`, `.agents/skills/openspec-github-workflow/SKILL.md`, `AGENTS.md`, `README.md` y las specs de `openspec/specs/` tras archivar el change.
- No afecta a `src/**`, `drizzle/**`, `public/**`, `package.json` ni a la lógica de negocio de la aplicación web.
- Reutiliza los secretos existentes `AGENT_PAT` y `GEMINI_API_KEY`; no añade secretos nuevos.
