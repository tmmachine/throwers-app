# readme-troubleshooting Specification

## Purpose

Documentar de forma clara y accesible en el README los problemas comunes del flujo de desarrollo y su resolución.

## Requirements

### Requirement: Documentación de solución de problemas en el README
El README del repositorio SHALL incluir una sección dedicada a la solución de problemas que cubra errores comunes en validación de OpenSpec, hook post-edición, autenticación con GitHub CLI y restricciones del token de GitHub Actions.

#### Scenario: Visualización de problemas comunes
- **WHEN** un desarrollador consulta el README del proyecto
- **THEN** encuentra una sección de Solución de problemas con instrucciones claras para cada incidencia común

#### Scenario: Resolución de errores de OpenSpec
- **WHEN** un comando de `openspec validate` falla debido a discrepancias en specs o descripciones
- **THEN** el README indica cómo corregir el error ejecutando la validación estricta y revisando los requisitos del change

#### Scenario: Resolución de fallos en el hook post-edición
- **WHEN** el hook post-edición falla por errores de linter o typecheck
- **THEN** el README explica que se deben corregir los errores de TypeScript o ESLint antes de continuar

#### Scenario: Resolución de problemas de autenticación de gh
- **WHEN** el comando `gh` falla por falta de autenticación o permisos
- **THEN** el README recuerda verificar el estado con `gh auth status`

#### Scenario: Resolución del problema de GITHUB_TOKEN en PRs del agente
- **WHEN** una PR abierta por un workflow no dispara los checks automáticos debido a la restricción de recursividad de GITHUB_TOKEN
- **THEN** el README documenta el uso de `AGENT_PAT` o la solución manual de relanzar el workflow con `gh workflow run`
