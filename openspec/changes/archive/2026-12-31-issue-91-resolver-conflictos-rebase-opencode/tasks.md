# Tasks

## 1. Implementación del intento de rebase automático y resolución con OpenCode

- [x] 1.1 Modificar el workflow `.github/workflows/agent-issue-dispatch.yml` para capturar el SHA original de la rama en el paso de rebase, detectar conflictos sin fallar el job, y marcar `needs-resolution=true`. Verificar con lectura del yaml y validación del parser de GitHub Actions.
- [x] 1.2 Añadir el paso `Resolve rebase conflicts with OpenCode` en `.github/workflows/agent-issue-dispatch.yml` que reintente el rebase, lance `opencode run --standalone --auto` con el prompt acotado de resolución sin secretos, y complete el rebase con `git rebase --continue`. Verificar que el paso esté aislado sin `AGENT_PAT`/`GH_TOKEN`.
- [x] 1.3 Añadir las validaciones obligatorias post-resolución (`POST_EDIT_MODE=ci ./scripts/post-edit-hook.sh`, `npm run check`, `npx @fission-ai/openspec@2.4.1 validate --all --strict`) y el rollback estricto con `git rebase --abort` y `git reset --hard` ante cualquier fallo. Verificar ejecutando las validaciones localmente.
- [x] 1.4 Configurar el push con `--force-with-lease` y el comentario automático en la issue con los archivos en conflicto y el resumen de resolución, incrementando el timeout del job a 45 minutos. Verificar mediante revisión de sintaxis del workflow.

## 2. Actualización de documentación y verificación final

- [x] 2.1 Actualizar `AGENTS.md`, `README.md` y la skill `openspec-github-workflow` (`.agents/skills/openspec-github-workflow/SKILL.md`) para reflejar el comportamiento del intento de rebase con OpenCode y el fallback manual. Verificar con `npm run check`.
- [x] 2.2 Ejecutar `npm run check`, `npx @fission-ai/openspec@2.4.1 validate --all --strict` y `./scripts/post-edit-hook.sh` para asegurar que todo el proyecto pasa las validaciones. Verificar que los comandos devuelvan código 0.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
