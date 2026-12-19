# Spec Delta

## Purpose

Fijar Node 24 como versión oficial soportada del proyecto en el entorno local, CI y empaquetado.

## ADDED Requirements

### Requirement: Fijación de versión de Node 24
El proyecto SHALL declarar y exigir Node 24 mediante un archivo `.nvmrc` con el valor `24` y el campo `engines.node` en `package.json`, alineado con los workflows de CI que ya usan Node 24.

#### Scenario: Comprobación de versión de Node en el entorno
- **WHEN** se inspecciona el repositorio o se instala con una versión de Node distinta de 24
- **THEN** el sistema identifica Node 24 como la versión oficial soportada y falla o avisa con un mensaje claro
