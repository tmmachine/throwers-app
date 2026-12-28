# Spec Delta

## Purpose

Establece las reglas de validación estricta en CI/gate para requerir un change real de OpenSpec y prohíbe modificaciones de código en fase plan.

## ADDED Requirements

### Requirement: Gate de CI exige un change real
El gate de CI (`scripts/ci-spec-gate.mjs` y `ci-openspec.yml`) SHALL rechazar cualquier PR de código sin un change activo válido en `openspec/changes/<change>/` con `proposal.md` y al menos un `specs/**/spec.md`, o un change archivado completo en la misma PR con la spec principal actualizada. Las menciones en el cuerpo de la PR SHALL considerarse insuficientes. La etiqueta `spec:skip` SHALL seguir aceptándose como excepción para cambios sin comportamiento observable.

#### Scenario: PR rechazada por falta de change real
- **WHEN** una PR de código se abre sin un change activo válido ni un change archivado completo en la misma PR (solo mención en texto o archivos incompletos en `archive/`)
- **THEN** el script de gate de CI falla e impide el merge o la validación

#### Scenario: Change activo sin specs
- **WHEN** una PR de código referencia un `openspec/changes/<change>/proposal.md` pero no incluye ningún `specs/**/spec.md`
- **THEN** el gate de CI falla e impide el merge o la validación

#### Scenario: Excepción justificada con spec:skip
- **WHEN** una PR de código sin change activo lleva la etiqueta `spec:skip` y el cambio no afecta comportamiento observable
- **THEN** el gate acepta la excepción

### Requirement: Change archivado en la misma PR
El gate de CI SHALL aceptar un change archivado en `openspec/changes/archive/<fecha>-issue-<num>-*/` cuando la PR incluya `proposal.md`, `design.md`, `specs/**/spec.md` y `tasks.md` junto con cambios en `openspec/specs/`. Los cambios solo en `archive/` sin actualizar la spec principal o con el conjunto de artefactos incompleto SHALL rechazarse.

#### Scenario: Change archivado en la misma PR con spec principal actualizada
- **WHEN** una PR de código incluye un change completo archivado en `openspec/changes/archive/<fecha>-issue-<num>-*/` y actualiza `openspec/specs/`
- **THEN** el gate de CI acepta el change y permite continuar la validación

#### Scenario: Change archivado incompleto o sin spec principal
- **WHEN** una PR de código solo modifica archivos en `openspec/changes/archive/` sin actualizar `openspec/specs/` o sin el conjunto completo de artefactos del change
- **THEN** el gate de CI falla e impide el merge o la validación

### Requirement: Restricción estricta de fase Plan en Dispatch
El workflow de dispatch agéntico (`agent-issue-dispatch.yml`) SHALL prohibir y fallar si durante la fase `plan` se modifica cualquier archivo de producción (`src/**`, `drizzle/**`, `public/**`, `package.json`, `package-lock.json`, `next.config.*`, `tsconfig.json`, `drizzle.config.*`, `eslint.config.*`) o se crea `tasks.md`.

#### Scenario: Dispatch en fase plan bloquea modificaciones de código
- **WHEN** un agente o proceso en fase `plan` intenta editar archivos de código de producción o `tasks.md`
- **THEN** el workflow de dispatch detecta la modificación y aborta con error

### Requirement: Validación estricta de formato Spec en Gitflow
El workflow de Gitflow (`gitflow.yml`) SHALL exigir en el cuerpo de las Pull Requests de la rama `feature/*` la referencia exacta `Spec: #<num>` (por ejemplo `Spec: #49`) y SHALL rechazar referencias alternativas como `Refs: #N`, `Closes: #N` o `Fixes: #N` usadas como única referencia.

#### Scenario: PR en feature branch sin formato Spec exacto
- **WHEN** se abre una PR de `feature/*` que no incluye exactamente `Spec: #<num>`
- **THEN** el workflow de Gitflow marca la validación como fallida
