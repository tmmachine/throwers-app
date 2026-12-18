# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `src/app/actions.ts`: `createSession` valida con `sessionPlanSchema`, comprueba que el atleta existe, resuelve los 1RM del atleta para calcular `weightKg` en bloques con `loadMode = "percent"` y crea sesión + bloques en una transacción `db.transaction`. `markSessionCompleted` actualiza solo `status` y `updatedAt`; `deleteSession` elimina en cascada.
- `src/lib/validation.ts`: `throwBlockInputSchema` y `strengthBlockInputSchema` validan los bloques; `sessionPlanSchema` incluye `athleteId`, metadatos, hasta 40 bloques de cada tipo y exige al menos un bloque. `isoDate` comprueba el formato `YYYY-MM-DD` (la issue #45 añade la comprobación de fecha real).
- `src/db/schema.ts`: `sessions`, `throw_blocks` y `strength_blocks` ya tienen todas las columnas necesarias (`orderIndex`, `rpe`, `weightKg`, `targetPercent`, `notes`, etc.), checks de rangos, claves foráneas con borrado en cascada e índices `(session_id)`. No existen tablas que referencien `throw_blocks.id` ni `strength_blocks.id`.
- `src/db/queries.ts`: `getSessionDetail` devuelve la sesión, atleta, bloques ordenados por `orderIndex, id`, check-in y molestias; `listSessions` y `getWeeklySummary` agregan desde la base de datos. Las páginas de atleta y sesión son `force-dynamic`.
- `src/app/athletes/[athleteId]/sessions/new/workout-builder.tsx`: componente cliente de 788 líneas para crear sesiones; los `row.key` son aleatorios y no conservan identificadores de bloque. La página de detalle es de solo lectura salvo por las acciones de completar, eliminar, check-in y molestias.
- `src/lib/metrics.ts`: `percentToKg`, `estimateOneRepMax`, `blockTonnage` y formateadores reutilizables en servidor y cliente.
- Zod `4.6.7`, Next.js `16.5.1`, React `19.3.1`; no hay framework de tests y la verificación se apoya en `npm run check`, `openspec validate --all --strict` y pruebas manuales reproducibles.

## Goals / Non-Goals

**Goals:**
- Editar metadatos y bloques de una sesión existente desde el detalle, sin eliminar y recrear la sesión.
- Validar en servidor, comprobar pertenencia y guardar de forma atómica y transaccional.
- Preservar campos existentes de los bloques que el formulario no edita y mantener `orderIndex` coherente.
- Actualizar correctamente detalle, resumen semanal y listado tras guardar.
- Reutilizar formulario y validaciones compartidas con la creación.

**Non-Goals:**
- Historial de versiones o comparación planificado/real.
- Edición de estado distinta de marcar como completada; no se reabren sesiones.
- Autenticación/roles, edición de catálogos, PWA, analítica o cambios de esquema.
- Editar check-in, molestias o campos de bloque no presentes en el formulario.

## Decisions

### 1. Vista de edición en rutas y enlace desde el detalle

Se añade la ruta `/athletes/[athleteId]/sessions/[sessionId]/edit` con una página servidor `force-dynamic` que:

- Valida que `athleteId` y `sessionId` son enteros y carga `getSessionDetail(sessionId)`; si no existe o `session.athleteId !== athleteId`, llama a `notFound()`.
- Carga catálogos (`listImplements`, `listExercises`) y `getAthleteMaxMap(athleteId)` como en la página de nueva sesión.
- Pasa al formulario los datos iniciales serializables y renderiza un enlace de vuelta al detalle.

El detalle de sesión añade un botón/enlace «Editar sesión» junto a «Marcar completada» y «Eliminar». Así el detalle sigue siendo la vista de consulta y se evita un formulario enorme incrustado en una página que ya incluye check-in, molestias y tarjetas.

**Alternativas descartadas:**
- **Edición inline en la página de detalle:** duplica el estado del builder dentro de una página servidor ya densa y obliga a cargar catálogos y 1RM siempre que se abre el detalle. Se descarta.
- **Reutilizar la ruta `/sessions/new` con query `?edit=...`:** mezcla dos flujos y complica permisos/revalidación; una ruta dedicada es más clara y enlazable.

### 2. Formulario compartido entre creación y edición

Se extrae el builder actual a un componente cliente compartido (por ejemplo `src/components/session-form.tsx`) con una API discriminada:

- `mode: "create"`: props actuales (`athleteId`, `athleteName`, `defaultDate`, listas de implementos/ejercicios con 1RM) y envío a `createSession`, que mantiene su redirección al detalle.
- `mode: "edit"`: `sessionId`, valores iniciales de metadatos y bloques (incluidos `id` de bloques existentes), y envío a `updateSession`; al guardar muestra confirmación «Cambios guardados» o el error devuelto y refresca la vista.

El componente mantiene filas tipadas para lanzamiento y fuerza, reutiliza `parseNumber`, `percentToKg`, `estimateOneRepMax` y los estilos `Card`, `SectionTitle`, botones e inputs existentes. En edición:

- Se muestran controles de añadir, quitar y mover arriba/abajo para que el orden de las filas sea el `orderIndex` resultante.
- Los bloques existentes conservan su `id` en el estado del formulario; los nuevos no tienen `id` hasta guardar.
- Se muestran los mismos campos que en creación (metadatos, bloques y resumen de intentos/series/tonelaje); no se incorporan campos nuevos de bloque.
- El botón de guardar se deshabilita con `useTransition` mientras la Server Action está en curso.

**Alternativas descartadas:**
- **Duplicar el builder en una segunda página:** duplicaría cientos de líneas y divergentías validaciones/UX. Se descarta.
- **Formulario con `FormData` y `<form action>` clásico:** el builder necesita estado en cliente para añadir/quitar filas y calcular cargas; se mantiene el patrón actual de `startTransition` llamando a la Server Action con un objeto tipado.

### 3. Esquemas Zod compartidos y variante de actualización

En `src/lib/validation.ts` se extraen las piezas comunes sin cambiar el contrato de `sessionPlanSchema`:

- `throwBlockBaseSchema` con los campos de bloque de lanzamiento; `throwBlockUpdateSchema = throwBlockBaseSchema.extend({ id: z.number().int().positive().optional() })`.
- `strengthBlockBaseSchema` con los campos de fuerza y la función de refinamiento compartida `hasValidStrengthLoad` (porcentaje cuando `loadMode === "percent"`, kilos cuando `loadMode === "kg"`); `strengthBlockUpdateSchema = strengthBlockBaseSchema.extend({ id: z.number().int().positive().optional() }).refine(hasValidStrengthLoad, ...)`.
- Un objeto de campos de sesión (`athleteId`, `date`, `type`, `phase`, `week`, `location`, `focus`, `notes`) reutilizado por:
  - `sessionPlanSchema` (creación): arrays de bloques de entrada, máximo 40 de cada tipo y refinamiento actual de al menos un bloque; sin cambios funcionales.
  - `sessionUpdateSchema`: añade `sessionId: z.number().int().positive()` y usa arrays de bloques de actualización (con `id` opcional). Comparte límites de días/tipos/semana/textos y longitudes.
- En servidor se rechazan identificadores de bloque duplicados dentro de cada lista antes de escribir, y se valida que cada `id` recibido pertenezca a la sesión objetivo.
- La fecha reutiliza `isoDate`; cuando #45 esté integrada, heredará automáticamente la validación de fechas reales sin duplicar reglas.

La edición permite guardar una sesión sin bloques (el esquema de actualización no exige el mínimo de uno). El esquema de creación conserva la regla actual de al menos un bloque para no romper `createSession`; la base y el detalle ya admiten sesiones sin bloques y la UI muestra un estado vacío, por lo que eliminar el último bloque debe ser posible.

**Alternativas descartadas:**
- **Usar `sessionPlanSchema` tal cual para edición:** no incluye `sessionId`/ids de bloque y obliga a un mínimo de un bloque, impidiendo eliminar el último; además no distinguiría bloques nuevos de existentes. Se descarta.
- **Hacer `.extend()` sobre el esquema ya refinado:** en Zod conviene extender el objeto base antes de aplicar refinamientos; se extraen las piezas base para evitar acoplamientos y duplicación.
- **Confiar en `orderIndex` enviado por el cliente:** un cliente manipulado podría duplicar posiciones; el servidor deriva `orderIndex` del orden del array validado.

### 4. Actualización por identificador dentro de una transacción

`updateSession(input): Promise<SessionUpdateResult>` en `src/app/actions.ts` (con `type SessionUpdateResult = { saved: true } | { error: string }`) sigue este flujo:

1. `sessionUpdateSchema.safeParse(input)`; si falla devuelve `{ error: primer mensaje legible }` sin escribir.
2. En una única `db.transaction((tx) => { ... })`:
   - Busca la sesión con `eq(sessions.id, sessionId)` y `eq(sessions.athleteId, athleteId)`; si no existe, lanza un error controlado que provoca rollback.
   - Carga los `id` existentes de `throw_blocks` y `strength_blocks` de esa sesión. Verifica que todos los `id` recibidos (no nulos) existen en el conjunto correspondiente de esa sesión; si alguno falta o viene de otra sesión, lanza error y rollback.
   - Carga los 1RM del atleta (`athleteMaxes` de `athleteId`) en un `Map` si hay bloques de fuerza.
   - Actualiza la fila de `sessions` con los metadatos validados y `updatedAt: new Date()`; no modifica `athleteId`, `status` ni `createdAt`.
   - Para lanzamientos y fuerza:
     - Bloques con `id`: `UPDATE` limitado a `id` y `sessionId`, escribiendo los campos del formulario y `orderIndex: index`, sin tocar `createdAt` ni columnas no editables (`avgMarkM`, `bestAttemptNo`, `restSec`, `tempo`).
     - Bloques nuevos sin `id`: `INSERT` con `sessionId`, campos del formulario y `orderIndex: index`; para fuerza con `loadMode = "percent"` se calcula `weightKg` con `percentToKg(targetPercent, max)` si existe 1RM (si no existe, `weightKg: null`), y `targetPercent: null` en modo kg, igual que en `createSession`.
     - Bloques existentes cuyo `id` no aparece en el array: `DELETE` limitado a `sessionId` e `id`.
   - Los `orderIndex` se asignan por separado como `0..n-1` siguiendo el orden del array de lanzamientos y el de fuerza.
3. Si la transacción termina bien, invalida `/`, `/athletes/${athleteId}` (vía `refreshAthlete`) y `/athletes/${athleteId}/sessions/${sessionId}` y devuelve `{ saved: true }`.
4. Cualquier excepción de validación de negocio dentro de la transacción se convierte en `{ error }` controlado; cualquier error inesperado se registra con `console.error` y devuelve `{ error: "No se pudo guardar la sesión" }`. El rollback de SQLite deja la base como estaba.

La actualización por `id` preserva los campos que el formulario de creación/edición no expone y evita cambiar identificadores de bloques existentes. Los bloques nuevos reciben el `id` que asigne SQLite.

**Alternativas descartadas:**
- **Borrar todos los bloques e insertarlos de nuevo:** es más simple, pero regenera todos los `id`, pierde `createdAt` y elimina silenciosamente columnas no presentes en el formulario (`avgMarkM`, `bestAttemptNo`, `restSec`, `tempo`) al editar una sesión. Contradice el criterio de no perder datos existentes. Se descarta.
- **Actualizar sesión y bloques en operaciones separadas:** un fallo intermedio dejaría metadatos nuevos con bloques antiguos o huérfanos; la transacción única es obligatoria.
- **Validar pertenencia solo en la página:** una Server Action puede invocarse directamente; la comprobación de `sessionId` + `athleteId` y de ids de bloque debe repetirse en el servidor.
- **Bloqueo optimista con versión:** añadiría una columna/migración y no es necesario para un único entrenador; última escritura gana (ver riesgos).

### 5. Estado y finalización de sesión

No se cambia `markSessionCompleted`: sigue actualizando solo `status = "completada"` y `updatedAt` y no toca bloques, check-in ni molestias. El formulario de edición no envía ni modifica `status`; editar una sesión completada conserva su estado y permite corregir resultados. El botón «Marcar completada» permanece en el detalle cuando la sesión no está completada.

**Alternativas descartadas:**
- **Incluir `status` en `sessionUpdateSchema`:** ampliaría el alcance a reabrir/cancelar y permitiría que una edición común cambiara el estado sin querer. Se mantiene la acción explícita actual.

### 6. Recálculo y refresco de vistas

No se persisten totales ni 1RM estimados: `src/lib/metrics.ts` y las consultas calculan el tonelaje (`sets * reps * weightKg`), el 1RM estimado (`estimateOneRepMax(weightKg, reps)`), los intentos y el resumen semanal a partir de la base de datos. `updateSession` invalida las rutas y las páginas `force-dynamic` vuelven a consultar, por lo que:

- El detalle muestra inmediatamente los nuevos bloques, intentos, series, tonelaje y 1RM estimado.
- La ficha del atleta recalcula `getWeeklySummary` y `listSessions`; si cambia la fecha, la sesión aparece en la semana correspondiente según la semántica vigente (y la de #44 cuando se integre).
- El listado raíz se invalida mediante `refreshAthlete`.

**Alternativas descartadas:**
- **Guardar tonelaje o 1RM en columnas:** duplicaría datos derivados y exigiría migración y sincronización; se mantiene el cálculo en consultas/métricas.
- **Solo cerrar el formulario sin revalidar:** el usuario vería datos obsoletos en el detalle y en la ficha; se invalida explícitamente.

### 7. Sin migración de base de datos

No se genera migración Drizzle. Todas las columnas necesarias ya existen en `sessions`, `throw_blocks` y `strength_blocks`; la actualización usa `UPDATE`, `INSERT` y `DELETE` sobre el esquema actual y reutiliza `orderIndex`, claves foráneas, checks e índices existentes. No se añaden columnas para versionado ni para totales derivados. Si durante la implementación apareciera una necesidad de esquema, se generará la migración con `npm run db:generate` y se versionará en `drizzle/` antes de continuar.

### 8. UX mobile-first y accesibilidad

Se reutilizan los componentes y clases de `src/components/ui.tsx` (tema oscuro zinc, acento naranja, inputs de 44px+ en móvil, tarjetas responsive). El formulario mantiene etiquetas asociadas, `required`/`min`/`max` en campos, mensaje de error con contraste suficiente y estado de guardado deshabilitado. Los botones de reordenar/eliminar son `type="button"` para no enviar el formulario.

## Risks / Trade-offs

- **Pérdida de columnas no editables al actualizar un bloque** → Se actualiza por `id` y solo se escriben los campos del formulario; `avgMarkM`, `bestAttemptNo`, `restSec`, `tempo` y `createdAt` permanecen intactos. Escenario de verificación con valor centinela en esas columnas.
- **Manipulación de `athleteId`, `sessionId` o ids de bloque desde el cliente** → Se valida en servidor la pertenencia de la sesión y de cada bloque a la sesión, y se devuelve error controlado sin cambios; `athleteId` y `status` nunca se escriben desde el formulario de edición.
- **Ids de bloque duplicados en el payload** → Se rechazan antes de la transacción con un mensaje claro; de lo contrario dos filas del array intentarían escribir la misma fila y el `orderIndex` sería ambiguo.
- **Fallo de integridad (ejercicio/implemento inexistente, error de SQLite) a mitad de guardado** → La transacción revierte todo y la acción devuelve un mensaje genérico; no quedan metadatos nuevos con bloques antiguos.
- **Porcentaje de 1RM sin marca registrada** → Igual que en creación, `weightKg` queda `null` y el formulario/detalle muestran el aviso de falta de 1RM; no se inventa carga. Si la marca cambia más tarde, editar y guardar recalcula la carga del bloque de porcentaje.
- **Concurrencia entre dos pestañas** → SQLite con WAL y `busy_timeout` serializa escrituras, pero la última escritura gana; no hay bloqueo optimista ni migración. Es aceptable para un solo entrenador y queda fuera de alcance.
- **Divergencia entre creación y edición** → Esquemas base y componente de formulario compartidos; `createSession` conserva su contrato y se verifica que crear una sesión sigue funcionando.
- **Dependencia de #44/#45** → #46 reutiliza `isoDate` y las consultas existentes; la semántica de rango/estado del resumen es de #44 y la validación de fechas reales de #45. Las ramas se integran sin cambiar el alcance de cada issue; si #45 no está integrada, #46 mantiene la validación de patrón actual.
- **Sesiones existentes sin bloques** → La edición las abre, permite añadir bloques y guardar; eliminar todos los bloques también es válido y el detalle muestra el estado vacío existente.
