# Proposal

## Why

Las utilidades de fecha calculan el día actual con `new Date().toISOString()`, que usa UTC. En España, entre la medianoche y la madrugada, los formularios de sesión, marcas y check-in proponen la fecha del día anterior y `startOfWeekISO()` puede asignar sesiones al lunes o domingo equivocado.

Además, `saveReadiness` inserta una fila nueva cada vez que se guarda un check-in rápido sin sesión. Al no existir una restricción que impida duplicados por atleta y fecha, guardar dos veces el mismo día crea dos filas, `getLatestReadiness` devuelve la última y las medias de `getWeeklySummary` se sesgan con duplicados. La issue [#45](https://github.com/tmmachine/throwers-app/issues/45) pide corregir ambos problemas.

## What Changes

- Centralizar la zona horaria de la aplicación en `src/lib/date.ts` mediante `APP_TIMEZONE`, con valor por defecto `Europe/Madrid` y validación con `Intl`; un valor vacío o inválido usa el valor por defecto sin romper la petición.
- Calcular `todayISO()` con la zona horaria configurada usando `Intl.DateTimeFormat.formatToParts`, y `startOfWeekISO(dateISO?)` como aritmética de fechas calendario (lunes de la semana de la fecha indicada o de `todayISO()`).
- Añadir validación de fechas ISO reales (`YYYY-MM-DD` y fecha existente) y aplicarla en servidor a los formularios de sesión, check-in, molestias y marcas: una fecha inválida se rechaza de forma controlada en lugar de caer silenciosamente en hoy.
- Añadir en `readinessLogs` un índice único parcial sobre `(athlete_id, date)` limitado a `session_id IS NULL`; se mantiene el índice único existente sobre `session_id` para los check-ins vinculados a sesiones.
- Generar una migración SQLite versionada que primero elimina duplicados de check-ins sin sesión conservando el `id` más reciente por `atleta + fecha` (con `session_id IS NULL` también en el `DELETE` exterior) y después crea el índice único parcial de forma idempotente.
- Cambiar `saveReadiness` para hacer `upsert` en los check-ins sin sesión usando como destino `[athleteId, date]` con `WHERE session_id IS NULL`, coherente con el índice parcial. Los check-ins con sesión conservan el `upsert` por `sessionId`.
- Verificar que `getLatestReadiness`, `getWeeklySummary` y la ficha del atleta reflejan un único check-in rápido por día; no se requiere cambiar el esquema de `sessions` ni otras tablas.
- Documentar `APP_TIMEZONE`, su valor por defecto, la validación y la deduplicación en `.env.example` y `README.md`, y actualizar las specs `local-date-management` y `unique-daily-readiness`.

## Capabilities

### New Capabilities
- `local-date-management`: cálculo de la fecha actual y del lunes de la semana en una zona horaria configurable, con validación de fechas ISO en servidor y valor por defecto seguro.
- `unique-daily-readiness`: unicidad y `upsert` del check-in de readiness sin sesión por atleta y fecha, con migración determinista de deduplicación e índice único parcial.

### Modified Capabilities

(ninguna)

## Impact

- `src/lib/date.ts`: zona horaria configurable, `todayISO`, `startOfWeekISO` y validación de fechas ISO.
- `src/lib/validation.ts`: refinamiento de fechas de sesión para rechazar fechas de calendario inexistentes.
- `src/app/actions.ts`: validación de fechas y `upsert` de `saveReadiness`.
- `src/db/schema.ts`: índice único parcial en `readinessLogs`.
- `drizzle/`: migración SQL versionada con deduplicación y creación del índice.
- `src/db/queries.ts`: verificación de `getLatestReadiness` y compatibilidad con `getWeeklySummary`; sin cambios de contrato.
- `.env.example` y `README.md`: documentación de `APP_TIMEZONE`.
- Compatibilidad con la issue [#44](https://github.com/tmmachine/throwers-app/issues/44) en el rango semanal y las medias; ambos cambios pueden integrarse sin conflicto funcional.

## Out of Scope

- Selector de zona horaria por atleta o en la interfaz de usuario.
- Convertir o reinterpretar fechas ya guardadas en la base de datos.
- Deduplicar check-ins vinculados a sesiones: su unicidad es por `sessionId` y pueden coexistir con un check-in rápido del mismo día.
- Cambiar `formatDate` o la presentación de marcas de tiempo (`formatDateTime`).
- Modificar el rango semanal o el filtrado de carga por estado de sesión (issue [#44](https://github.com/tmmachine/throwers-app/issues/44)).
- Autenticación ([#48](https://github.com/tmmachine/throwers-app/issues/48)), PWA/offline ([#52](https://github.com/tmmachine/throwers-app/issues/52)), analítica ([#53](https://github.com/tmmachine/throwers-app/issues/53)) o despliegue ([#54](https://github.com/tmmachine/throwers-app/issues/54)).
