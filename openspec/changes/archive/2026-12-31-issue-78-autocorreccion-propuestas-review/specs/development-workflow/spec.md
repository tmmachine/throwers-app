# Spec Delta

## MODIFIED Requirements

### Requirement: Issue dispatch is restricted to trusted actors

El sistema SHALL ejecutar el agente headless solo para labels `agent:plan`/`agent:implement`/`status:approved`/`review:changes-requested` o comentarios `/agent`, `/agent fix` y `/approve` de personas con asociación `OWNER`, `MEMBER` o `COLLABORATOR`. La etiqueta `review:changes-requested` y el comando `/agent fix` SHALL ejecutar la fase `fix` sobre la propuesta existente sin aprobar ni implementar.

#### Scenario: Comando de maintainer
- **WHEN** un maintainer comenta `/agent`, `/agent fix` o `/approve` en una issue
- **THEN** el workflow ejecuta OpenCode en modo headless en la fase correspondiente y responde en el hilo de la issue

#### Scenario: Corrección manual de propuesta
- **WHEN** un maintainer comenta `/agent fix` en una issue con propuesta existente y última revisión `Spec Review` con veredicto `CAMBIOS`
- **THEN** el agente actualiza solo los artefactos de planificación y el workflow valida, publica la propuesta y mantiene `status:awaiting-approval` sin crear `tasks.md`

#### Scenario: Etiqueta review:changes-requested de maintainer
- **WHEN** un maintainer añade la etiqueta `review:changes-requested` a una issue abierta con veredicto `CAMBIOS` y `status:awaiting-approval`
- **THEN** `Agent dispatch` ejecuta la fase `fix` con las mismas comprobaciones de alcance y validación

#### Scenario: Comando de usuario no confiable
- **WHEN** un usuario sin asociación de confianza comenta `/agent` o `/agent fix`
- **THEN** el workflow no ejecuta el agente y registra el motivo
