# Proposal

## Why

Las funciones actuales de fecha (`todayISO()`, `startOfWeekISO()`) calculan las fechas basándose en la zona horaria UTC del servidor. En España (y otras zonas horarias locales), entre la medianoche y la madrugada, esto provoca que las sesiones y check-ins se registren con la fecha del día anterior. Además, el guardado de check-ins rápidos sin sesión no valida unicidad por atleta y fecha, creando múltiples registros duplicados en el mismo día que falsean las estadísticas de la semana y el resumen de readiness.

## What Changes

- Se añade soporte para calcular la fecha local basándose en una variable de entorno configurable (`APP_TIMEZONE` o similar, con valor por defecto `Europe/Madrid`), evitando la dependencia estricta de UTC en las utilidades de fecha (`src/lib/date.ts`).
- Se modifica el comportamiento de guardado de check-ins rápidos sin sesión (`saveReadiness` en `src/app/actions.ts`) para realizar un `upsert` basado en `athlete_id` y `date`, evitando duplicados diarios.
- Se actualiza el esquema de base de datos (`src/db/schema.ts`) para añadir una restricción única (`UNIQUE`) condicional o un índice único por atleta y fecha en `readiness_logs` para registros sin `session_id`.
- Se implementa una migración de base de datos segura y determinista que limpia los registros duplicados preexistentes en `readiness_logs` (conservando el más reciente por fecha y atleta) antes de aplicar la restricción única.
- Se actualizan las consultas y vistas de readiness (`getLatestReadiness`, `getWeeklySummary`, etc.) para reflejar de forma consistente un único registro por día.

## Capabilities

### New Capabilities
- `local-date-management`: Gestión centralizada de fechas y semanas en base a la zona horaria local configurada, eliminando desvíos por UTC.
- `unique-daily-readiness`: Garantía de unicidad y operación de `upsert` para el check-in diario de readiness sin sesión por atleta y fecha.

### Modified Capabilities
*(Ninguna)*

## Impact

- `src/lib/date.ts`: Modificación de las funciones de fecha y semana.
- `src/app/actions.ts`: Actualización de `saveReadiness` para usar `upsert`.
- `src/db/schema.ts`: Inserción de restricción única en `readiness_logs`.
- `src/db/queries.ts`: Adaptación de consultas de readiness.
- `drizzle/`: Nueva migración SQL para la restricción única y deduplicación.
- `.env.example` y `README.md`: Documentación de la nueva variable de entorno de zona horaria.
- Relacionado con la issue #45: https://github.com/tmmachine/throwers-app/issues/45
