# data-validation-and-safety Specification

## Purpose

Define y garantiza la validación estricta de entradas mediante Zod, la verificación de pertenencia de datos entre atletas y recursos, la preservación de fechas de test en marcas 1RM, la exigencia de 1RM para bloques porcentuales y la correcta presentación de cargas externas nulas o cero.

## Requirements

### Requirement: Validación estricta de Server Actions con Zod
Todas las Server Actions de datos existentes (`createAthlete`, `createSession`, `updateSession`, `saveMaxes`, `saveReadiness`, `addNiggle`, `resolveNiggle`, `markSessionCompleted`, `deleteSession`) SHALL validar la entrada en servidor con Zod (rangos, enums, fechas e identificadores) manteniendo la comprobación de sesión válida de `user-auth`, y SHALL rechazar datos inválidos con un error controlado en español sin modificar la base de datos.

#### Scenario: Entrada inválida en Server Action
- **WHEN** se invoca una Server Action de formulario con un valor fuera de rango, un enum no permitido, una fecha inválida o un identificador mal formado
- **THEN** la acción devuelve un error controlado sin escribir en la base de datos ni provocar un error 500

#### Scenario: UI muestra errores de validación
- **WHEN** una Server Action devuelve un error de validación
- **THEN** la interfaz muestra el mensaje correspondiente sin romper el flujo móvil

### Requirement: Verificación de pertenencia atleta-datos
Las Server Actions SHALL verificar la existencia y pertenencia de sesiones, marcas, check-ins y molestias al `athleteId` indicado antes de leer o modificar datos, y SHALL rechazar referencias ajenas con un error controlado sin revelar datos de otro atleta.

#### Scenario: Sesión o marca de otro atleta
- **WHEN** se envía el identificador de una sesión o marca que existe pero pertenece a otro `athleteId`
- **THEN** la acción rechaza la operación sin modificar datos ni revelar información del otro atleta

### Requirement: Actualización de marcas 1RM sin reescritura innecesaria
`saveMaxes` SHALL actualizar únicamente las marcas cuyo valor numérico cambia y SHALL conservar `testedAt` en las marcas no modificadas. Un valor vacío SHALL mantener el comportamiento de borrado de la marca; los valores menores o iguales a 0, no numéricos o fuera de rango SHALL rechazarse con un error controlado y sin cambios parciales.

#### Scenario: Marca sin cambios conserva testedAt
- **WHEN** se guardan marcas 1RM y una de ellas mantiene exactamente su valor numérico anterior
- **THEN** esa marca conserva su `testedAt` anterior y solo cambian las marcas cuyo valor se modificó

#### Scenario: Marca 1RM inválida
- **WHEN** se envía un valor 1RM menor o igual a 0 o no numérico
- **THEN** la acción devuelve un error controlado y no deja cambios parciales en las marcas

### Requirement: Bloques porcentuales requieren 1RM disponible
El servidor SHALL rechazar la creación o edición de bloques con `loadMode = "percent"` si el atleta no tiene una 1RM registrada para ese ejercicio, impidiendo que persista un bloque porcentual con `weightKg = null`. La UI SHALL impedir enviar esos bloques con un aviso claro.

#### Scenario: Bloque porcentual sin 1RM
- **WHEN** se intenta crear o editar un bloque de fuerza en modo `percent` para un ejercicio sin 1RM del atleta
- **THEN** el servidor rechaza el guardado con un error claro y la UI lo impide antes de enviar

### Requirement: Visualización de cargas sin peso externo
Los bloques en modo `kg` con `weightKg = 0` SHALL mostrarse como "Sin carga externa", con tonelaje 0 y sin mostrar "1RM estimado: 0 kg". El esquema solo admite los modos `kg` y `percent`; no existe un modo `bodyweight`.

#### Scenario: Bloque sin carga externa
- **WHEN** se muestra el detalle de una sesión con un bloque de fuerza en modo `kg` cuyo `weightKg` es 0
- **THEN** la interfaz muestra "Sin carga externa", tonelaje 0 y no muestra una estimación de 1RM de 0 kg
