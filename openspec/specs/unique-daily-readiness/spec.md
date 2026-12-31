# unique-daily-readiness Specification

## Purpose

Garantizar un único check-in de readiness sin sesión por atleta y fecha, actualizarlo mediante upsert y migrar duplicados existentes de forma determinista e idempotente.

## Requirements

### Requirement: Unicidad parcial de check-ins sin sesión
La base de datos SHALL mantener un índice único parcial sobre `(athlete_id, date)` en `readiness_logs` limitado a las filas con `session_id IS NULL`. Los check-ins con sesión SHALL conservar su unicidad por `session_id` y MAY coexistir con un check-in rápido del mismo día.

#### Scenario: Dos check-ins rápidos del mismo día
- **WHEN** se intenta insertar un segundo check-in sin sesión para el mismo atleta y fecha
- **THEN** la base de datos rechaza la inserción duplicada porque el índice único parcial ya contiene esa combinación

#### Scenario: Check-in rápido y check-in de sesión el mismo día
- **WHEN** existen un check-in rápido y otro vinculado a una sesión para el mismo atleta y fecha
- **THEN** ambos pueden coexistir porque el índice parcial solo aplica a `session_id IS NULL`

#### Scenario: Varios check-ins de sesiones distintas
- **WHEN** un atleta tiene check-ins vinculados a dos sesiones diferentes el mismo día
- **THEN** ambos se conservan porque la unicidad de las filas con sesión es por `session_id`

### Requirement: Upsert del check-in rápido
`saveReadiness` SHALL guardar los check-ins sin sesión mediante un upsert cuyo destino es `(athlete_id, date)` con `WHERE session_id IS NULL`. Si ya existe un check-in rápido para ese atleta y fecha, SHALL actualizar sus valores en lugar de crear otra fila.

#### Scenario: Guardar dos veces el mismo día
- **WHEN** un atleta guarda el check-in rápido dos veces para la misma fecha
- **THEN** existe una sola fila para ese atleta y fecha, con los valores de la última acción y sin cambiar su `id`

#### Scenario: Check-in con sesión mantiene su destino
- **WHEN** `saveReadiness` recibe un `sessionId`
- **THEN** usa el upsert existente por `session_id` y no el índice parcial de check-ins rápidos

### Requirement: Migración deduplicada e idempotente
La migración SQLite SHALL eliminar los duplicados de check-ins sin sesión conservando el `id` más reciente por `atleta + fecha` y después SHALL crear el índice único parcial. El `DELETE` MUST filtrar `session_id IS NULL` también en su nivel exterior.

#### Scenario: Deduplicación de filas rápidas
- **WHEN** existen dos filas sin sesión del mismo atleta y fecha con `id` 10 y 15
- **THEN** la migración elimina la fila 10, conserva la 15 y crea el índice único parcial

#### Scenario: Filas con sesión no se eliminan
- **WHEN** la misma base contiene filas con `session_id` no nulo
- **THEN** el `DELETE` no elimina ninguna de ellas porque exige `session_id IS NULL`

#### Scenario: Reaplicación sin duplicados
- **WHEN** se ejecuta la migración o `npm run setup` de nuevo sobre una base ya migrada
- **THEN** no se borran datos y el índice existente no provoca error

### Requirement: Consultas y UI con check-in único
`getLatestReadiness`, `getWeeklySummary` y la ficha del atleta SHALL mostrar el check-in rápido vigente sin promediar ni listar duplicados del mismo día.

#### Scenario: Último check-in rápido
- **WHEN** el atleta actualiza su check-in rápido del día
- **THEN** `getLatestReadiness` devuelve el registro actualizado y la ficha muestra un único check-in de esa fecha

#### Scenario: Medias semanales sin duplicados
- **WHEN** el atleta guarda el check-in rápido varias veces en la misma semana
- **THEN** las medias de `getWeeklySummary` consideran una sola fila por atleta y fecha

### Requirement: Documentación de la unicidad
La documentación del repositorio SHALL indicar que los check-ins rápidos son únicos por atleta y fecha, que se actualizan mediante upsert y que los check-ins de sesión se rigen por `session_id`.

#### Scenario: Consulta de operación de check-ins
- **WHEN** un mantenedor consulta `README.md`
- **THEN** encuentra el comportamiento de unicidad y actualización de check-ins rápidos

### Requirement: Verificación reproducible
La implementación SHALL poder verificarse con una base temporal que contenga duplicados rápidos y filas con sesión, ejecutando la migración dos veces y guardando dos veces el mismo check-in rápido.

#### Scenario: Verificación de migración y upsert
- **WHEN** se ejecuta `npm run setup` dos veces sobre una base con duplicados y después se guarda dos veces el check-in rápido de un atleta y fecha
- **THEN** solo queda una fila rápida por atleta y fecha con los últimos valores, las filas con sesión permanecen y las validaciones del proyecto pasan
