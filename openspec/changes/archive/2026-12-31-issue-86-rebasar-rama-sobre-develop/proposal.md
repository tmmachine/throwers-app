# Proposal

**Issue:** #86 — https://github.com/tmmachine/throwers-app/issues/86

## Why

Las ramas `feature/issue-*` pueden quedarse atrás respecto a `develop` mientras esperan revisión o aprobación. Actualmente `Agent dispatch` hace checkout de la rama existente sin actualizarla, por lo que fases como `approve`, `implement` o `fix` trabajan sobre una base antigua y el PR posterior puede sufrir conflictos o perder cambios recientes ya integrados en `develop`.

## What Changes

- En `.github/workflows/agent-issue-dispatch.yml`, guardar la rama de la issue detectada durante el checkout existente y, antes de ejecutar OpenCode en las fases `approve`, `implement` y `fix`, rebasarla sobre `origin/develop` y publicarla con `git push --force-with-lease`.
- Si el rebase produce conflictos, abortar el rebase, comentar en la issue los archivos en conflicto, no modificar la rama remota y fallar la ejecución sin lanzar OpenCode.
- Mantener la fase `plan` sin rebase: el agente sigue partiendo de `develop` para crear la rama nueva. Si no existe rama para una fase no-plan, se conserva el comportamiento actual con aviso.
- Documentar el comportamiento en `AGENTS.md`, `README.md` y `.agents/skills/openspec-github-workflow/SKILL.md`, incluyendo cómo resolver manualmente un conflicto de rebase.

## Capabilities

### New Capabilities

- (ninguna)

### Modified Capabilities

- `development-workflow`: añade el requisito de rebasar la rama de la issue sobre `develop` antes de ejecutar fases no-plan de `Agent dispatch`, con publicación `--force-with-lease` y parada segura ante conflictos.

## Out of Scope

- Resolver conflictos de rebase automáticamente con IA o estrategias de merge.
- Cambiar las reglas de Gitflow, la aprobación humana o las fases existentes del dispatch.
- Rebasear ramas `dependabot/*`, `release/*` o `hotfix/*`.
- Crear ramas nuevas cuando una fase no-plan se ejecuta sobre una issue sin rama existente.

## Impact

- `.github/workflows/agent-issue-dispatch.yml`: nuevo paso de rebase y salida con la rama detectada en el checkout.
- `AGENTS.md`, `README.md` y `.agents/skills/openspec-github-workflow/SKILL.md`: documentación del flujo.
- `openspec/specs/development-workflow/spec.md`: requisito nuevo de sincronización de rama con `develop`.
- Sin cambios en `src/**`, `drizzle/**`, `public/**`, dependencias ni base de datos.
