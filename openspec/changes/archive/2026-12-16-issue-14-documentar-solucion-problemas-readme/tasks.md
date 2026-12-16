# Tasks

## 1. Documentación de solución de problemas en el README

- [ ] 1.1 Añadir la sección "Solución de problemas" al README.md cubriendo los fallos de `openspec validate`, hook post-edición, permisos de `gh` y limitación de `GITHUB_TOKEN`, verificando su visualización correcta en Markdown.
- [ ] 1.2 Ejecutar `./scripts/post-edit-hook.sh` y `npx @fission-ai/openspec@2.4.1 validate issue-14-documentar-solucion-problemas-readme --strict` para comprobar la coherencia de los cambios.

## Workflow follow-up

- Archivar el change usando `npx @fission-ai/openspec@2.4.1 archive issue-14-documentar-solucion-problemas-readme --yes`.
- Abrir la PR a `develop` y comentar en la issue #14.
