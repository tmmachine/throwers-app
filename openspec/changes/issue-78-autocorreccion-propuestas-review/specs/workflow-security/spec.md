# Spec Delta

## MODIFIED Requirements

### Requirement: Compatibilidad de disparadores y mínimo privilegio

Los disparadores por etiqueta (`agent:plan`, `agent:implement`, `status:approved`, `review:changes-requested`), los comentarios `/agent`, `/agent fix`, `/approve` y `workflow_dispatch` de `Agent dispatch` SHALL seguir funcionando para actores con permisos de escritura/triage. Los permisos y secretos de los workflows MUST NOT ampliarse salvo `actions: write` en `Spec Review` para `workflow_dispatch` de la fase `fix`; no MUST añadirse secretos nuevos.

#### Scenario: Etiqueta de fase
- **WHEN** se aplica la etiqueta `agent:plan`, `agent:implement`, `status:approved` o `review:changes-requested` a una issue desde una cuenta que no es bot
- **THEN** `Agent dispatch` ejecuta la fase correspondiente sin cambios de secretos

#### Scenario: Ejecución manual
- **WHEN** un maintainer lanza `Agent dispatch` con `workflow_dispatch` indicando issue y fase
- **THEN** el workflow funciona y respeta las fases disponibles, incluida `fix`

#### Scenario: Workflows existentes intactos
- **WHEN** se revisan `ci.yml`, `ci-openspec.yml`, `gitflow.yml`, `release.yml`, `publish-image.yml`, `spec-review.yml` y `agent-issue-dispatch.yml`
- **THEN** los workflows ajenos no cambian; `Spec Review` solo añade `actions: write` y el disparo de corrección, y `Agent dispatch` solo añade la fase `fix` con sus guardas, manteniendo intactos el flujo SDD y Gitflow

#### Scenario: Disparo de Spec Review con permiso acotado
- **WHEN** `Spec Review` emite `CAMBIOS` y cumple las condiciones de autocorrección
- **THEN** su job usa `actions: write` solo para invocar `workflow_dispatch` de `Agent dispatch` y el paso de OpenCode del revisor no recibe `GITHUB_TOKEN` ni `AGENT_PAT`

### Requirement: Documentación de la automatización por comentarios

`AGENTS.md` y `README.md` SHALL documentar los comandos soportados (`/agent`, `/agent fix` y `/approve` en issues; `/review` en issues), la autocorrección por `review:changes-requested`, el límite de 2 intentos automáticos, la asociación de actor requerida y la retirada de `/opencode` y `/oc`. La documentación MUST NOT instruir el uso de los comandos retirados ni presentar la corrección automática como aprobación.

#### Scenario: Documentación actualizada
- **WHEN** se revisan `AGENTS.md` y `README.md`
- **THEN** describen los comandos vigentes, la restricción a `OWNER`, `MEMBER` o `COLLABORATOR`, la autocorrección y su límite, que la aprobación humana sigue siendo obligatoria y que `/opencode` y `/oc` ya no están soportados
