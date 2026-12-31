# Spec Delta

## Purpose

Actualiza la sincronización de la rama de la issue sobre `develop` antes de ejecutar fases no-plan de `Agent dispatch` para intentar resolver conflictos de rebase con OpenCode bajo validaciones estrictas.

## MODIFIED Requirements

### Requirement: Rebase de la rama de la issue sobre develop antes de fases no-plan
El sistema SHALL rebasar la rama `feature/issue-<n>-*` o `fix/issue-<n>-*` sobre `origin/develop` antes de ejecutar OpenCode en las fases `approve`, `implement` y `fix`, y MUST publicarla con `--force-with-lease`. Si hay conflictos, SHALL intentar resolverlos con OpenCode según el requisito de resolución automática. En la fase `plan` MUST NOT rebasarse ninguna rama.

#### Scenario: Rama existente desactualizada
- **WHEN** un maintainer lanza una fase `approve`, `implement` o `fix` sobre una issue con rama existente atrasada respecto a `develop` sin conflictos
- **THEN** el workflow rebasa la rama sobre `origin/develop`, actualiza la rama remota con `--force-with-lease` y ejecuta el agente sobre la rama actualizada

#### Scenario: Rama ya actualizada
- **WHEN** la rama de la issue ya contiene todos los commits de `develop`
- **THEN** el rebase no introduce cambios y el agente se ejecuta con normalidad sobre la rama

#### Scenario: Conflicto de rebase
- **WHEN** el rebase de la rama sobre `origin/develop` produce conflictos
- **THEN** el workflow no publica la rama ni inicia la fase hasta que el intento de resolución automática y sus validaciones terminen correctamente

#### Scenario: Fase plan
- **WHEN** se ejecuta la fase `plan` en una issue
- **THEN** el workflow no rebasa ninguna rama existente y el agente crea la rama nueva desde `develop`

#### Scenario: Sin rama existente en fase no-plan
- **WHEN** se ejecuta una fase `approve`, `implement` o `fix` en una issue sin rama `feature/` o `fix/` asociada
- **THEN** no se ejecuta ningún rebase y se mantiene el aviso actual para que el agente cree la rama

## ADDED Requirements

### Requirement: Resolución automática de conflictos de rebase con OpenCode
El sistema SHALL intentar resolver los conflictos de rebase con OpenCode sobre la rama local antes de publicar. La resolución MUST completar el rebase sin archivos en conflicto ni árbol sucio. El agente de resolución MUST NOT recibir `AGENT_PAT`, `GH_TOKEN` ni secretos de implementación y MUST NOT hacer push ni comentar en la issue.

#### Scenario: Aislamiento del agente de resolución
- **WHEN** se ejecuta la resolución automática de conflictos
- **THEN** el paso de OpenCode de resolución no recibe `AGENT_PAT`, `GH_TOKEN` ni secretos de implementación, no hace push y no comenta en la issue; la publicación y el comentario los realizan pasos posteriores del workflow tras superar las validaciones

### Requirement: Validaciones y rollback de la resolución de conflictos
La resolución MUST superar `POST_EDIT_MODE=ci ./scripts/post-edit-hook.sh`, `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`. Si la resolución o una validación falla, el sistema MUST restaurar la rama local, no modificar la rama remota, comentar en la issue y detener la ejecución antes de la fase.

#### Scenario: Resolución válida
- **WHEN** OpenCode completa el rebase sin conflictos y pasan el hook, `npm run check` y la validación OpenSpec
- **THEN** el workflow publica la rama con `--force-with-lease`, comenta los archivos en conflicto y un resumen de la resolución en la issue, y ejecuta la fase solicitada

#### Scenario: Resolución fallida o validación fallida
- **WHEN** OpenCode no completa el rebase o alguna validación obligatoria falla
- **THEN** el workflow aborta el rebase o restaura la rama local a su SHA previo, no modifica la rama remota, comenta el motivo y los archivos afectados en la issue, y no ejecuta la fase solicitada
