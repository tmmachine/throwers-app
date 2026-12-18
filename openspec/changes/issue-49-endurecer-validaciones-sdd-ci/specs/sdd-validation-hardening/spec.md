# Spec Delta

## Purpose

Establece las reglas de validación estricta en CI/gate para requerir un change activo de OpenSpec y prohíbe modificaciones de código en fase plan, además de fijar el soporte formal de Node 24.

## ADDED Requirements

### Requirement: Gate de CI exige change activo y válido
El sistema de integración continua (CI) a través de `scripts/ci-spec-gate.mjs` y workflows asociados SHALL rechazar cualquier Pull Request de código que no contenga un change activo y no archivado en `openspec/changes/<change>/` con `proposal.md` y specs válidos, ignorando menciones en el cuerpo de la PR o cambios exclusivos en `archive/`.

#### Scenario: PR rechazada por falta de change activo
- **WHEN** una PR de código se abre sin un change activo en `openspec/changes/<change>/` (solo mención en texto o archivos en `archive/`)
- **THEN** el script de gate de CI falla e impide el merge o la validación

### Requirement: Restricción estricta de fase Plan en Dispatch
El workflow de dispatch agéntico SHALL prohibir y fallar si durante la fase `plan` se intenta modificar cualquier archivo de producción (`src/**`, `drizzle/**`, `package.json`, etc.) o se crea el archivo `tasks.md`.

#### Scenario: Dispatch en fase plan bloquea modificaciones de código
- **WHEN** un agente o proceso en fase `plan` intenta editar archivos de código de producción o `tasks.md`
- **THEN** el workflow de dispatch detecta la modificación y aborta con error

### Requirement: Validación estricta de formato Spec en Gitflow
El workflow de Gitflow (`gitflow.yml`) SHALL exigir de forma estricta la presencia de la referencia `Spec: #N` en el cuerpo de las Pull Requests de la rama `feature/*`.

#### Scenario: PR en feature branch sin formato Spec exacto
- **WHEN** se abre una PR de `feature/*` que no incluye exactamente `Spec: #N`
- **THEN** el workflow de Gitflow marca la validación como fallida

### Requirement: Fijación de versión de Node 24
El proyecto SHALL declarar y exigir Node 24 mediante un archivo `.nvmrc` y el campo `engines` en `package.json`.

#### Scenario: Comprobación de versión de Node en el entorno
- **WHEN** se inspecciona el repositorio o se ejecuta el setup con una versión incompatible
- **THEN** el sistema reconoce Node 24 como la versión oficial soportada
