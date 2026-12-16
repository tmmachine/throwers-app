# Spec Delta

## Purpose

Define los controles de seguridad, restricciones de actor y minimización de permisos para los workflows de automatización e integración continua de GitHub Actions.

## ADDED Requirements

### Requirement: Workflow execution requires trusted actor association
The system SHALL ensure that GitHub Actions workflows triggered by comments or events verify that the actor has a trusted association such as `OWNER`, `MEMBER`, or `COLLABORATOR` before granting write permissions or executing privileged actions.

#### Scenario: Untrusted actor comment does not execute privileged workflow
- **WHEN** un usuario con asociación distinta a `OWNER`, `MEMBER` o `COLLABORATOR` comenta en una issue o PR
- **THEN** el workflow de automatización rechaza la ejecución y no expone secretos ni privilegios de escritura
