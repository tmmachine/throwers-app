# development-workflow Specification

## Purpose

Define cómo se planifica, aprueba, implementa y verifica un cambio antes de tocar código de producción, manteniendo GitHub Issues y OpenSpec como fuentes de verdad conectadas.

## Requirements

### Requirement: Issue intake creates an OpenSpec change

El sistema SHALL convertir una issue abierta con la etiqueta `agent:plan` o `spec` en una rama `feature/issue-<numero>-<slug>` y un change de OpenSpec con `proposal.md`, `specs/` y `design.md`.

#### Scenario: Issue apta para planificación
- **WHEN** un maintainer aplica `agent:plan` a una issue abierta
- **THEN** el agente crea la rama desde `develop`, genera el change en `openspec/changes/` y comenta el resumen en la issue

#### Scenario: Issue sin información suficiente
- **WHEN** la issue no describe objetivo, criterios de aceptación o restricciones
- **THEN** el agente no crea el change y pide la información que falta en la issue

### Requirement: Implementation requires an approved change

El sistema SHALL impedir que se modifique código de producción sin un change aprobado en `openspec/changes/<change>/` con `proposal.md`, `specs/`, `design.md` y `tasks.md`.

#### Scenario: Change pendiente de aprobación
- **WHEN** el change existe pero la issue sigue en `status:awaiting-approval`
- **THEN** el agente no implementa tareas ni modifica `src/`, `drizzle/` o `package.json`

#### Scenario: Aprobación explícita
- **WHEN** un maintainer comenta `/approve` o aplica `status:approved`
- **THEN** el agente genera `tasks.md` y puede iniciar la implementación

### Requirement: Tasks drive delegated implementation

El sistema SHALL descomponer la implementación en tareas atómicas verificables y delegar cada bloque independiente a un subagente con solo `design.md` y la tarea actual.

#### Scenario: Ejecución de un bloque
- **WHEN** un bloque de `tasks.md` no tiene dependencias pendientes
- **THEN** el subagente implementa solo ese bloque, ejecuta la verificación indicada y devuelve el diff para revisión

#### Scenario: Revisión contra la spec
- **WHEN** un bloque termina
- **THEN** un subagente revisor contrasta el diff con los criterios de `specs/` y reporta hallazgos antes de marcar la tarea como completada

### Requirement: Post-edit verification runs automatically

El sistema SHALL ejecutar ESLint sobre los archivos cambiados y `tsc --noEmit` después de cada edición de código, y SHALL devolver el error al agente si la verificación falla.

#### Scenario: Edición válida
- **WHEN** el agente edita un archivo TypeScript y no hay errores
- **THEN** el hook termina con código 0 y la tarea puede continuar

#### Scenario: Edición inválida
- **WHEN** una edición introduce un error de lint o de tipos
- **THEN** el hook termina con código distinto de 0 y el agente recibe el mensaje de error en el resultado de la herramienta

### Requirement: CI gates code changes on OpenSpec

El sistema SHALL validar `openspec validate --all --strict` y SHALL bloquear una pull request que cambie código de aplicación sin un change de OpenSpec asociado, salvo que lleve la etiqueta `spec:skip`.

#### Scenario: PR con change
- **WHEN** una PR modifica `src/` y añade o actualiza `openspec/changes/**`
- **THEN** el gate de CI pasa y publica el resumen en la PR

#### Scenario: PR sin change
- **WHEN** una PR modifica `src/` sin tocar `openspec/changes/**` ni referenciar un change
- **THEN** el gate falla con un mensaje que explica cómo crear el change

#### Scenario: Excepción justificada
- **WHEN** una PR de código lleva la etiqueta `spec:skip`
- **THEN** el gate no bloquea y deja constancia de la excepción en el comentario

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
