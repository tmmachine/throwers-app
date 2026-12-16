# Design

## Context

Ver propuesta en `proposal.md`. El problema actual radica en que `getWeeklySummary` en `src/db/queries.ts` filtra únicamente con `date >= weekStart` sin límite superior (`weekEnd`), y suma todos los bloques de entrenamiento e intentos independientemente del estado de la sesión (`completada`, `planificada`, `cancelada`).

## Goals / Non-Goals

**Goals:**
- Acotar temporalmente `getWeeklySummary` al rango de lunes a domingo (`weekStart <= date <= weekEnd`).
- Filtrar la agregación de carga (lanzamientos, series, tonelaje, etc.) para que solo aplique a sesiones con `status = 'completada'`.
- Mantener compatibilidad con la estructura de datos existente y asegurar que la interfaz muestre fielmente la carga completada.

**Non-Goals:**
- Cambiar la lógica global de zonas horarias o fecha actual (`todayISO`, `startOfWeekISO`).
- Implementar histórico avanzado de semanas múltiples.

## Decisions

1. **Ajuste en `src/db/queries.ts` (`getWeeklySummary`)**:
   - Modificar las consultas SQL/Drizzle para incluir `and(gte(sessions.date, weekStart), lte(sessions.date, weekEnd))` (o equivalente según se obtengan las sesiones y bloques).
   - Filtrar los bloques de lanzamiento (`throw_blocks`) y fuerza (`strength_blocks`) o la unión con `sessions` para que solo consideren sesiones con `sessions.status = 'completada'`.
   - Asegurar que check-ins y niggle reports también respeten el rango semanal cerrado de lunes a domingo.

2. **Utilidad de fechas**:
   - Comprobar si `weekEnd` se calcula correctamente (6 días después de `weekStart`, domingo).

## Risks / Trade-offs

- [Rendimiento de las consultas con múltiples joins] → Mitigación: Drizzle ORM permite agrupar y filtrar eficientemente mediante condiciones SQL estándar en SQLite.
- [Incompatibilidad con datos históricos sin estado explícito] → Mitigación: las sesiones existentes por defecto tienen un estado válido en el esquema (`completada` o el definido al crearlas).
