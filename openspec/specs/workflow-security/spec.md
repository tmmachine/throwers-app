# workflow-security Specification

## Purpose

Definir los controles de seguridad de los workflows de GitHub Actions disparados por comentarios: actores confiables, ausencia de entrypoints heredados sin proteger, mínimo privilegio, verificación previa a checkout/acciones/secretos y retiro de scripts obsoletos.

## Requirements

### Requirement: Retiro del workflow OpenCode heredado

El repositorio MUST NOT contener `.github/workflows/opencode.yml` ni ningún workflow que se dispare por los comandos `/opencode` o `/oc`. La documentación SHALL indicar que ambos comandos están retirados.

#### Scenario: Archivo opencode.yml ausente
- **WHEN** se inspecciona `.github/workflows/`
- **THEN** no existe `opencode.yml` ni otro workflow que use la acción `anomalyco/opencode/github`

#### Scenario: Comentario con comando retirado
- **WHEN** un usuario comenta `/opencode`, `/oc` o texto que los contiene en una issue o en una revisión
- **THEN** ningún workflow de OpenCode se inicia ni se expone ningún secreto o permiso de escritura

#### Scenario: Comandos retirados documentados
- **WHEN** se revisan `AGENTS.md` o `README.md`
- **THEN** se indica que `/opencode` y `/oc` están retirados y no forman parte de la automatización soportada

### Requirement: Actores confiables en workflows disparados por comentarios

Todo workflow privilegiado disparado por `issue_comment` o `pull_request_review_comment` SHALL exigir que el autor tenga asociación `OWNER`, `MEMBER` o `COLLABORATOR` y que no sea un bot. La comprobación MUST evaluarse en la condición del job, antes de asignar el runner, y MUST repetirse antes de cualquier checkout, acción de terceros o secreto.

#### Scenario: Comentario de actor no confiable
- **WHEN** un usuario con asociación distinta de `OWNER`, `MEMBER` y `COLLABORATOR` comenta `/agent`, `/approve` o `/review`
- **THEN** el job correspondiente no se inicia y no se ejecuta checkout, acciones de terceros ni acceso a secretos

#### Scenario: Comentario de bot
- **WHEN** un usuario de tipo bot comenta `/agent`, `/approve` o `/review`
- **THEN** el workflow ignora el comentario y no inicia ningún job

#### Scenario: Comentario de actor confiable
- **WHEN** un `OWNER`, `MEMBER` o `COLLABORATOR` comenta `/agent` o `/approve` al inicio del comentario en una issue
- **THEN** `Agent dispatch` inicia el job con la fase correspondiente como hasta ahora

#### Scenario: Comando solo al inicio
- **WHEN** un comentario confiable contiene `/agent` o `/approve` en mitad del texto en lugar del inicio
- **THEN** `Agent dispatch` no lo interpreta como comando

### Requirement: Guard antes de checkout, acciones y secretos

En los workflows privilegiados disparados por comentarios, la verificación del actor SHALL ejecutarse antes de cualquier `checkout`, instalación o acción de terceros y antes de exponer secretos. `Agent dispatch` MUST conservar el paso de verificación y rechazo como defensa en profundidad aunque el filtro de job ya haya descartado actores no confiables.

#### Scenario: Orden de pasos en Agent dispatch
- **WHEN** se revisa `.github/workflows/agent-issue-dispatch.yml`
- **THEN** la verificación de actor y el rechazo de actores no confiables preceden al checkout, a la instalación de herramientas y al uso de `AGENT_PAT` o `GEMINI_API_KEY`

#### Scenario: Defensa en profundidad
- **WHEN** el job de `Agent dispatch` se iniciara con una asociación no confiable por un disparador futuro
- **THEN** el paso de verificación detiene el job antes de cualquier checkout, acción o secreto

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

### Requirement: Eliminación del script obsoleto

El archivo `.github/scripts/validate-issue.mjs` SHALL eliminarse por importar un módulo inexistente y no tener consumidores. Ningún workflow ni documentación MUST referenciarlo como herramienta activa.

#### Scenario: Script ausente y sin referencias operativas
- **WHEN** se inspecciona `.github/` y se busca `validate-issue.mjs`
- **THEN** el archivo no existe y ningún workflow lo invoca

#### Scenario: Validación de specs conservada
- **WHEN** se ejecutan `openspec validate --all --strict` y el workflow `ci-openspec.yml`
- **THEN** la validación de specs y cambios sigue funcionando sin el script eliminado

### Requirement: Documentación de la automatización por comentarios

`AGENTS.md` y `README.md` SHALL documentar los comandos soportados (`/agent`, `/agent fix` y `/approve` en issues; `/review` en issues), la autocorrección por `review:changes-requested`, el límite de 2 intentos automáticos, la asociación de actor requerida y la retirada de `/opencode` y `/oc`. La documentación MUST NOT instruir el uso de los comandos retirados ni presentar la corrección automática como aprobación.

#### Scenario: Documentación actualizada
- **WHEN** se revisan `AGENTS.md` y `README.md`
- **THEN** describen los comandos vigentes, la restricción a `OWNER`, `MEMBER` o `COLLABORATOR`, la autocorrección y su límite, que la aprobación humana sigue siendo obligatoria y que `/opencode` y `/oc` ya no están soportados

### Requirement: Verificación reproducible

El change SHALL documentar comprobaciones locales estáticas y un smoke check posterior al merge en la rama por defecto. La verificación local MUST incluir la ausencia del workflow y del script, la ausencia de referencias operativas a la acción retirada, la revisión de la condición de actor y `npm run check`, `openspec validate --all --strict` y `./scripts/post-edit-hook.sh`.

#### Scenario: Comprobaciones locales
- **WHEN** se ejecutan las comprobaciones documentadas en la PR
- **THEN** no existe `opencode.yml` ni `validate-issue.mjs`, la condición de actor de `Agent dispatch` exige asociación confiable y los checks pasan

#### Scenario: Smoke check tras merge en main
- **WHEN** el change está en la rama por defecto y se prueba desde una cuenta no confiable y desde un maintainer
- **THEN** un comentario no confiable con `/opencode`, `/oc` o `/agent` no inicia ningún job, mientras un maintainer con `/agent` o `/approve` mantiene el flujo `Agent dispatch` y `/review` mantiene `Spec Review`
