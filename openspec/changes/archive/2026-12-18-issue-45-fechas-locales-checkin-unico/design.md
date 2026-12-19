# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `src/lib/date.ts`: `todayISO()` usa `new Date().toISOString().slice(0, 10)` (UTC). `startOfWeekISO(dateISO)` usa `Date.UTC` y `getUTCDay()` sobre la fecha recibida; es aritmética de calendario correcta si la fecha de entrada ya es el día local, pero su valor por defecto hereda el error de `todayISO`.
- Las páginas de sesión nueva, marcas y ficha del atleta son dinámicas (`force-dynamic`) y llaman a `todayISO()`/`startOfWeekISO()` en servidor.
- `src/app/actions.ts`: `optionalDate` solo valida el patrón `YYYY-MM-DD`; si el valor no coincide, devuelve `null` y el llamador usa `todayISO()`, por lo que una fecha inválida se convierte silenciosamente en hoy. `saveReadiness` sin `sessionId` hace un `insert` simple.
- `src/db/schema.ts`: `readiness_logs` tiene `UNIQUE(session_id)` y un índice no único `(athlete_id, date)`. SQLite permite múltiples `NULL` en el índice único de `session_id`, de modo que los check-ins rápidos sin sesión no tienen unicidad.
- `getLatestReadiness` ordena por `date DESC, id DESC`; `getWeeklySummary` agrega readiness por atleta y fecha (issue #44 acota el rango y el estado).
- Drizzle ORM `0.45.4` y `drizzle-kit` `0.31.11` soportan índices parciales con `.where(sql...)` y `onConflictDoUpdate` con `targetWhere`.

## Goals / Non-Goals

**Goals:**
- Calcular hoy y el lunes de la semana con `APP_TIMEZONE` (por defecto `Europe/Madrid`) sin depender de UTC del servidor.
- Validar fechas de calendario reales en servidor y rechazar entradas inválidas de forma controlada.
- Garantizar un único check-in sin sesión por atleta y fecha mediante índice único parcial, `upsert` y migración deduplicada.
- Mantener la unicidad por sesión y la compatibilidad con SQLite/Drizzle y los datos existentes.

**Non-Goals:**
- Selector de zona horaria en la UI o zona horaria por atleta.
- Reinterpretar fechas históricas ni cambiar `formatDate`/`formatDateTime`.
- Deduplicar check-ins asociados a sesiones ni fusionar un check-in rápido con uno de sesión del mismo día.
- Cambiar el rango semanal o el filtrado de carga de #44.

## Decisions

### 1. Zona horaria configurable y validada

En `src/lib/date.ts`:

- Constante `DEFAULT_APP_TIMEZONE = "Europe/Madrid"`.
- `getAppTimeZone()` lee `process.env.APP_TIMEZONE` en tiempo de ejecución (no en el import), aplica `trim` y valida con `Intl.DateTimeFormat("en-US", { timeZone: value })` dentro de `try/catch`. Si está vacío o lanza `RangeError`, devuelve `DEFAULT_APP_TIMEZONE`. No se cachea para facilitar pruebas y cambios de entorno.
- `todayISO(now: Date = new Date())` obtiene `year`, `month` y `day` con `Intl.DateTimeFormat("en-US", { timeZone: getAppTimeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now)` y los une como `YYYY-MM-DD`. Se evita depender del formato de locale y de `toISOString()`.

**Alternativas descartadas:**
- **Usar `new Date().toLocaleDateString("en-CA", { timeZone })`**: depende del formato del locale; `formatToParts` explicita los componentes.
- **Validar `APP_TIMEZONE` al importar el módulo y lanzar error**: rompería builds/arranques por una variable mal escrita y complicaría los tests; se prefiere fallback documentado.
- **Aceptar cualquier cadena en `APP_TIMEZONE`**: `Intl` lanzaría `RangeError` en cada petición; se valida una vez por llamada.

### 2. Cálculo del lunes de la semana

`startOfWeekISO(dateISO: string = todayISO())` valida la fecha con `isValidISODate` y calcula el lunes con aritmética de calendario:

- Se parsea la fecha como `Date.UTC(year, month - 1, day)`.
- Se obtiene el día de la semana con `getUTCDay()` (0 = domingo) y se resta `(day + 6) % 7` días.
- Se devuelve `YYYY-MM-DD` con `toISOString().slice(0, 10)`.

Como la entrada y la salida son fechas de calendario sin hora, el cálculo no depende de la zona horaria del servidor ni de cambios de horario (DST). Si se pasa una fecha inválida explícitamente, `startOfWeekISO` lanza `RangeError`; los llamadores de servidor validan antes con `isValidISODate`.

**Alternativas descartadas:**
- **Construir fechas locales con `new Date(year, month, day)`**: depende de la zona horaria del proceso y puede sufrir DST.
- **Calcular el lunes en SQL**: la página y las consultas comparten la utilidad de TypeScript.

### 3. Validación de fechas ISO en servidor

Se añade `isValidISODate(value: string): boolean` en `src/lib/date.ts`: comprueba el patrón `^\d{4}-\d{2}-\d{2}$`, construye `Date.UTC` y verifica que los componentes `getUTCFullYear`, `getUTCMonth` y `getUTCDate` coinciden con los de entrada, rechazando fechas como `2026-02-31` o `2026-13-01`.

Aplicación:

- `src/lib/validation.ts`: `isoDate` añade `.refine(isValidISODate, "Fecha no válida")` además del regex; `sessionPlanSchema` rechaza fechas inexistentes y `createSession` devuelve `{ error }`.
- `src/app/actions.ts`: se distingue campo vacío de campo inválido. En `saveReadiness`, `saveMaxes`, `addNiggle` y cualquier otro uso de `optionalDate`, un valor vacío usa el fallback actual (`todayISO()` o `null` según el campo), mientras que un valor no vacío que no pasa `isValidISODate` hace que la acción termine sin escribir ni lanzar una excepción no controlada.
- La fecha oculta del formulario de check-in se genera con `todayISO()`; si se manipula en cliente, el servidor la rechaza.

**Alternativas descartadas:**
- **Mantener el regex y usar `optionalDate(...) ?? todayISO()`**: una fecha malformada se guarda como hoy sin aviso.
- **Lanzar una excepción en la Server Action**: produce una página de error 500 en lugar de un rechazo controlado.

### 4. Índice único parcial en `readinessLogs`

En `src/db/schema.ts`, dentro de la definición de `readinessLogs`:

```ts
uniqueIndex("readiness_logs_athlete_date_null_session_idx")
  .on(table.athleteId, table.date)
  .where(sql`${table.sessionId} is null`),
```

Se mantiene `uniqueIndex("readiness_logs_session_idx").on(table.sessionId)` para las filas con sesión. El índice parcial impide dos filas sin sesión para el mismo atleta y fecha, pero permite que un check-in rápido y un check-in de sesión coexistan el mismo día, y permite varias filas con `session_id` distinto.

**Alternativas descartadas:**
- **`UNIQUE(athlete_id, date)` completo**: impediría registrar un check-in rápido y otro asociado a una sesión del mismo día.
- **Índice con `coalesce(session_id, -1)`**: funciona en SQLite, pero `drizzle-kit` no lo modela directamente y complica la migración; el índice parcial es más expresivo y coincide con la condición del `upsert`.

### 5. Migración de deduplicación e índice

La migración SQL versionada se generará con `npm run db:generate` y se ajustará si es necesario para que el orden sea:

```sql
DELETE FROM readiness_logs
WHERE session_id IS NULL
  AND id NOT IN (
    SELECT MAX(id)
    FROM readiness_logs
    WHERE session_id IS NULL
    GROUP BY athlete_id, date
  );
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `readiness_logs_athlete_date_null_session_idx`
  ON `readiness_logs` (`athlete_id`,`date`)
  WHERE `session_id` IS NULL;
```

- El `DELETE` exterior incluye `session_id IS NULL`: sin esa condición se borrarían filas con sesión cuyos `id` no sean el máximo de un grupo de check-ins rápidos.
- Se conserva el registro con `MAX(id)` por `atleta + fecha`, que es el insertado más recientemente de forma determinista aunque `created_at` coincida.
- La sentencia es idempotente: una segunda ejecución no encuentra duplicados y no borra nada; `CREATE UNIQUE INDEX IF NOT EXISTS` evita error si el índice ya existe. Drizzle registra la migración en `__drizzle_migrations`, por lo que `npm run setup` repetido no la vuelve a aplicar.
- Se verifica que el SQL generado por `drizzle-kit` incluya `WHERE session_id IS NULL` tanto en el índice como en el snapshot; si no lo incluye, se corrige la migración y el snapshot antes de cerrar la tarea.

**Alternativas descartadas:**
- **Deduplicar en una Server Action o script de arranque**: la base podría quedar con duplicados si otra ruta escribe antes; debe hacerse en la migración.
- **Conservar el `created_at` más reciente en vez de `id`**: dos filas pueden compartir timestamp; `id` desempata de forma determinista.

### 6. Upsert de `saveReadiness`

En `src/app/actions.ts`, para `sessionId === null`:

```ts
db.insert(readinessLogs)
  .values(values)
  .onConflictDoUpdate({
    target: [readinessLogs.athleteId, readinessLogs.date],
    targetWhere: sql`${readinessLogs.sessionId} is null`,
    set: {
      sleepHours: values.sleepHours,
      sleepQuality: values.sleepQuality,
      energy: values.energy,
      stress: values.stress,
      soreness: values.soreness,
      bodyWeightKg: values.bodyWeightKg,
      notes: values.notes,
    },
  })
  .run();
```

- `target` y `targetWhere` deben coincidir exactamente con el índice parcial para que SQLite reconozca el conflicto; si no, devuelve error de `ON CONFLICT`.
- `values` incluye `sessionId: null`; el `set` no modifica `athleteId`, `sessionId`, `date` ni `createdAt`.
- Para `sessionId` no nulo se mantiene el `upsert` existente con `target: readinessLogs.sessionId`, que coincide con el índice único de sesión.
- La acción sigue siendo síncrona con `better-sqlite3` y no requiere transacción adicional: el `upsert` es una única sentencia atómica.

**Alternativas descartadas:**
- **`SELECT` + `UPDATE/INSERT` manual**: dos peticiones concurrentes pueden insertar duplicados; el `upsert` con índice único es atómico.
- **`INSERT OR REPLACE`**: elimina y recrea la fila, cambia el `id` y puede disparar cascadas; se prefiere `ON CONFLICT DO UPDATE`.

### 7. Consultas, UI y documentación

- `getLatestReadiness` no necesita cambios: con un único check-in rápido por día, su orden `date DESC, id DESC` devuelve el registro vigente; si hay varios check-ins con sesión el mismo día, sigue devolviendo el más reciente.
- `getWeeklySummary` se beneficia de la deduplicación; el rango semanal y el filtrado por estado se rigen por #44.
- `src/app/athletes/[athleteId]/page.tsx` no cambia su contrato: usa `todayISO()` para el campo oculto del check-in. Las páginas de sesión nueva y marcas usan `todayISO()` como fecha por defecto y ya son dinámicas.
- `.env.example`: añadir `# APP_TIMEZONE=Europe/Madrid` con comentario sobre el valor por defecto y la validación.
- `README.md`: documentar la variable, el fallback, que las fechas se calculan en servidor y que los check-ins rápidos se actualizan por atleta + fecha.

**Alternativas descartadas:**
- **Cambiar `getLatestReadiness` para filtrar solo por fecha**: impediría obtener el último check-in de una sesión concreta; no es necesario.

## Risks / Trade-offs

- **Variable `APP_TIMEZONE` inválida** → Se valida con `Intl` y se usa `Europe/Madrid`; no se rompen páginas ni builds. Se documenta el fallback.
- **Diferencias de DST** → El cálculo de fechas usa cadenas de calendario y aritmética UTC; los cambios de hora no desplazan el día ni el lunes.
- **Soporte de índices parciales en `drizzle-kit`** → Se revisa el SQL generado; si la versión fijada no emite el `WHERE`, se escribe la migración versionada con el SQL anterior y se actualiza el snapshot.
- **Borrado accidental de filas con sesión durante la deduplicación** → El `DELETE` exterior lleva `session_id IS NULL` y la subconsulta solo agrupa filas sin sesión; se verifica con una base de prueba que incluya duplicados rápidos y filas con sesión.
- **Conflicto de `ON CONFLICT` por destino incorrecto** → El `target` y `targetWhere` coinciden con el índice parcial; se prueba guardar dos veces el mismo día y comprobar que hay una fila actualizada.
- **Datos existentes duplicados** → La migración conserva el `MAX(id)` por atleta y fecha; antes de aplicarla en producción conviene incluir la base en el backup previo al despliegue. No se pierde el registro más reciente.
- **Retraso de una petición por validar `Intl` en cada llamada** → El coste es despreciable frente a una consulta SQLite y evita cachés obsoletas; si se detecta impacto, se puede cachear la zona validada manteniendo la lectura de entorno.
- **Interacción con #44** → #44 añade `endOfWeekISO` y filtra `getWeeklySummary`; #45 añade la zona horaria y la unicidad. Las ramas tocan `src/lib/date.ts` y `src/db/queries.ts` en funciones distintas; se integra #44 antes o se resuelve el merge sin cambiar el comportamiento acordado.
