# Spec Delta

## Purpose

Define la actualización automática de la rama de una issue sobre `develop` antes de ejecutar fases no-plan de `Agent dispatch`.

## ADDED Requirements

### Requirement: Rebase de la rama de la issue sobre develop antes de fases no-plan
El sistema SHALL rebasar la rama `feature/issue-<n>-*` o `fix/issue-<n>-*` existente sobre `origin/develop` antes de ejecutar OpenCode en las fases `approve`, `implement` y `fix` de `Agent dispatch`. El rebase MUST publicarse en la rama remota con `--force-with-lease` antes de iniciar el agente. En la fase `plan` MUST NOT rebasarse ninguna rama existente.

#### Scenario: Rama existente desactualizada
- **WHEN** un maintainer lanza una fase `approve`, `implement` o `fix` sobre una issue con rama existente atrasada respecto a `develop`
- **THEN** el workflow rebasa la rama sobre `origin/develop`, actualiza la rama remota con `--force-with-lease` y ejecuta el agente sobre la rama actualizada

#### Scenario: Rama ya actualizada
- **WHEN** la rama de la issue ya contiene todos los commits de `develop`
- **THEN** el rebase no introduce cambios y el agente se ejecuta con normalidad sobre la rama

#### Scenario: Conflicto de rebase
- **WHEN** el rebase de la rama sobre `origin/develop` produce conflictos
- **THEN** el workflow aborta el rebase, comenta el motivo y los archivos en conflicto en la issue, no modifica la rama remota y no ejecuta OpenCode en esa fase

#### Scenario: Fase plan
- **WHEN** se ejecuta la fase `plan` en una issue
- **THEN** el workflow no rebasa ninguna rama existente y el agente crea la rama nueva desde `develop`

#### Scenario: Sin rama existente en fase no-plan
- **WHEN** se ejecuta una fase `approve`, `implement` o `fix` en una issue sin rama `feature/` o `fix/` asociada
- **THEN** no se ejecuta ningún rebase y se mantiene el aviso actual para que el agente cree la rama
