# Proposal

**Issue:** #91 — https://github.com/tmmachine/throwers-app/issues/91

## Advisory Review Feedback Addressed (Fix Phase)

- **Aviso 1 (Falta `tasks.md`):** Confirmado que `tasks.md` no debe crearse en fase `fix`. Se mantiene ausente hasta la aprobación humana (Fase 2).
- **Aviso 2 & Sugerencia 1 (Detalle de modificación del rebase y pseudocódigo/pasos en `design.md`):** Se ha revisado y enriquecido el `design.md` para detallar el flujo de dos pasos: detección con guardado de SHA original sin `exit 1`, y paso dedicado de resolución con OpenCode, validaciones estrictas y rollback.
- **Aviso 3 (Timeout):** Se especifica formalmente la ampliación de `timeout-minutes: 45` para el job.
- **Aviso 4 & Sugerencia 5 (Validaciones previas):** Se reitera que el change de propuesta no compila código de producción, pero el workflow impone `POST_EDIT_MODE=ci ./scripts/post-edit-hook.sh`, `npm run check` y `openspec validate` estrictos tras la resolución y antes de la fase.
- **Sugerencias 3 & 4:** El prompt de OpenCode para resolución evita estrategias destructivas (`-X ours`/`-X theirs`), no recibe tokens de escritura y mantiene la coherencia de archivos. El desglose de `tasks.md` y la actualización de documentación posterior (`AGENTS.md`, `README.md`, skill) se programarán en la Fase 2 tras la aprobación humana.

## Why

Cuando `Agent dispatch` rebasa una rama de issue sobre `origin/develop` y aparecen conflictos, el workflow se detiene y exige resolución manual. En ramas que esperan aprobación o revisión es frecuente que `develop` haya avanzado y surjan conflictos en documentación, workflows o archivos generados. Se quiere que OpenCode intente resolverlos automáticamente, pero sin publicar nunca una resolución que no pase las validaciones del proyecto.

## What Changes

- En `.github/workflows/agent-issue-dispatch.yml`, el paso de rebase guarda el SHA original y detecta si hay conflictos sin fallar de inmediato; si el rebase es limpio mantiene el flujo actual.
- Si hay conflictos, un paso dedicado posterior a la instalación de dependencias y OpenCode reintenta el rebase y lanza a OpenCode con un prompt acotado para resolver los marcadores de conflicto y completar `git rebase --continue` (con `GIT_EDITOR=true`), sin `AGENT_PAT`, `GH_TOKEN` ni secretos de implementación.
- Tras resolver, el workflow exige que no queden archivos en conflicto ni un rebase en curso, que el árbol esté limpio y que pasen `POST_EDIT_MODE=ci ./scripts/post-edit-hook.sh`, `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`.
- Si la resolución o alguna validación falla, se aborta el rebase o se restaura la rama local al SHA original, se comenta el motivo en la issue y se detiene la ejecución sin tocar la rama remota ni iniciar la fase.
- Si todo pasa, se publica la rama con `git push --force-with-lease`, se comenta en la issue la lista de archivos en conflicto y un resumen de la resolución, y continúa la fase normal `approve`, `implement` o `fix`.
- Se amplía el timeout del job para cubrir el intento de resolución y las validaciones y se documenta el comportamiento y el fallback manual en `AGENTS.md`, `README.md` y `.agents/skills/openspec-github-workflow/SKILL.md`.

## Capabilities

### New Capabilities

- (ninguna)

### Modified Capabilities

- `development-workflow`: amplía el requisito de rebase de la rama de la issue sobre `develop` para intentar resolver conflictos con OpenCode y exigir validaciones completas antes de publicar o, en su defecto, restaurar el estado local y detener la fase.

## Out of Scope

- Resolver conflictos en la fase `plan` o rebasar ramas `dependabot/*`, `release/*` o `hotfix/*`.
- Sustituir el rebase por un merge de `develop` en la rama.
- Usar `git rebase -X ours`, `-X theirs` u otras estrategias que descarten cambios ciegamente.
- Cambiar guardias de actor confiable, aprobación humana, fases o reglas de Gitflow.

## Impact

- `.github/workflows/agent-issue-dispatch.yml`: detección de conflictos, paso de resolución con OpenCode, validaciones, rollback local y publicación condicionada.
- `AGENTS.md`, `README.md` y `.agents/skills/openspec-github-workflow/SKILL.md`: documentación del flujo.
- `openspec/specs/development-workflow/spec.md`: requisito actualizado de sincronización de rama con `develop`.
- Sin cambios en `src/**`, `drizzle/**`, `public/**`, dependencias ni base de datos.
