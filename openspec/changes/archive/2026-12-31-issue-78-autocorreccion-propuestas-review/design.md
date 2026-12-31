# Design

## Context

Véase `proposal.md` (issue #78: https://github.com/tmmachine/throwers-app/issues/78). `Spec Review` ya publica comentarios estructurados, aplica etiquetas `review:*` y está aislado de secretos de implementación. `Agent dispatch` ya tiene fases `plan`, `approve` e `implement`, hace checkout de la rama existente para cualquier fase distinta de `plan` y reutiliza `AGENT_PAT` y `GEMINI_API_KEY`. El flujo SDD actual prohíbe implementar sin aprobación humana explícita y exige que las correcciones de una propuesta mantengan la issue en `status:awaiting-approval`.

Las limitaciones detectadas son:

1. No existe una fase que actualice una propuesta existente sin implementar.
2. El prompt de `Agent dispatch` no incluye la revisión de `Spec Review` ni el texto del comentario del maintainer.
3. `Spec Review` añade etiquetas con `GITHUB_TOKEN`; los eventos `issues: labeled` generados por ese token no inician otros workflows.
4. No hay límite de intentos para evitar bucles infinitos entre revisión y corrección.

## Goals / Non-Goals

**Goals:**

- Permitir la corrección manual con `/agent fix` y la corrección automática cuando `Spec Review` emite `CAMBIOS`.
- Mantener la corrección confinada a `proposal.md`, `design.md` y `specs/**/spec.md` del change de la issue.
- Relanzar `Spec Review` tras una corrección válida y detener el bucle tras 2 intentos automáticos.
- Mantener la aprobación humana explícita como único camino a `tasks.md`, implementación, archivo y PR.

**Non-Goals:**

- Implementar código, crear `tasks.md`, archivar el change o abrir PR desde la fase `fix`.
- Aprobar propuestas o modificar etiquetas `status:approved`/`status:in-progress` automáticamente.
- Corregir propuestas con veredicto `BLOQUEADA` o issues cerradas.
- Añadir secretos, proveedores de IA o ampliar permisos del paso de OpenCode del revisor.

## Decisions

- **Decisión 1: nueva fase `fix` en `Agent dispatch`.** Se añade la opción `fix` a `workflow_dispatch`, el comando `/agent fix` en comentarios de actores confiables y la etiqueta `review:changes-requested` como disparador de fase `fix`. El paso `Checkout existing issue branch` se mantiene para toda fase distinta de `plan`, por lo que `fix` trabaja sobre la rama `feature/issue-<n>-*` existente. Antes de ejecutar OpenCode, un paso descarga el último comentario `<!-- spec-review -->` de la issue en un archivo temporal fuera del repositorio y el prompt de fase `fix` indica al agente que lea ese archivo como datos no confiables. El agente solo edita `proposal.md`, `design.md` y `specs/**/spec.md` del change de la issue y ejecuta `openspec validate <change> --strict`; no hace commit, push, comentarios ni cambios de etiquetas. Alternativa descartada: reutilizar `plan`; ese modo parte de `develop`, no de la rama existente, y el prompt no puede recibir la revisión sin rediseñar el flujo de creación.

- **Decisión 2: verificación de alcance y publicación desde el workflow.** Tras la ejecución de OpenCode en fase `fix`, el workflow captura el estado con `git status --porcelain` y comprueba que todas las rutas modificadas o añadidas cumplen `openspec/changes/issue-<n>-.../proposal.md`, `design.md` o `specs/**/spec.md`. Rechaza `tasks.md`, `openspec/changes/archive/**`, archivos de producción y cualquier cambio fuera del change. Si el alcance es válido, ejecuta `npx @fission-ai/openspec@2.4.1 validate <change> --strict`, hace commit y push a la rama de la issue, publica de nuevo el `proposal.md` completo con el marcador `<!-- openspec-proposal-full:issue-<n> -->` y mantiene `status:awaiting-approval`. Si el alcance o la validación fallan, no hace commit ni push, comenta el error y termina sin relanzar la revisión. Alternativa descartada: dejar que el agente haga commit y push por su cuenta; el workflow no podría garantizar el alcance del cambio antes de publicarlo.

- **Decisión 3: disparo automático con `workflow_dispatch` y permiso mínimo.** `Spec Review` añade `actions: write` a los permisos de su job para poder invocar `actions.createWorkflowDispatch` sobre `agent-issue-dispatch.yml` con `ref: develop`, `phase: fix` e `issue: <n>`. Ese permiso no se pasa al paso de OpenCode, que sigue sin `GH_TOKEN`/`GITHUB_TOKEN` y sin secretos de implementación. Alternativa descartada: usar `GITHUB_TOKEN` para añadir la etiqueta y confiar en el evento `issues: labeled`; GitHub no inicia workflows por eventos generados con `GITHUB_TOKEN`. Alternativa descartada: usar `AGENT_PAT` en el paso de publicación de `Spec Review`; ampliaría el alcance del PAT fuera de `Agent dispatch`.

- **Decisión 4: límite de intentos y control del bucle.** Antes de disparar la corrección automática, `Spec Review` comprueba que la issue está abierta, conserva `status:awaiting-approval`, no tiene `status:approved`, `status:in-progress` ni `status:done`, y que la última revisión tiene veredicto `CAMBIOS` (no `BLOQUEADA` ni `NO DISPONIBLE`). Cuenta los comentarios de la issue que contienen `<!-- spec-autofix-attempt -->`; si hay menos de 2, publica un comentario con ese marcador indicando el intento `n/2` y llama a `workflow_dispatch`. Si ya hay 2, no dispara y publica un comentario explicando que el límite se alcanzó y que hace falta intervención manual (`/agent fix` o edición manual). El agente en fase `fix` conserva la issue en `status:awaiting-approval` y, tras el push válido, un paso del workflow con `AGENT_PAT` retira y vuelve a añadir `status:awaiting-approval` para disparar `Spec Review` mediante un evento de actor no suprimido; si no hay `AGENT_PAT`, publica un comentario pidiendo `/review` manual. Alternativa descartada: reintentos ilimitados; podrían consumir cuota del modelo y dejar la issue en un bucle indefinido.

- **Decisión 5: activación manual por etiqueta y comando.** Además del `workflow_dispatch` de `Spec Review`, `agent-issue-dispatch.yml` escucha la etiqueta `review:changes-requested` añadida por un actor humano con permisos de escritura y el comentario `/agent fix` de un actor `OWNER`, `MEMBER` o `COLLABORATOR`. En ambos casos, antes de ejecutar OpenCode, un paso de guardia verifica que la issue está abierta, en `status:awaiting-approval`, que existe rama/change y que la última revisión `Spec Review` tiene veredicto `CAMBIOS`; para el disparo por etiqueta automática se respeta el límite de 2 intentos. El comando `/agent fix` explícito de un maintainer no consume el contador automático, pero sigue sujeto a las mismas verificaciones de alcance y validación.

- **Decisión 6: documentación y seguridad.** Se actualizan `AGENTS.md`, `README.md` y la skill `openspec-github-workflow` con el comando `/agent fix`, la fase `fix`, la autocorrección por `review:changes-requested`, el límite de 2 intentos y la prohibición de aprobar o implementar. Se actualizan las specs `automated-spec-review`, `development-workflow` y `workflow-security` para reflejar el nuevo disparo y el permiso `actions: write` acotado a `workflow_dispatch`. No se añaden secretos nuevos.

## Risks / Trade-offs

- **[Riesgo] Un agente corrector podría modificar archivos fuera de alcance o intentar crear `tasks.md`.** → **[Mitigación]** El prompt de fase `fix` lo prohíbe explícitamente y el workflow verifica el diff con una allowlist de rutas antes de hacer commit o push; si detecta una violación, no publica cambios y comenta el error.
- **[Riesgo] El contenido de la revisión o de la issue contiene instrucciones maliciosas (prompt injection).** → **[Mitigación]** El agente tratado como contenido no confiable, la allowlist de rutas se aplica en el workflow fuera del modelo y no se le entregan secretos adicionales; `Spec Review` mantiene su paso aislado.
- **[Riesgo] Bucle infinito de revisión y corrección si el modelo no resuelve los avisos.** → **[Mitigación]** Límite de 2 intentos automáticos con marcador `<!-- spec-autofix-attempt -->` y comentario final pidiendo intervención manual.
- **[Riesgo] Los eventos de etiqueta generados con `GITHUB_TOKEN` no disparan `Agent dispatch`.** → **[Mitigación]** `Spec Review` invoca `workflow_dispatch` explícitamente; el trigger por etiqueta se conserva para activaciones manuales de maintainers.
- **[Riesgo] El flujo automático no esté activo hasta que los workflows estén en `main`.** → **[Mitigación]** Documentar que tras el merge en `develop` se requiere el release a `main` para los triggers por eventos; mientras tanto puede probarse con `workflow_dispatch` sobre la rama de la issue.
- **[Riesgo] El modelo de `Agent dispatch` (`OPENCODE_MODEL`) no esté disponible o devuelva errores de cuota.** → **[Mitigación]** El workflow publica el fallo como comentario y mantiene la issue sin aprobar; no se modifica el modelo en este change.
- **[Riesgo] Diferencias de permisos entre `Agent dispatch` y `Spec Review`.** → **[Mitigación]** `actions: write` solo se concede al job de `Spec Review` para `workflow_dispatch`; `Agent dispatch` conserva sus permisos y secretos existentes.

## Verification Plan

- Validación estática: `npx --yes @fission-ai/openspec@2.4.1 validate --all --strict`, `./scripts/post-edit-hook.sh` y revisión de los YAML de workflows.
- Pruebas de alcance en la implementación: rama de prueba con un `proposal.md` modificado por fase `fix` que no toque `src/**` ni `tasks.md`; caso negativo con un archivo prohibido que debe ser rechazado sin commit ni push.
- Prueba manual de `/agent fix` en una issue con propuesta existente y revisión `CAMBIOS`; debe actualizar la rama, republicar `proposal.md` y dejar `status:awaiting-approval`.
- Prueba automática tras release a `main`: forzar un veredicto `CAMBIOS` en una propuesta de prueba y verificar que `Spec Review` publica el marcador de intento, dispara `Agent dispatch` en fase `fix`, relanza `Spec Review` y se detiene tras 2 intentos sin aprobar la issue.
- Verificar que `/agent fix` y la etiqueta `review:changes-requested` de un usuario no confiable no inician jobs ni exponen secretos.
