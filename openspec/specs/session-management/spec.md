# session-management Specification

## Purpose

Definir el comportamiento de la edición de sesiones existentes: metadatos, bloques de lanzamiento y fuerza con orden e integridad, guardado transaccional con verificación de pertenencia, finalización sin pérdida de datos y recálculo de métricas definitivas de la sesión.

## Requirements

### Requirement: Edición de metadatos de sesión
El sistema SHALL permitir iniciar la edición de una sesión existente desde su página de detalle y actualizar su fecha, tipo, fase, semana, ubicación, foco y notas mediante un formulario usable en móvil y coherente con el tema oscuro. La acción de actualización MUST validar los datos en servidor con Zod, MUST comprobar que la sesión pertenece al `athleteId` indicado y MUST conservar `athleteId`, `status` y `createdAt` de la sesión.

#### Scenario: Actualizar metadatos válidos
- **WHEN** el usuario abre la edición de una sesión existente, modifica fecha, tipo, fase, semana, ubicación, foco y notas y guarda
- **THEN** la sesión conserva su `id` y su estado mientras los metadatos actualizados se muestran en el detalle

#### Scenario: Datos de sesión inválidos
- **WHEN** se envía una actualización con un tipo fuera del catálogo, una semana fuera de rango o un texto que supera la longitud permitida
- **THEN** la acción devuelve un mensaje de error controlado y no modifica la sesión ni sus bloques

#### Scenario: Fecha inválida
- **WHEN** se envía una fecha que no cumple el formato o la fecha real aceptada por la validación de servidor
- **THEN** la acción rechaza el guardado con un mensaje controlado sin aplicar cambios parciales

#### Scenario: Sesión de otro atleta
- **WHEN** se invoca la actualización con un `sessionId` que existe pero pertenece a otro `athleteId`
- **THEN** la acción rechaza la operación sin modificar la sesión ni revelar sus datos

#### Scenario: Enlace de edición desde el detalle
- **WHEN** el usuario está en la página de detalle de una sesión existente
- **THEN** dispone de un enlace visible para abrir el formulario de edición y de un enlace de vuelta al detalle desde el formulario

### Requirement: Operaciones y orden de bloques
El sistema SHALL permitir añadir, editar, reordenar y eliminar bloques de lanzamiento y de fuerza de una sesión existente. El servidor SHALL derivar `orderIndex` del orden de las filas del formulario y asignar `0..n-1` de forma independiente a lanzamientos y fuerza.

#### Scenario: Añadir bloques a una sesión existente
- **WHEN** el usuario añade un bloque de lanzamiento y un bloque de fuerza a una sesión existente y guarda
- **THEN** ambos bloques se crean vinculados a la sesión y aparecen en el detalle con sus datos y en el orden indicado

#### Scenario: Eliminar un bloque
- **WHEN** el usuario quita un bloque existente del formulario y guarda
- **THEN** solo se elimina ese bloque de la sesión y los bloques restantes conservan su orden relativo y sus datos

#### Scenario: Reordenar bloques
- **WHEN** el usuario cambia el orden de dos bloques del mismo tipo y guarda
- **THEN** los valores de `orderIndex` se reasignan de forma consecutiva según el nuevo orden y el detalle los muestra en ese orden

#### Scenario: Eliminar el último bloque
- **WHEN** el usuario elimina todos los bloques de una sesión existente y guarda
- **THEN** la sesión se guarda sin bloques y el detalle muestra el estado vacío correspondiente

#### Scenario: Bloques y metadatos en la misma edición
- **WHEN** el usuario cambia la fecha de la sesión y edita o añade bloques en la misma operación
- **THEN** todos los cambios se guardan juntos en una única transacción

### Requirement: Conservación de datos en bloques existentes
Los bloques existentes SHALL actualizarse mediante su identificador y conservar las columnas que el formulario no edita (`avgMarkM`, `bestAttemptNo`, `restSec`, `tempo`, `createdAt`). Los bloques nuevos SHALL insertarse en la misma sesión y los quitados SHALL eliminarse.

#### Scenario: Editar un bloque existente
- **WHEN** el usuario modifica intentos, nulos, mejor marca, RPE o notas de un bloque de lanzamiento existente y guarda
- **THEN** el bloque conserva su `id` y `createdAt`, actualiza solo los campos editados y mantiene valores previos en columnas no editables

### Requirement: Guardado transaccional y verificación de pertenencia
La actualización de una sesión SHALL ejecutarse en una única transacción SQLite. Antes de confirmar, el servidor MUST validar la entrada con Zod, MUST verificar que la sesión pertenece al `athleteId` indicado y MUST verificar que todos los identificadores de bloque recibidos pertenecen a esa sesión y no están duplicados dentro de su lista. Si cualquier validación, comprobación o escritura falla, la transacción MUST revertirse por completo y la acción MUST devolver un error controlado en español.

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

### Requirement: Recálculo de tonelaje y 1RM estimado
Tras guardar, el sistema SHALL recalcular el tonelaje con `blockTonnage` y el 1RM estimado con `estimateOneRepMax` a partir de los datos persistidos. Las cargas en modo porcentaje SHALL calcularse con `percentToKg` y el 1RM del atleta.

#### Scenario: Cambio de series, repeticiones o carga
- **WHEN** el usuario modifica `sets`, `reps` o `weightKg` de un bloque de fuerza existente y guarda
- **THEN** el detalle y la ficha del atleta muestran el nuevo tonelaje y el nuevo 1RM estimado sin reiniciar la sesión

#### Scenario: Cambio de porcentaje de 1RM
- **WHEN** el usuario cambia `targetPercent` de un bloque de fuerza en modo porcentaje y guarda
- **THEN** el servidor recalcula `weightKg` con el 1RM actual del atleta y el detalle muestra la carga y el 1RM estimado actualizados

### Requirement: Refresco de detalle y resumen semanal
La acción de actualización MUST invalidar las rutas de la ficha del atleta, el listado y el detalle de la sesión para que las vistas `force-dynamic` vuelvan a consultar el resumen semanal y el detalle tras guardar.

#### Scenario: Cambio de fecha entre semanas
- **WHEN** el usuario cambia la fecha de una sesión a otra semana y guarda
- **THEN** el resumen semanal y el listado de sesiones reflejan la nueva ubicación temporal según las consultas vigentes

#### Scenario: Resumen semanal sin datos nuevos
- **WHEN** la sesión editada no pertenece a la semana mostrada en la ficha del atleta
- **THEN** el resumen semanal mantiene sus totales y solo cambian las vistas donde aparece la sesión

### Requirement: Finalización de sesión sin pérdida de datos
El detalle de la sesión SHALL permitir marcar como completada una sesión cuando el usuario lo decida. La finalización MUST actualizar únicamente el estado y la marca de actualización de la sesión y MUST conservar todos sus metadatos, bloques, check-in y molestias. Editar una sesión existente MUST NOT modificar su estado, de modo que una sesión completada sigue completada tras corregir sus datos.

#### Scenario: Marcar sesión como completada
- **WHEN** el usuario pulsa «Marcar completada» en una sesión planificada con bloques
- **THEN** la sesión pasa a estado `completada` y todos sus metadatos, bloques, check-in y molestias permanecen intactos

#### Scenario: Editar una sesión completada
- **WHEN** el usuario edita los bloques de una sesión ya completada y guarda
- **THEN** la sesión mantiene el estado `completada` y los nuevos resultados se reflejan en el detalle y las métricas

#### Scenario: Completar después de editar
- **WHEN** el usuario edita una sesión planificada y después la marca como completada
- **THEN** los cambios guardados se conservan al cambiar el estado

### Requirement: Datos definitivos de la sesión
En esta iteración, los valores guardados SHALL ser los datos definitivos de la sesión: cada guardado actualiza el plan existente con los valores reales introducidos. El sistema MUST NOT crear un historial de versiones, una copia del plan anterior ni una comparación separada planificado/real en esta capacidad.

#### Scenario: Segundo guardado de una sesión
- **WHEN** el usuario guarda una sesión, vuelve a editarla y guarda nuevos valores
- **THEN** los valores del segundo guardado sustituyen a los del primero como datos vigentes y no se conserva una versión histórica de los anteriores

#### Scenario: Sin separación planificado/real
- **WHEN** se consulta el detalle o el resumen semanal después de guardar una edición
- **THEN** las vistas muestran únicamente los valores vigentes de la sesión y no una comparativa entre plan y resultado

### Requirement: Compatibilidad con creación y datos existentes
Los cambios MUST conservar el comportamiento de `createSession`, `markSessionCompleted` y `deleteSession`, incluida la redirección tras crear y la eliminación en cascada. Las sesiones existentes MUST seguir siendo legibles y editables sin migración de esquema; una sesión existente sin bloques SHALL poder abrirse en edición y recibir bloques nuevos.

#### Scenario: Creación sin cambios de comportamiento
- **WHEN** se crea una sesión nueva con el formulario compartido
- **THEN** se sigue validando con las mismas reglas de creación, se guardan sus bloques y se redirige al detalle como antes

#### Scenario: Sesión heredada sin bloques
- **WHEN** el usuario abre la edición de una sesión existente que no tiene bloques
- **THEN** el formulario carga sus metadatos, permite añadir bloques y guardar sin error

#### Scenario: Sin migración necesaria
- **WHEN** se implementa y aplica el cambio sobre una base existente
- **THEN** no se requiere ninguna migración de esquema ni se pierden sesiones o bloques ya guardados

### Requirement: Verificación reproducible
El cambio SHALL poder verificarse con un escenario documentado que cree una sesión, abra su edición, modifique metadatos y bloques de ambos tipos, añada y elimine bloques, reordene, guarde y compruebe detalle, métricas y resumen semanal; además MUST pasar `npm run check`, `openspec validate --all --strict` y `./scripts/post-edit-hook.sh`.

#### Scenario: Flujo completo de edición
- **WHEN** se prepara una sesión con bloques de lanzamiento y fuerza, se abre su edición, se cambia la fecha, se editan los bloques, se añade uno nuevo, se elimina otro, se reordena y se guarda
- **THEN** el detalle muestra los metadatos y bloques actualizados con tonelaje y 1RM estimado recalculados, la ficha del atleta refleja la sesión y no hay errores de consola

#### Scenario: Verificación de seguridad y rollback
- **WHEN** se intenta actualizar con un `sessionId` de otro atleta o con un bloque ajeno y se revisa la base tras el intento
- **THEN** la acción devuelve el error controlado y la sesión y sus bloques permanecen exactamente como antes

### Requirement: Bloques porcentuales requieren 1RM en sesiones

Al crear o actualizar una sesión mediante `createSession` o `updateSession`, el servidor SHALL rechazar los bloques de fuerza con `loadMode = "percent"` cuando el atleta no tenga una marca 1RM registrada para ese ejercicio, de modo que no persista un bloque porcentual con `weightKg = null`.

#### Scenario: Bloque porcentual sin 1RM en sesión
- **WHEN** se intenta crear o actualizar una sesión con un bloque de fuerza en modo `percent` para un ejercicio sin 1RM registrada del atleta
- **THEN** la acción rechaza el guardado con un error controlado sin escribir la sesión ni sus bloques

#### Scenario: Bloque porcentual con 1RM disponible
- **WHEN** el atleta tiene 1RM registrada para el ejercicio y se crea o actualiza un bloque en modo `percent` con un porcentaje válido
- **THEN** la acción guarda el bloque con `weightKg` calculado mediante `percentToKg` usando el 1RM del atleta
