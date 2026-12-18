# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `getWeeklySummary` en `src/db/queries.ts` construye una condición `inWeek` con `athleteId` y `date >= weekStart`, y la reutiliza para bloques de lanzamiento, bloques de fuerza y sesiones. No existe cota superior ni filtro por estado en los bloques.
- Los check-ins (`readinessLogs`) se filtran solo por atleta y `date >= weekStart`; además, `sessionId` es opcional, por lo que un check-in rápido no está vinculado a ninguna sesión.
- `sessions.status` admite `planificada`, `completada` y `cancelada`; el valor por defecto es `planificada`.
- La ficha del atleta muestra `completedCount/sessionCount` y una tarjeta de sesiones cuyo hint actual es «planificadas + completadas», aunque `sessionCount` incluye también las canceladas.
- `src/lib/date.ts` ya expone `startOfWeekISO(dateISO)` y `todayISO()`, pero no existe una utilidad para el domingo de la semana.

## Goals / Non-Goals

**Goals:**
- Acotar todas las métricas del resumen semanal a la semana cerrada de lunes a domingo.
- Separar la carga completada de las sesiones planificadas o canceladas.
- Exponer contadores de sesiones que excluyan las canceladas y distingan planificadas de completadas.
- Aclarar en la UI que los totales de lanzamientos y tonelaje son carga completada.
- Mantener SQLite/Drizzle, TypeScript estricto y el diseño mobile-first sin migraciones ni dependencias nuevas.

**Non-Goals:**
- Corregir la zona horaria de `todayISO`/`startOfWeekISO` o deduplicar check-ins; eso pertenece a [#45](https://github.com/tmmachine/throwers-app/issues/45).
- Añadir históricos, gráficos o comparativas entre semanas.
- Cambiar el esquema de `sessions`, `readiness_logs`, `throw_blocks` o `strength_blocks`.
- Rediseñar la ficha del atleta más allá de los textos y contadores del resumen.

## Decisions

### 1. Utilidad de fin de semana

Se añade en `src/lib/date.ts`:

```ts
export function endOfWeekISO(weekStartISO: string = startOfWeekISO()): string {
  const date = new Date(`${weekStartISO}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 6);
  return date.toISOString().slice(0, 10);
}
```

`getWeeklySummary` calcula `const weekEnd = endOfWeekISO(weekStart)` y usa `and(gte(date, weekStart), lte(date, weekEnd))` en todas las consultas. La utilidad es pura y no depende de la zona horaria del servidor; el cambio de zona horaria de la semana se aborda en #45.

**Alternativas descartadas:**
- **Calcular el domingo con SQL (`date(date, '+6 days')`)**: funciona en SQLite, pero reparte la lógica de fechas entre TypeScript y SQL y complica la verificación y la reutilización en la UI.
- **Usar `date <= weekStart + 7`**: sumar siete días incluye el lunes siguiente; el rango correcto es lunes + 6 días.
- **Duplicar el cálculo en la página**: la página ya usa `startOfWeekISO`; una utilidad compartida evita divergencias.

### 2. Carga limitada a sesiones completadas

Las consultas de bloques incorporan el estado de la sesión:

```ts
const completedWeek = and(inWeek, eq(sessions.status, "completada"));
```

Se aplica a `throwBlocks` y `strengthBlocks` mediante el `innerJoin` existente con `sessions`. Así `blocks`, `attempts`, `sets` y `tonnage` solo reflejan sesiones completadas. Los bloques de una sesión planificada o cancelada siguen visibles en el detalle de la sesión, pero no suman en el resumen semanal.

**Alternativas descartadas:**
- **Filtrar en TypeScript después de traer todas las filas**: obliga a cargar datos innecesarios y aleja la regla del SQL que ya agrega los totales.
- **Excluir solo las canceladas y sumar las planificadas**: una sesión planificada aún no es carga realizada; la issue pide expresamente que no infle el volumen.

### 3. Contadores de sesiones

La consulta de sesiones usa agregados condicionales para no hacer varias consultas:

```ts
const sessionRow = db
  .select({
    planned: sql<number>`coalesce(sum(case when ${sessions.status} = 'planificada' then 1 else 0 end), 0)`,
    completed: sql<number>`coalesce(sum(case when ${sessions.status} = 'completada' then 1 else 0 end), 0)`,
  })
  .from(sessions)
  .where(inWeek)
  .get();
```

`sessionCount` se calcula como `planned + completed`; las canceladas quedan fuera. El contrato de `getWeeklySummary` pasa a devolver:

- `sessionCount`: sesiones planificadas + completadas de la semana.
- `plannedCount`: sesiones planificadas.
- `completedCount`: sesiones completadas.
- `cancelledCount`: opcional, solo si la UI lo necesita; no se muestra como carga.

La ficha del atleta mostrará `completedCount/sessionCount` en la cabecera y una tarjeta «Sesiones completadas» con valor `completedCount` y hint `plannedCount planificadas · sessionCount totales`.

**Alternativas descartadas:**
- **Mantener `sessionCount` como total incluyendo canceladas**: contradice el criterio de excluir canceladas y hace que el ratio de completadas sea engañoso.
- **Eliminar `sessionCount` y usar solo `completedCount`**: se perdería la referencia de cuántas sesiones no canceladas había en la semana.

### 4. Medias de check-in

Los check-ins se acotan al rango cerrado. Para los que tienen `sessionId`, se hace `leftJoin` con `sessions` y se incluyen solo si la sesión está `completada`; los check-ins rápidos con `sessionId IS NULL` se incluyen porque representan el estado diario del atleta y no son carga de entrenamiento.

```ts
const readinessRow = db
  .select({ /* avgs */ })
  .from(readinessLogs)
  .leftJoin(sessions, eq(readinessLogs.sessionId, sessions.id))
  .where(
    and(
      eq(readinessLogs.athleteId, athleteId),
      gte(readinessLogs.date, weekStart),
      lte(readinessLogs.date, weekEnd),
      or(isNull(readinessLogs.sessionId), eq(sessions.status, "completada")),
    ),
  )
  .get();
```

La deduplicación de check-ins rápidos del mismo día corresponde a #45; esta propuesta no la asume implementada.

**Alternativas descartadas:**
- **Incluir todos los check-ins sin mirar la sesión**: incluiría check-ins vinculados a sesiones planificadas o canceladas, en contra del criterio de la issue.
- **Excluir los check-ins sin sesión**: dejaría fuera el check-in rápido de la ficha del atleta y las medias quedarían casi siempre vacías.

### 5. UI y textos

- Cabecera: `{completedCount}/{sessionCount} sesiones completadas`.
- Tarjeta de lanzamientos: etiqueta «Lanzamientos completados» y hint `{throwBlocks} bloques completados`.
- Tarjeta de tonelaje: etiqueta «Tonelaje completado» y hint `{strengthSets} series completadas`.
- Tarjeta de sesiones: etiqueta «Sesiones completadas», valor `{completedCount}`, hint `{plannedCount} planificadas · {sessionCount} totales`.
- No se cambia la lista de entrenamientos ni el detalle de sesión; las sesiones canceladas siguen visibles allí con su estado.

### 6. Verificación

Escenario reproducible con un atleta y cuatro sesiones:

1. Sesión `completada` en la semana actual con un bloque de lanzamiento y otro de fuerza.
2. Sesión `planificada` en la misma semana con bloques.
3. Sesión `cancelada` en la misma semana con bloques.
4. Sesión `completada` en la semana siguiente con bloques.

Resultado esperado: solo la sesión completada de la semana actual contribuye a `attempts`, `throwBlocks`, `strengthBlocks`, `strengthSets` y `tonnage`; `sessionCount` es 2 (planificada + completada), `plannedCount` es 1 y `completedCount` es 1. Un check-in rápido de la semana cuenta en las medias; un check-in vinculado a la sesión planificada o cancelada no cuenta.

## Risks / Trade-offs

- **Consultas con más condiciones y un `leftJoin` en readiness** → SQLite usa los índices existentes por atleta/fecha; el volumen de datos de un entrenador es pequeño y la consulta sigue siendo síncrona y local.
- **Cambio del contrato de `getWeeklySummary`** → Es una función interna usada solo por la ficha del atleta; se actualizan todos los consumidores en el mismo cambio y TypeScript detecta campos obsoletos.
- **Datos históricos con estados inesperados** → El esquema restringe los estados a `planificada`, `completada` y `cancelada`; los valores existentes se conservan y las sesiones sin estado explícito usan el valor por defecto.
- **Solapamiento con #45** → Esta propuesta no toca la zona horaria ni la unicidad de check-ins; #45 puede aplicarse después sobre la misma utilidad de fechas y la consulta de readiness.
- **Textos de UI que prometen más de lo que hay** → Las etiquetas dicen «completados» solo para las métricas que realmente se filtran por estado; los contadores separan planificadas y completadas.
