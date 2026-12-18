# Tasks

## 1. Eliminar workflows obsoletos y scripts rotos

- [ ] 1.1 Eliminar `.github/workflows/opencode.yml` y verificar que el archivo ya no existe en el disco. Verificación: `test ! -e .github/workflows/opencode.yml`.
- [ ] 1.2 Eliminar `.github/scripts/validate-issue.mjs` (y el directorio `.github/scripts/` si queda vacío) y verificar que no quedan referencias en `.github`. Verificación: `test ! -e .github/scripts/validate-issue.mjs` y `grep -RIn 'validate-issue.mjs' .github`.

## 2. Endurecer el guard de actor en Agent dispatch

- [ ] 2.1 Actualizar `.github/workflows/agent-issue-dispatch.yml` añadiendo a la condición `if` del job que los disparadores `issue_comment` exijan `github.event.comment.author_association == 'OWNER' || 'MEMBER' || 'COLLABORATOR'`, conservando el chequeo de comentarios que empiezan por `/agent` o `/approve` y no bots. Verificación: revisión estática del YAML y sintaxis válida (`node -e "require('yaml').parse(require('fs').readFileSync('.github/workflows/agent-issue-dispatch.yml','utf8'))"`).
- [ ] 2.2 Verificar que ningún flujo no confiable active el job ni llegue al checkout sin la condición estricta. Verificación: comprobar que el `if` a nivel de job bloquea disparadores de terceros antes de asignar runner.

## 3. Actualizar la documentación y registrar la retirada

- [ ] 3.1 Actualizar `AGENTS.md` (sección de GitHub Actions) para documentar los comandos vigentes (`/agent`, `/approve`, `/review`), reflejar la retirada de `/opencode`, `/oc` y `validate-issue.mjs`, y detallar la política de seguridad y guards en workflows disparados por comentarios. Verificación: lectura de `AGENTS.md` y `git diff AGENTS.md`.
- [ ] 3.2 Actualizar `README.md` (sección de flujo de trabajo / automatización) con los comandos permitidos, la restricción de asociación `OWNER`/`MEMBER`/`COLLABORATOR`, la retirada de `/opencode`/`/oc` y la advertencia sobre futuros workflows. Verificación: lectura de `README.md` y `git diff README.md`.

## 4. Verificación y cierre del change

- [ ] 4.1 Ejecutar validación completa de OpenSpec y comprobaciones de código/tipo. Verificación: `npx @fission-ai/openspec@2.4.1 validate issue-50-secure-opencode-workflow --strict` y `./scripts/post-edit-hook.sh`.
- [ ] 4.2 Asegurar que todas las tareas están completadas, commitear los cambios y proceder al archivo del change y apertura de PR a `develop`. Verificación: change archivado en `openspec/changes/archive/issue-50-secure-opencode-workflow/`, rama lista y PR creada.
