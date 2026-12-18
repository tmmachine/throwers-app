# Tasks

## 1. Perfil OpenCode del agente revisor

- [ ] 1.1 Crear `.opencode/agents/spec-reviewer.md` con modo primario, permisos de solo lectura (`read`, `glob`, `grep`), denegación explícita de `edit`, `shell`, `webfetch`, `websearch`, `subagent` y directorios externos, y verificar con prueba de lectura que respeta la restricción.
- [ ] 1.2 Ejecutar `./scripts/post-edit-hook.sh` y verificar que no hay errores de linter ni TypeScript.

## 2. Workflow de revisión automática

- [ ] 2.1 Crear `.github/workflows/spec-review.yml` con disparadores para `status:awaiting-approval`, `/review` de actores confiables (`OWNER`, `MEMBER`, `COLLABORATOR`) y `workflow_dispatch`, aplicando concurrencia y validación numérica de la issue.
- [ ] 2.2 Añadir en el workflow los pasos de checkout sobre `develop`, localización de rama y change activo, y validación estricta con `openspec validate <change> --strict` (publicando comentario `BLOQUEADA` si falla o no existe change).
- [ ] 2.3 Añadir la preparación del contexto de la issue, la restauración segura de la configuración de OpenCode desde `origin/develop`, y la ejecución de OpenCode con el perfil `spec-reviewer`, modelo configurable (`REVIEW_MODEL`, por defecto `openrouter/z-ai/glm-5.3:free`) y clave dedicada (`REVIEW_API_KEY`).
- [ ] 2.4 Añadir los pasos de análisis de la salida JSONL, publicación del comentario advisory estructurado con SHA, modelo y veredicto (`LISTA`, `CAMBIOS`, `BLOQUEADA`), actualización best-effort de etiquetas `review:*` y gestión segura de fallos con comentario `Revisión no disponible`.
- [ ] 2.5 Ejecutar `./scripts/post-edit-hook.sh` y verificar que el workflow pasa la validación YAML y de OpenSpec.

## 3. Documentación operativa

- [ ] 3.1 Actualizar `AGENTS.md` y `README.md` explicando los disparadores, la configuración de `REVIEW_MODEL` y `REVIEW_API_KEY`, el significado de las etiquetas `review:*`, los límites del tier gratuito y la activación tras release a `main`.
- [ ] 3.2 Ejecutar `./scripts/post-edit-hook.sh` y verificar que la documentación es coherente.

## 4. Validación integral y archivo

- [ ] 4.1 Ejecutar `npm run check`, `npx @fission-ai/openspec@2.4.1 validate --all --strict` y `./scripts/post-edit-hook.sh` para comprobar la integridad del repositorio.
- [ ] 4.2 Archivar el change con `npx @fission-ai/openspec@2.4.1 archive issue-56-agente-revisor-propuestas --yes`.
- [ ] 4.3 Hacer commit, push y abrir la PR a `develop` enlazando la issue y el change archivado.
