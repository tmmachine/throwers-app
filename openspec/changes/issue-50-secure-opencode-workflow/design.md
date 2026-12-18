# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `.github/workflows/opencode.yml` se dispara en `issue_comment` y `pull_request_review_comment` con `contains(comment.body, '/opencode')` o `contains(comment.body, '/oc')`, sin comprobar `author_association`. El job tiene `permissions: id-token: write, contents: write, pull-requests: write, issues: write`, hace checkout del repositorio, recibe `GEMINI_API_KEY` y usa `anomalyco/opencode/github@latest`. No aparece en `AGENTS.md`, `README.md` ni en las skills, y ningún documento ni workflow del flujo SDD invoca `/opencode` o `/oc`.
- `.github/workflows/agent-issue-dispatch.yml` se dispara con `issues: [labeled]`, `issue_comment: [created]` y `workflow_dispatch`. Su condición de job acepta cualquier `issue_comment` no-bot que empiece por `/agent` o `/approve`; el actor se valida en el primer paso (`Verify actor`) y el segundo paso (`Stop untrusted actor`) falla antes del checkout, la instalación de OpenCode y el uso de secretos. El job tiene permisos de escritura y usa `AGENT_PAT`/`GITHUB_TOKEN` solo en pasos posteriores al guard.
- `.github/workflows/spec-review.yml` ya aplica el patrón correcto: en la condición `if` del job exige `OWNER`, `MEMBER` o `COLLABORATOR`, usuario no-bot y comentario que empiece por `/review`; además repite la comprobación en el primer paso antes de cualquier checkout.
- `.github/scripts/validate-issue.mjs` importa `../../scripts/lib/spec.mjs`, que no existe, y no está referenciado por ningún workflow ni script. Verificado con búsqueda global en el repositorio.
- Los workflows `ci.yml`, `ci-openspec.yml`, `gitflow.yml` y `release.yml` no se disparan por comentarios ni reciben secretos de escritura; el change no los modifica.
- Los eventos `issue_comment` e `issues` ejecutan siempre la versión del workflow presente en la rama por defecto (`main`). Un cambio en una rama `feature/*` no puede probar el disparo real por comentario antes de integrarse y promoverse a `main`.

## Goals / Non-Goals

**Goals:**
- Eliminar la superficie de ataque de `opencode.yml` (comentarios no confiables, permisos amplios, `id-token`, secretos y acción de terceros sin pin).
- Garantizar que ningún comentario de un actor no confiable inicie un job privilegiado ni alcance checkout, acciones de terceros o secretos.
- Mantener intacto el flujo SDD confiable: `/agent`, `/approve`, etiquetas de fase y `workflow_dispatch`.
- Eliminar `validate-issue.mjs` y documentar la retirada de `/opencode` y `/oc`.
- Dejar reglas claras en la spec para futuros workflows disparados por comentarios.

**Non-Goals:**
- Reescribir `Agent dispatch` o cambiar sus fases, modelo o secretos.
- Añadir automatización para comentarios en pull requests.
- Modificar permisos, secretos, etiquetas o reglas de rama.
- Cambiar la aplicación, su autenticación, despliegue o analítica.

## Decisions

### 1. Eliminar `opencode.yml` en lugar de endurecerlo

Se borra `.github/workflows/opencode.yml` y se documenta la retirada de los comandos `/opencode` y `/oc`.

Motivos:

- No tiene una función documentada ni forma parte del ciclo SDD descrito en `AGENTS.md`, `README.md` y `.agents/skills/openspec-github-workflow/SKILL.md`; no hay referencias en el repositorio fuera del propio workflow.
- Su función de comentario general en issues y pull requests ya no es necesaria: las fases de planificación/implementación/aprobación se ejecutan desde `Agent dispatch`, y la revisión advisory desde `Spec Review`.
- Mantenerlo obligaría a añadir guard de actor, detección del comando solo al inicio, permisos mínimos reales (la acción necesita escritura para comentar/crear PRs), fijar `anomalyco/opencode/github` a un commit verificado y añadir timeout/concurrencia; seguiría siendo una segunda vía no usada con un secret (`GEMINI_API_KEY`) y una acción de terceros que mantener.
- Eliminarlo reduce permisos privilegiados disponibles, elimina `id-token: write` (emisión de tokens OIDC), retira el secret del workflow y elimina el riesgo de supply chain de `@latest`.

**Alternativas descartadas:**
- **Endurecerlo** (guard `Owner|Member|Collaborator` a nivel de job, `^/opencode`/`^/oc` al inicio, quitar `id-token`, fijar la acción a SHA y timeout): viable, pero conserva una funcionalidad no documentada y una dependencia de terceros sin necesidad. Si en el futuro se quiere un agente que responda a comentarios de revisión en PRs, se abrirá un change específico con esos controles.
- **Deshabilitarlo dejando el archivo sin disparadores**: deja código muerto y confusión sobre si el comando funciona; borrarlo y documentar la retirada es más claro.
- **Mantenerlo solo para `workflow_dispatch`**: añade superficie manual duplicada de `Agent dispatch`, que ya ofrece `workflow_dispatch` con fases y permisos controlados.

### 2. Guard de actor a nivel de job en `Agent dispatch`

En `.github/workflows/agent-issue-dispatch.yml` se amplía la condición `if` del job para que la rama `issue_comment` exija además:

- `github.event.comment.author_association == 'OWNER' || 'MEMBER' || 'COLLABORATOR'`.
- Se conserva `startsWith(comment.body, '/agent')` o `startsWith('/approve')` (comando solo al inicio) y `comment.user.type != 'Bot'`.

Así, un comentario no confiable no llega a iniciar el job ni a asignar runner; no hay checkout, ejecución de acciones ni exposición de secretos. Se mantiene el paso `Verify actor`/`Stop untrusted actor` como defensa en profundidad por si en el futuro se añade otro disparador que entre al job sin el filtro de nivel superior. `Spec Review` ya cumple este patrón y no se toca.

Las etiquetas (`agent:plan`, `agent:implement`, `status:approved`) y `workflow_dispatch` conservan su condición actual: aplicarlas o lanzar el workflow requiere permisos de escritura/triage en el repositorio, y se mantiene la exclusión de bots en el caso de etiquetas. No se añaden ni quitan permisos ni secretos.

**Alternativas descartadas:**
- **Dejar solo el guard de paso existente:** ya evita checkout y secretos para actores no confiables, pero el job se inicia y consume runner; el filtro a nivel de job cumple mejor el criterio de que un comentario no confiable no inicie ningún job y alinea el comportamiento con `Spec Review`.
- **Mover la comprobación a cada paso:** repite condiciones y es más fácil omitir una; el `if` de job es la barrera temprana y el paso existente la defensa en profundidad.
- **Usar `pull_request_target` o ampliar disparadores:** aumentaría el riesgo de ejecutar código no confiable con permisos de escritura; queda fuera de alcance y no se introduce.

### 3. Retirar `validate-issue.mjs`

Se elimina `.github/scripts/validate-issue.mjs` y, si queda vacío, el directorio `.github/scripts/`. No hay workflows que lo invoquen (`grep` global solo devuelve el propio archivo) y su import `../../scripts/lib/spec.mjs` apunta a un módulo eliminado en el change de #6. La validación de specs la realizan `openspec validate --all --strict` y `ci-openspec.yml`, por lo que no se crea un reemplazo.

**Alternativas descartadas:**
- **Reescribirlo con una nueva librería de validación:** no tiene consumidores y duplicaría la validación del CLI de OpenSpec y del workflow; se descarta.
- **Dejarlo con un comentario de deprecación:** seguiría siendo un script roto susceptible de ser ejecutado por error; se elimina.

### 4. Documentación de comandos y seguridad

- `AGENTS.md`: en la sección **GitHub Actions**, mantener la tabla de workflows vigentes y añadir una nota de seguridad con los comandos soportados (`/agent`, `/approve` en issues vía `Agent dispatch`; `/review` en issues vía `Spec Review`), la retirada de `/opencode` y `/oc`, que no existe `opencode.yml`, que los comentarios de actores no confiables no inician jobs privilegiados y que el guard de actor se evalúa antes de checkout/acciones/secretos. Indicar que `.github/scripts/validate-issue.mjs` fue eliminado.
- `README.md`: añadir una subsección breve en el flujo de trabajo/automatización con los comandos soportados, la exigencia de asociación `OWNER`/`MEMBER`/`COLLABORATOR`, la retirada de `/opencode` y `/oc`, y la advertencia de que cualquier nuevo workflow disparado por comentarios debe aplicar guard a nivel de job, permisos mínimos, acción fijada y timeout.
- No se documenta ni sugiere ningún uso activo de `/opencode` o `/oc`; solo se indica que están retirados.

### 5. Verificación y limitación de la rama por defecto

Comprobaciones locales reproducibles:

1. `test ! -e .github/workflows/opencode.yml` y `test ! -e .github/scripts/validate-issue.mjs`.
2. `grep -RInE '(/opencode|/oc\\b|anomalyco/opencode)' .github/workflows` sin resultados (la documentación solo menciona la retirada en `AGENTS.md`/`README.md`).
3. `grep -RIn 'validate-issue.mjs' .github` sin resultados.
4. Revisar la condición `if` del job de `agent-issue-dispatch.yml` y el orden de pasos de `Verify actor` antes de `Checkout`; validar la sintaxis YAML con un parser disponible (por ejemplo `python3 -c 'import yaml...'` si PyYAML está instalado o `npx --yes yaml`).
5. `npm run check`, `openspec validate --all --strict` y `./scripts/post-edit-hook.sh`.

Como GitHub solo ejecuta los workflows de `issue_comment`/`issues` desde la rama por defecto, la prueba de comportamiento real se documenta en la PR/issue como smoke check posterior al merge en `main` (tras el release correspondiente):

- Un comentario de un usuario no confiable con `/opencode` o `/oc` no inicia ningún workflow (el archivo ya no existe).
- Un comentario de un usuario no confiable con `/agent` no inicia el job de `Agent dispatch` (la condición de job es falsa).
- Un comentario de un actor `OWNER`/`MEMBER`/`COLLABORATOR` con `/agent` o `/approve` sigue iniciando `Agent dispatch` con la fase esperada.
- Un comentario confiable con `/review` sigue disparando `Spec Review` sin cambios.

**Alternativas descartadas:**
- **Añadir un workflow de prueba que dispare comentarios en la PR:** los eventos `issue_comment` de PRs también usan la rama por defecto y duplicarían superficie; no aporta una prueba fiable antes del merge.
- **Simular eventos con `act` u otra herramienta local:** añade dependencia y no reproduce fielmente los permisos y asociaciones de GitHub; se prefiere revisión estática de expresiones y smoke check tras merge.

## Risks / Trade-offs

- **Pérdida de automatización por `/opencode` o `/oc`** → eran comandos no documentados y redundantes con `Agent dispatch`; se documenta la retirada y se indica cómo solicitar en el futuro una automatización endurecida para comentarios de PR si hiciera falta.
- **Error de sintaxis o lógica en la condición `if` que bloquee comentarios confiables** → se copia el patrón ya usado y verificado en `spec-review.yml`, se revisa la tabla de verdad de los cuatro disparadores y se ejecuta smoke check con un maintainer tras el merge; el guard de paso existente permanece como respaldo funcional y de seguridad.
- **Workflows disparados por comentarios solo se ejecutan desde `main`** → la verificación completa en PR es estática; se documenta el smoke check posterior al release y no se afirma que la PR pruebe el disparo real en GitHub.
- **Riesgo residual en etiquetas y `workflow_dispatch`** → requieren permisos de escritura/triage para aplicarse o lanzarse, y las etiquetas excluyen bots; un maintainer comprometido queda fuera del modelo de amenaza de esta issue. No se amplían permisos.
- **Confusión por documentación antigua** → se añade la retirada explícita en `AGENTS.md` y `README.md` y se verifica que no queden referencias operativas a `/opencode`, `/oc` ni `validate-issue.mjs`.
- **Script eliminado sin reemplazo** → no tiene consumidores y OpenSpec sigue siendo la fuente de validación; se verifica con búsqueda global y con `ci-openspec.yml` sin cambios.
- **Dependencia de `Agent dispatch` para las fases** → no se modifican sus permisos, secretos, checkout, instalación de OpenCode ni lógica de fases; solo se estrecha la condición de entrada para comentarios, por lo que los actores confiables mantienen el flujo existente.
