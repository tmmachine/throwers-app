# Design

## Context

Véase `proposal.md` para la motivación de la issue #45. Actualmente `src/lib/date.ts` utiliza métodos estándar de JavaScript que operan en UTC, causando desfases horarios en España. Además, `readiness_logs` permite múltiples inserciones diarias cuando se guarda sin `sessionId`, lo que desvirtúa las medias semanales.

## Goals / Non-Goals

**Goals:**
- Configurar la zona horaria (con valor por defecto `Europe/Madrid`) para el cálculo de fechas y semanas.
- Implementar `upsert` en `saveReadiness` para registros sin sesión.
- Añadir índice/restricción única en `readiness_logs` y migración de deduplicación determinista.

**Non-Goals:**
- Permitir seleccionar la zona horaria en la interfaz de usuario por cada atleta.
- Modificar el comportamiento de los check-ins vinculados a una sesión específica (que pueden coexistir si pertenecen a sesiones distintas o seguir las reglas de sesión).

## Decisions

1. **Zona horaria configurable vía entorno**: Usar `process.env.APP_TIMEZONE` con fallback a `Europe/Madrid` usando `Intl.DateTimeFormat` para formatear fechas ISO locales de manera fiable en Node.js y Next.js.
2. **Deduplicación en migración SQLite**: SQLite no soporta índices únicos condicionales parciales de forma trivial con NULL en todas las versiones o con Drizzle ORM de manera universal sin expresión de índice, o bien usando un índice único donde `session_id IS NULL` (partial index: `CREATE UNIQUE INDEX readiness_athlete_date_null_session_idx ON readiness_logs(athlete_id, date) WHERE session_id IS NULL;`). Esto permite mantener múltiples registros si tienen `session_id` distinto (o no nulo), pero exactamente uno cuando `session_id IS NULL`.
3. **Upsert en Drizzle**: Usar `.onConflictDoUpdate()` o sentencia SQL equivalente compatible con better-sqlite3 al guardar readiness sin sesión.

## Risks / Trade-offs

- [Riesgo de pérdida de datos en migración al deduplicar] → Mitigación: La migración SQL conservará explícitamente el registro con mayor `id` (el más reciente) mediante una subconsulta `DELETE FROM readiness_logs WHERE id NOT IN (SELECT MAX(id) FROM readiness_logs WHERE session_id IS NULL GROUP BY athlete_id, date ...)` antes de crear el índice único.
