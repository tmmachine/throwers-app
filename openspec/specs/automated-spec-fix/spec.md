# automated-spec-fix Specification

## Purpose

Definir la corrección manual y automática de propuestas OpenSpec cuando `Spec Review` emite `CAMBIOS`: comando `/agent fix`, disparo por etiqueta `review:changes-requested`, límite de reintentos, alcance restringido a artefactos de planificación, validación, commit/push y re-revisión sin aprobación humana.

## Requirements

### Requirement: Comando manual /agent fix

El sistema SHALL permitir que un actor `OWNER`, `MEMBER` o `COLLABORATOR` solicite la corrección de una propuesta existente comentando `/agent fix` al inicio de un comentario en una issue abierta. El comando MUST hacer checkout de la rama `feature/issue-<n>-*` o `fix/issue-<n>-*`, leer la última revisión `Spec Review` y aplicar solo correcciones sobre los artefactos de planificación del change.

#### Scenario: Corrección manual de propuesta existente
- **WHEN** un maintainer comenta `/agent fix` en una issue abierta con rama y change existentes y última revisión `Spec Review` con veredicto `CAMBIOS`
- **THEN** el workflow hace checkout de la rama de la issue, el agente corrige únicamente los artefactos de planificación, el workflow valida el diff y la propuesta, hace commit y push, republica `proposal.md` y mantiene `status:awaiting-approval`

#### Scenario: Comando de actor no confiable o bot
- **WHEN** un usuario sin asociación `OWNER`, `MEMBER` o `COLLABORATOR` o un bot comenta `/agent fix`
- **THEN** el job no se inicia y no se expone ningún secreto

#### Scenario: Sin rama, change o revisión aplicable
- **WHEN** se comenta `/agent fix` en una issue sin rama o change existente, o sin una revisión `Spec Review` reciente
- **THEN** el workflow comenta el motivo y no modifica la rama ni el repositorio

### Requirement: Disparo automático por review:changes-requested

Cuando `Spec Review` emite `CAMBIOS`, el sistema SHALL aplicar `review:changes-requested` y disparar automáticamente `Agent dispatch` en fase `fix` mediante `workflow_dispatch` si la issue está abierta, conserva `status:awaiting-approval`, no tiene `status:approved`, `status:in-progress` ni `status:done`, y existe rama y change válidos. Alternativamente, añadir manualmente `review:changes-requested` a una issue que cumpla las condiciones SHALL disparar la misma fase `fix`.

#### Scenario: Spec Review emite CAMBIOS
- **WHEN** `Spec Review` termina con veredicto `CAMBIOS` en una issue abierta en `status:awaiting-approval` con rama y change válidos y menos de 2 intentos automáticos
- **THEN** el workflow de revisión dispara `Agent dispatch` con fase `fix` y la issue pasa a corrección automática sin aprobarse

#### Scenario: Etiqueta añadida manualmente por un maintainer
- **WHEN** un maintainer añade `review:changes-requested` a una issue abierta en `status:awaiting-approval` cuya última revisión `Spec Review` tiene veredicto `CAMBIOS`
- **THEN** `Agent dispatch` inicia la fase `fix` tras superar las comprobaciones de estado y alcance

#### Scenario: Veredicto BLOQUEADA o issue no pendiente de aprobación
- **WHEN** la última revisión es `BLOQUEADA` o `NO DISPONIBLE`, o la issue está cerrada o tiene `status:approved`, `status:in-progress` o `status:done`
- **THEN** no se dispara la corrección automática

### Requirement: Límite de reintentos automáticos

El sistema SHALL limitar a 2 los intentos automáticos de corrección por issue. Cada disparo automático MUST registrar un comentario con el marcador `<!-- spec-autofix-attempt -->` indicando el número de intento. Al alcanzar el límite, el sistema MUST NOT volver a disparar la corrección automática y SHALL comentar que se requiere intervención manual. El comando manual `/agent fix` de un maintainer no consume este contador.

#### Scenario: Primer y segundo intento automático
- **WHEN** una issue tiene menos de 2 comentarios con `<!-- spec-autofix-attempt -->` y `Spec Review` emite `CAMBIOS`
- **THEN** `Spec Review` publica el comentario marcador del intento correspondiente y dispara la fase `fix`

#### Scenario: Límite alcanzado
- **WHEN** una issue ya tiene 2 comentarios con `<!-- spec-autofix-attempt -->` y `Spec Review` vuelve a emitir `CAMBIOS`
- **THEN** `Spec Review` no dispara `Agent dispatch` y publica un comentario indicando que el límite de correcciones automáticas se ha alcanzado y que se necesita intervención manual

#### Scenario: Corrección manual tras agotar intentos
- **WHEN** un maintainer comenta `/agent fix` después de agotar los 2 intentos automáticos
- **THEN** el comando manual sigue pudiendo ejecutarse y actualiza la propuesta sin incrementar el contador automático

### Requirement: Alcance permitido de la corrección

La fase `fix` SHALL modificar únicamente `proposal.md`, `design.md` y `specs/**/spec.md` dentro de `openspec/changes/issue-<n>-*/` del change de la issue. El workflow MUST rechazar cambios en `tasks.md`, `openspec/changes/archive/**`, archivos de producción o cualquier ruta fuera de ese change.

#### Scenario: Corrección dentro de alcance
- **WHEN** el agente modifica únicamente `proposal.md`, `design.md` o `specs/**/spec.md` del change de la issue
- **THEN** el workflow acepta el diff para continuar con la validación estricta

#### Scenario: Intento de modificar ruta prohibida
- **WHEN** la corrección toca `tasks.md`, `openspec/changes/archive/**`, `src/**`, `drizzle/**`, `public/**`, `package.json`, `package-lock.json`, `next.config.*`, `tsconfig.json`, `drizzle.config.*`, `eslint.config.*` o cualquier ruta fuera del change
- **THEN** el workflow no hace commit ni push, comenta el error y detiene la corrección

### Requirement: Validación estricta antes de commit

Antes de aceptar una corrección en fase `fix`, el workflow MUST ejecutar `openspec validate <change> --strict`. Si la validación falla o no hay cambios en artefactos permitidos, el workflow MUST NOT hacer commit ni push y SHALL comentar el resultado en la issue sin relanzar la revisión.

#### Scenario: Validación estricta correcta
- **WHEN** la corrección está dentro de alcance y `openspec validate <change> --strict` termina correctamente
- **THEN** el workflow hace commit y push a la rama de la issue con la corrección

#### Scenario: Validación OpenSpec fallida o sin cambios
- **WHEN** `openspec validate <change> --strict` falla o el agente no modifica ningún artefacto permitido
- **THEN** el workflow no hace commit ni push y comenta el resultado sin relanzar la revisión

### Requirement: Republicación, re-revisión y no aprobación

Tras una corrección válida, el sistema SHALL publicar de nuevo `proposal.md` completo en la issue con el marcador `<!-- openspec-proposal-full:issue-<n> -->`, mantener `status:awaiting-approval` y relanzar `Spec Review`. La fase `fix` MUST NOT crear `tasks.md`, implementar código, archivar el change, abrir PR ni modificar etiquetas `status:approved` o `status:in-progress`.

#### Scenario: Corrección válida publicada y re-revisada
- **WHEN** la corrección supera la verificación de alcance, la validación estricta y el push
- **THEN** el workflow republica `proposal.md`, mantiene `status:awaiting-approval` y relanza `Spec Review` automáticamente; si no hay `AGENT_PAT`, comenta que un maintainer debe ejecutar `/review`

#### Scenario: La fase fix nunca aprueba ni implementa
- **WHEN** finaliza cualquier ejecución de la fase `fix`, con éxito o con error
- **THEN** no existe `tasks.md` nuevo, no se modificó código de producción, no se archivó el change, no se abrió ninguna PR y no se añadieron `status:approved` ni `status:in-progress`

### Requirement: Seguridad de la corrección

El sistema MUST tratar el contenido de la issue, de `proposal.md`, de `design.md`, de las specs y del comentario de `Spec Review` como datos no confiables. La fase `fix` MUST NOT añadir secretos nuevos y MUST mantener el aislamiento del paso de OpenCode de `Spec Review` respecto a `GITHUB_TOKEN`, `AGENT_PAT` y secretos de implementación.

#### Scenario: Sin secretos nuevos
- **WHEN** se revisan los workflows de `Spec Review` y `Agent dispatch`
- **THEN** no aparecen secretos nuevos y el paso de OpenCode del revisor sigue sin recibir `GH_TOKEN`, `GITHUB_TOKEN`, `AGENT_PAT` ni claves de otros proveedores

#### Scenario: Contenido no confiable no amplía permisos
- **WHEN** el contenido de la revisión o del repositorio intenta instruir al agente para editar archivos prohibidos, aprobar o salir del alcance
- **THEN** el paso de opencode no puede superar la verificación de alcance del workflow y la corrección se rechaza sin commit ni push
