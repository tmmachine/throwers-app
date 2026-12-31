# Tasks

## 1. Implementación de la automatización de rebase en GitHub Actions

- [ ] 1.1 Modificar `.github/workflows/agent-dispatch.yml` para añadir un paso de rebase de la rama de la issue sobre `origin/develop` antes de ejecutar OpenCode en las fases `approve`, `implement` y `fix`, publicando con `--force-with-lease` y abortando limpiamente comentando en la issue si hay conflictos. Verificar que el flujo pasa en simulación o con validación estricta de workflows y sintaxis YAML.
- [ ] 1.2 Ejecutar `npm run check`, `npx @fission-ai/openspec@2.4.1 validate --all --strict` y `./scripts/post-edit-hook.sh` y verificar que todo pasa correctamente.

## 2. Documentación y Actualización de Guías

- [ ] 2.1 Actualizar `AGENTS.md` para reflejar el comportamiento del rebase automático antes de las fases no-plan del agente y la resolución manual en caso de conflictos. Verificar que el texto sea claro y coherente.
- [ ] 2.2 Actualizar `README.md` y `.agents/skills/openspec-github-workflow/SKILL.md` con los detalles sobre el rebase de ramas y la gestión de conflictos. Verificar con `./scripts/post-edit-hook.sh`.
- [ ] 2.3 Ejecutar `./scripts/post-edit-hook.sh` tras las ediciones de documentación y comprobar que pasa limpio.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
