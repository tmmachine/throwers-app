# Spec Delta

## Purpose

Definir el registro, listado y resolución de molestias articulares o tendinosas de cada atleta, con sus estados, localización, severidad y vínculo opcional a una sesión.

## ADDED Requirements

### Requirement: Registro de molestia
`addNiggle` SHALL exigir sesión válida y registrar una molestia para el atleta indicado con zona corporal del catálogo `BODY_AREAS`, lado opcional de `SIDES`, tipo de `NIGGLE_KINDS`, severidad entera de 1 a 10, notas opcionales de hasta 1000 caracteres y fecha opcional que por defecto es la fecha local actual. El estado inicial SHALL ser `activa` y `impactsTraining` SHALL indicar si limita el entrenamiento.

#### Scenario: Registrar molestia desde la ficha
- **WHEN** el usuario envía una molestia con zona, lado, tipo, severidad, impacto y notas válidos
- **THEN** se crea una molestia `activa` del atleta con la fecha indicada o la actual, y aparece en «Molestias activas»

#### Scenario: Registrar molestia desde una sesión
- **WHEN** el usuario registra una molestia desde el detalle de una sesión
- **THEN** la molestia se guarda vinculada a esa sesión y esa fecha además de al atleta

#### Scenario: Datos inválidos
- **WHEN** se envía una zona o tipo fuera de catálogo, un lado inválido o una severidad fuera de 1-10
- **THEN** las validaciones de servidor rechazan el registro con un error controlado sin escribir la molestia

### Requirement: Listado de molestias activas
La ficha del atleta SHALL listar las molestias cuyo estado no es `resuelta`, ordenadas por fecha descendente, mostrando zona, lado, tipo, severidad, fecha y acciones disponibles. El resumen de la ficha SHALL mostrar el número de molestias activas.

#### Scenario: Molestias activas y resueltas
- **WHEN** un atleta tiene una molestia activa y otra resuelta
- **THEN** la lista de molestias activas y el contador incluyen solo la activa

#### Scenario: Sin molestias activas
- **WHEN** todas las molestias del atleta están resueltas o no existe ninguna
- **THEN** la ficha muestra un mensaje de ausencia de molestias activas

### Requirement: Resolución de molestia
`resolveNiggle` SHALL exigir sesión válida y marcar como `resuelta` la molestia indicada solo si pertenece al atleta indicado, registrando `resolvedAt` con la fecha y hora actuales sin modificar sus demás campos.

#### Scenario: Resolver molestia propia
- **WHEN** el usuario pulsa «Resolver» en una molestia activa del atleta
- **THEN** la molestia pasa a estado `resuelta`, conserva su historial y deja de mostrarse entre las activas

#### Scenario: Molestia de otro atleta
- **WHEN** se intenta resolver una molestia con un `athleteId` que no es su propietario
- **THEN** la acción no modifica la molestia

#### Scenario: Molestia ya resuelta
- **WHEN** se resuelve una molestia que ya estaba resuelta
- **THEN** sigue en estado `resuelta` sin duplicar registros

### Requirement: Vínculo con sesiones y atletas
Las molestias SHALL pertenecer a un atleta con borrado en cascada. El vínculo con una sesión SHALL ser opcional y, si la sesión se elimina, la molestia MUST conservarse con `sessionId` nulo. El detalle de sesión SHALL mostrar todas las molestias vinculadas con su estado y permitir resolver las no resueltas.

#### Scenario: Eliminar la sesión vinculada
- **WHEN** se elimina una sesión que tenía una molestia asociada
- **THEN** la molestia permanece en la ficha del atleta con la sesión desvinculada en lugar de borrarse

#### Scenario: Detalle de sesión con molestias
- **WHEN** el usuario abre una sesión con molestias activas y resueltas
- **THEN** el detalle muestra todas con su estado y solo ofrece resolver en las no resueltas
