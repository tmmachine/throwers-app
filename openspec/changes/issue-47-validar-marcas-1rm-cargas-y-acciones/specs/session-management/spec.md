# Spec: session-management

## MODIFIED Requirements

### Requirement: Guardado transaccional y verificación de pertenencia
- La actualización de una sesión SHALL ejecutarse en una única transacción SQLite y verificar pertenencia de sesión, bloques y atletas.
- La función `saveMaxes` SHALL comparar el valor nuevo con el existente para conservar `testedAt` si no cambia y rechazar valores inválidos.
- El sistema SHALL rechazar bloques con `loadMode = "percent"` sin 1RM del atleta y gestionar correctamente cargas sin peso externo (`weightKg = 0`).

#### Scenario: Bloque de otra sesión
- **WHEN** se envía un `id` de bloque de lanzamiento o fuerza que no pertenece a la sesión indicada
- **THEN** la acción rechaza el guardado y ni la sesión ni ninguno de sus bloques cambia

#### Scenario: Identificador de bloque duplicado
- **WHEN** la misma lista de bloques envía dos veces el mismo `id`
- **THEN** la acción rechaza el guardado con un error controlado sin escribir en la base de datos

#### Scenario: Error de integridad en bloque nuevo
- **WHEN** un bloque nuevo referencia un implemento o ejercicio inexistente y la escritura falla en la base de datos
- **THEN** se revierte la transacción completa, incluidos los cambios de metadatos y de otros bloques, y se muestra un mensaje controlado

#### Scenario: Validación antes de escribir
- **WHEN** el payload no pasa la validación Zod de sesión o de bloques
- **THEN** la acción devuelve el primer error legible y no abre escrituras en la base de datos

#### Scenario: Validación estricta en 1RM y bloques porcentuales
- **WHEN** se guardan marcas 1RM inválidas o bloques porcentuales sin 1RM del atleta
- **THEN** el servidor rechaza la operación sin alterar la base de datos y retorna un error controlado
