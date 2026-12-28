# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `package.json` incluye Next.js `16.5.3`, React `19.3.1`, Drizzle ORM, `better-sqlite3` y Zod `4.6.7`, pero no Recharts ni ninguna librería de gráficos. `npm run check` ejecuta lint, typecheck y build.
- `src/app/(protected)/athletes/[athleteId]/page.tsx` es un Server Component `force-dynamic` con enlaces a `maxes`, `sessions/new` y detalle de sesiones; muestra el resumen semanal actual y check-in rápido, pero no tiene enlace ni vista histórica.
- `src/db/schema.ts` y `src/db/queries.ts`:
  - `sessions` tiene `id`, `athleteId`, `date` (`YYYY-MM-DD`), `status` (`planificada`/`completada`/`cancelada`), con índice `(athleteId, date)`.
  - `throwBlocks` tiene `sessionId`, `implementId`, `technique`, `attempts`, `fouls`, `bestMarkM` (nullable), `rpe` (nullable), `notes` (nullable), `orderIndex`.
  - `strengthBlocks` tiene `sessionId`, `exerciseId`, `sets`, `reps`, `loadMode`, `targetPercent`, `weightKg` (nullable), `rpe`. En `createSession` (`src/app/actions.ts`) los bloques en modo porcentaje ya guardan `weightKg` resuelto con `percentToKg`; si no había 1RM, queda `null`.
  - `readinessLogs` tiene `athleteId`, `sessionId` (nullable), `date`, `energy`, `sleepQuality`, `stress`, `soreness`, con índice `(athleteId, date)`. El check-in rápido de la ficha no envía `sessionId`.
- `src/lib/metrics.ts` expone `estimateOneRepMax(weightKg, reps)` (Epley redondeado a 0,5 kg), `blockTonnage`, `percentToKg` y formateadores `formatKg`, `formatMeters`, `formatNumber` con locale `es-ES`.
- `src/lib/date.ts` ya implementa `APP_TIMEZONE` (por defecto `Europe/Madrid`), validación de fechas, `todayISO()`, `startOfWeekISO()` y `endOfWeekISO()` tras [#44](https://github.com/tmmachine/throwers-app/issues/44)/[#45](https://github.com/tmmachine/throwers-app/issues/45); `getWeeklySummary` ya aplica rango lunes-domingo cerrado y solo sesiones completadas. Este change consume esas utilidades y semántica, sin duplicarlas.
- [#48](https://github.com/tmmachine/throwers-app/issues/48) ya está implementado: `src/proxy.ts` protege las rutas de datos y `src/app/(protected)/layout.tsx` exige sesión con `requirePageSession()`. La nueva página debe vivir bajo `src/app/(protected)/athletes/[athleteId]/analytics/page.tsx` para heredar ese layout y protección. [#52](https://github.com/tmmachine/throwers-app/issues/52) es PWA/offline y no condiciona esta vista.

## Goals / Non-Goals

**Goals:**
- Ofrecer una vista histórica por atleta accesible desde su ficha, con navegación de vuelta y filtros persistentes en URL.
- Graficar progresión de lanzamientos (`bestMarkM`), tonelaje semanal y 1RM estimado por ejercicio, y relación semanal entre carga y readiness.
- Respetar la semántica de semanas lunes-domingo, sesiones completadas, fechas locales y exclusión de fechas futuras de [#44](https://github.com/tmmachine/throwers-app/issues/44)/[#45](https://github.com/tmmachine/throwers-app/issues/45).
- Ejecutar consultas y agregaciones en servidor, pasar props serializables y usar Recharts solo en componentes cliente.
- Evitar consultas N+1, fugas de datos entre atletas y cualquier dependencia de SQLite en cliente.
- Garantizar estados vacíos, resúmenes textuales/tablas accesibles, responsive mobile-first y modo oscuro.

**Non-Goals:**
- Predicciones, recomendaciones, exportación, comparativas entre atletas, rankings o tiempo real.
- Cambiar formularios de registro, autenticación, PWA/offline o el esquema sin necesidad justificada.
- Implementar tests unitarios con un framework nuevo si el repositorio no lo tiene; la verificación será reproducible con escenario manual más los checks existentes.

## Decisions

### 1. Ruta, navegación y modelo de filtros en URL

Se crea `src/app/(protected)/athletes/[athleteId]/analytics/page.tsx` como Server Component `export const dynamic = "force-dynamic"`, dentro del route group `(protected)` para heredar cabecera, logout y `requirePageSession()`. Valida que `athleteId` sea un entero positivo, carga el atleta con `getAthlete` y devuelve `notFound()` si no existe; nunca acepta IDs de sesiones, bloques o check-ins por URL.

La ficha del atleta añade un enlace «Análisis» en la cabecera (junto a «Marcas 1RM» y «+ Definir entrenamiento») hacia `/athletes/${athleteId}/analytics`. La página de análisis incluye un enlace «← Volver al atleta» hacia `/athletes/${athleteId}`.

Los filtros viven en query params y se renderizan en un `<form method="get">` con un botón «Aplicar filtros» y un enlace «Limpiar» a la ruta base. Un único formulario envía todos los campos, por lo que cambiar un filtro conserva los demás; el botón atrás del navegador restaura la URL y sus resultados. No se usa estado cliente para filtros ni `fetch` en cliente.

| Param | Valores admitidos | Defecto | Alcance |
| --- | --- | --- | --- |
| `period` | `4`, `8`, `12`, `all` | `8` | Todas las secciones |
| `implement` | ID entero positivo de implemento activo | vacío (todos) | Gráfico de lanzamientos |
| `technique` | valor de `THROW_TECHNIQUES` | vacío (todas) | Gráfico de lanzamientos |
| `exercise` | ID entero positivo de ejercicio activo | vacío (todos) | Sección de fuerza (tonelaje y 1RM) |

El parseo se hace en servidor en `src/lib/analytics.ts`:

- `period` inválido o ausente se normaliza a `8`.
- `implement`/`exercise` se aceptan solo si son enteros positivos presentes en las opciones cargadas de `listImplements()`/`listExercises()`; en caso contrario se normalizan a vacío (todos).
- `technique` se acepta solo si pertenece a `THROW_TECHNIQUES`; en caso contrario se normaliza a vacío.
- Los valores inválidos nunca lanzan una excepción ni rompen la página; los filtros válidos restantes se conservan.
- Las opciones de implementos/ejercicios proceden de los catálogos activos (`listImplements()`, `listExercises()`) y las técnicas de `THROW_TECHNIQUES`: son etiquetas genéricas, no datos de otro atleta. Todas las consultas de datos están además filtradas por `athleteId`.

Alcance explícito de filtros: `period` afecta a todas las series; `implement` y `technique` solo al gráfico de lanzamientos; `exercise` solo a tonelaje/1RM. Los gráficos de carga total y readiness siempre reflejan toda la carga completada del atleta en el periodo, independientemente del filtro de implemento/ejercicio, para no alterar el significado de «carga total»; la UI lo indica cerca de los filtros. Alternativa descartada: aplicar el filtro de implemento a los intentos de carga, porque ocultaría parte de la carga real y confundiría la lectura de readiness. Alternativa descartada: filtros solo en estado React cliente, porque se pierden al recargar/compartir URL y favorecen estados inconsistentes.

### 2. Semántica temporal y cálculo del periodo

Se reutilizan las utilidades de fecha compartidas: `todayISO()` y `startOfWeekISO()` de [#45](https://github.com/tmmachine/throwers-app/issues/45) y `endOfWeekISO()` de [#44](https://github.com/tmmachine/throwers-app/issues/44), con `APP_TIMEZONE` por defecto `Europe/Madrid`. Las fechas de `sessions.date` y `readinessLogs.date` son cadenas de calendario `YYYY-MM-DD` sin hora; los cálculos de semana se hacen con aritmética UTC sobre esas cadenas para no depender de la zona del servidor.

Reglas:

- **Semana natural:** cada cubo semanal abarca el intervalo cerrado `[weekStart, weekEnd]`, de lunes a domingo (`weekStart = startOfWeekISO(dateISO)`, `weekEnd = endOfWeekISO(weekStart)`). No se usan ventanas móviles de 7 días.
- **Sin futuro:** ninguna consulta incluye `date > todayISO()` ni sesiones con fecha futura, aunque estuvieran marcadas como completadas por error. El límite superior de datos es siempre `min(periodEnd, today)`.
- **Periodo `N` (4, 8, 12):** la semana actual cuenta como una de las `N`; `periodStart` es el lunes de la semana actual menos `(N - 1) * 7` días y `periodEnd` el domingo de la semana actual. La semana actual puede quedar parcial y se marca «En curso» en tooltip/tabla; solo incluye sesiones completadas con fecha hasta hoy. Alternativa descartada: excluir la semana actual, porque ocultaría sesiones ya completadas que el atleta espera ver; se acota por `today` para no introducir fechas futuras.
- **Periodo `all`:** incluye todo el histórico del atleta con `date <= today` sin cota inferior; para las series semanales, los cubos se generan desde el lunes de la fecha más antigua relevante (sesión completada o check-in elegible) hasta la semana actual.
- **Cubos continuos:** en las series semanales (carga, readiness, tonelaje) se generan todas las semanas del rango, incluidas las intermedias sin datos: carga/tonelaje con `0` y medias de readiness con `null` (nunca `0`). Así las ausencias no se confunden con valores reales; si no hay ningún dato en el periodo, cada sección muestra su estado vacío.
- **Formatos:** fechas y semanas se formatean en español (`es-ES`) con `timeZone: "UTC"` sobre la fecha de calendario. El servidor precalcula las etiquetas de eje (`dateLabel`, `weekLabel`) para evitar diferencias de hidratación; los tooltips reciben además la fecha ISO y el rango semanal. Números con `Intl.NumberFormat("es-ES")`; se reutilizan `formatKg`, `formatMeters`, `formatNumber`.
- **Dependencia de orden:** [#44](https://github.com/tmmachine/throwers-app/issues/44) y [#45](https://github.com/tmmachine/throwers-app/issues/45) ya están fusionados; #53 consume `APP_TIMEZONE`, `todayISO`, `startOfWeekISO` y `endOfWeekISO` sin redefinirlas ni cambiar su semántica.

Que cuentan para cada métrica:

- `sessions.status = 'completada'` para lanzamientos, fuerza, tonelaje, intentos y 1RM.
- Para readiness se aplica la regla de [#44](https://github.com/tmmachine/throwers-app/issues/44): check-ins del atleta dentro del rango semanal y `date <= today`; cuentan los check-ins rápidos con `sessionId IS NULL` y los vinculados a una sesión solo si esa sesión está `completada`. Los vinculados a sesiones `planificada`/`cancelada` no cuentan. La unicidad diaria de check-ins rápidos la garantiza [#45](https://github.com/tmmachine/throwers-app/issues/45); #53 no duplica esa deduplicación.

### 3. Progresión de lanzamientos

Consulta de servidor (una consulta fija, sin N+1): `throw_blocks` unido a `sessions` e `implements`, filtrando:

- `sessions.athleteId = athleteId`
- `sessions.status = 'completada'`
- `sessions.date` dentro de `[periodStart, min(periodEnd, today)]` (o `<= today` si `all`)
- `throw_blocks.bestMarkM IS NOT NULL`
- opcionalmente `implementId` y `technique`
- orden por `sessions.date ASC`, `sessions.id ASC`, `throw_blocks.orderIndex ASC`, `throw_blocks.id ASC`.

Cada bloque que cumple se convierte en un punto serializable:

```ts
type ThrowPoint = {
  key: string;            // `${sessionId}-${blockId}`
  dateISO: string;
  dateMs: number;         // medianoche UTC de dateISO, para eje temporal
  dateLabel: string;      // fecha en español preformateada en servidor
  implementId: number;
  implementName: string;
  technique: string;
  techniqueLabel: string;
  bestMarkM: number;
  attempts: number;
  fouls: number;
  rpe: number | null;
  notes: string | null;
};
```

Se incluyen todos los bloques con marca válida (no se agrupan perdiendo detalle): un bloque es un punto, ordenado cronológicamente. El componente cliente usa un gráfico de puntos/líneas (`ScatterChart` o `LineChart` con puntos; tipo numérico en x para respetar la separación temporal y eje y en metros). Cuando no hay filtro de implemento se dibuja una serie por implemento con color y leyenda; si se filtra, una única serie. La técnica se aplica como filtro combinado (AND) con implemento. Si dos bloques comparten fecha, aparecen como puntos distintos en la misma x; el tooltip identifica sesión, implemento, técnica y bloque.

Tooltip: fecha en español, implemento, técnica, marca en metros, intentos, nulos y RPE/notas solo si no son `null` (sin mostrar «null»). Eje y en metros con etiqueta de unidad; eje x con fechas en español. Alternativa descartada: agrupar por sesión tomando solo el máximo, porque perdería intentos/nulos/RPE/notas de otros bloques y dificultaría el tooltip; se conserva cada bloque y se ofrece tabla completa como alternativa.

Resumen textual y tabla: total de bloques graficados, mejor marca del periodo, última marca y tabla accesible con columnas Fecha, Implemento, Técnica, Marca (m), Intentos, Nulos, RPE y Notas (mostrando «—» en ausencias). Si hay bloques en el filtro/periodo pero todos tienen `bestMarkM` nula, el gráfico muestra estado vacío «No hay marcas registradas para estos filtros» y lo indica en el resumen; si no hay bloques, «Sin lanzamientos completados en este periodo».

### 4. Fuerza: tonelaje semanal y 1RM estimado

Dos consultas fijas (no N+1):

1. **Tonelaje semanal agregado en SQL:** suma `sets * reps * coalesce(weightKg, 0)` de `strength_blocks` unida a `sessions`, filtrando atleta, `status = 'completada'`, rango de fechas y, si hay filtro, `exerciseId`. Se agrupa por semana natural (lunes-domingo) en SQL o por fecha de sesión y se agrega en servidor; el resultado se asigna a los cubos semanales continuos del periodo. Fórmula y tratamiento de nulos idénticos a `blockTonnage`/`getWeeklySummary`: un bloque sin `weightKg` o con valor `<= 0` aporta `0`; los bloques en modo porcentaje usan el `weightKg` ya resuelto al guardar. Se redondea a 1 decimal solo para presentación (`formatKg`/número es-ES). Si hay filtro de ejercicio, el tonelaje es de ese ejercicio; si no, es el total de todos los ejercicios en kg.
2. **1RM estimado:** se consultan los bloques de fuerza de sesiones completadas en el rango (y filtro de ejercicio si existe) con `weightKg > 0` y `reps > 0`. La estimación se calcula **en servidor** llamando a `estimateOneRepMax(weightKg, reps)` de `src/lib/metrics.ts`, nunca en cliente ni duplicando la fórmula en SQL. Para cada `(sessionId, exerciseId)` se toma el máximo 1RM estimado entre los bloques de esa sesión/ejercicio (si hay varios bloques del mismo ejercicio en la sesión). Cada punto incluye `sessionId`, `dateISO`, `dateMs`, `dateLabel`, `exerciseId`, `exerciseName`, `oneRepMaxKg`, `weightKg`, `reps`, `sets` y `rpe` (nullable); se ordena por fecha y sesión. Si no hay filtro de ejercicio se dibuja una línea por ejercicio con datos; si hay filtro, una sola línea. El tooltip muestra fecha, ejercicio, 1RM estimado en kg y, si existen, peso × repeticiones y RPE.

Por qué dos consultas: el tonelaje se agrega en SQL para evitar traer y sumar todos los bloques, mientras que el 1RM debe reutilizar exactamente la función TypeScript `estimateOneRepMax` (redondeo a 0,5 kg) para no divergir del resto de la app; los volúmenes por atleta/periodo son pequeños y el número de consultas es constante. Alternativa descartada: replicar Epley en SQL, porque duplicaría la fórmula y podría desalinearse; alternativa descartada: calcular todo en cliente, porque viola la separación servidor/cliente y expondría filas crudas innecesarias.

Gráficos: barras/líneas para tonelaje semanal con eje kg y línea(s) para 1RM estimado con eje kg, ambos en componentes cliente. Resumen textual y tabla: tonelaje total y última semana con datos, 1RM más reciente/máximo por ejercicio, y tabla por semana (Tonelaje kg) y por sesión/ejercicio (1RM estimado kg, peso, reps, RPE). Estados vacíos independientes: «Sin fuerza completada en este periodo» si no hay bloques; «Sin datos suficientes para estimar 1RM (se requiere peso y repeticiones válidos)» si hay bloques pero ninguno con `weightKg > 0` y `reps > 0`.

### 5. Carga semanal y readiness

Se calculan por semana natural lunes-domingo en el periodo, con `date <= today` y solo sesiones completadas para carga:

- `throwAttempts`: `sum(throw_blocks.attempts)` de bloques de sesiones completadas del atleta en la semana (todos los implementos/técnicas).
- `tonnageKg`: misma fórmula y filtro de sesiones completadas que el resumen semanal corregido en [#44](https://github.com/tmmachine/throwers-app/issues/44), para todos los ejercicios.
- `avgEnergy`, `avgSleep`, `avgSoreness`: medias SQL de `readiness_logs.energy`, `readiness_logs.sleepQuality` y `readiness_logs.soreness` de check-ins elegibles según la regla de #44/#45 (atleta, fecha en la semana y `<= today`, `sessionId IS NULL` o sesión vinculada `completada`). Si no hay valores en la semana, la media es `null`; nunca se imputa 0. Se redondea a 1 decimal para presentar (`formatNumber`). El campo `systemic stress` no forma parte de esta serie porque la issue pide energía/sueño/agujetas; no se inventa.

Dos consultas fijas y acotadas: una de agregados de intentos/tonelaje por semana y otra de medias de readiness por semana (o una por métrica si se prefiere claridad, siempre sin bucles por semana). Los cubos semanales continuos rellenan semanas sin datos con `throwAttempts: 0`, `tonnageKg: 0`, medias `null`.

Presentación: dos gráficos en la misma sección para mantener legibilidad mobile-first:

- **Carga semanal:** barras para intentos de lanzamiento (eje izquierdo, intentos) y línea para tonelaje (eje derecho, kg), con leyenda y unidades explícitas.
- **Readiness semanal:** líneas para energía, sueño y agujetas (escala 1-5) con colores accesibles, patrones de trazo/marcadores distintos, `connectNulls={false}` y leyenda; los huecos sin check-in se ven como ausencia, no como 0.

Tooltip conjunto por semana con rango lunes-domingo en español, intentos, tonelaje en kg y las tres medias (o «—» si son `null`). Resumen textual y tabla semanal con columnas Semana (lunes-domingo), Intentos, Tonelaje (kg), Energía, Sueño, Agujetas y marca «En curso» si la semana actual no ha terminado. Estado vacío: si no hay sesiones completadas ni check-ins elegibles en el periodo, «Sin datos de carga o readiness en este periodo»; si hay carga pero no readiness, el gráfico de readiness muestra «Sin check-ins en este periodo» sin ocultar el de carga.

### 6. UI, accesibilidad y responsive

- Layout mobile-first con contenedores `max-w-6xl`, secciones apiladas en móvil y rejilla de dos columnas en pantallas grandes cuando aporte; se reutilizan `Card`, `SectionTitle`, `EmptyState` y estilos oscuros existentes (`zinc`, acento naranja).
- Cada gráfico se envuelve en un contenedor con altura fija/responsive (`ResponsiveContainer width="100%" height={...}`) y ancho mínimo 0 para evitar desbordes; leyendas con wrap, tooltips con fondo oscuro y texto claro, ejes con ticks legibles y unidades.
- No se depende solo del color: cada serie tiene color de contraste alto, patrón de trazo/marcador distinto y leyenda textual; además cada sección incluye tabla alternativa visible (o en `<details>` abierto por defecto) con `<caption>`, `<th scope="col">` y unidades, navegable con teclado y lector de pantalla.
- Cada gráfico lleva `role="img"` y `aria-label` con un resumen en español (por ejemplo, número de puntos y periodo); las tablas son la alternativa textual completa.
- Etiquetas, títulos, estados vacíos, botones y mensajes en español; formateo `es-ES`; sin `any` en props/tipos de Recharts.
- Los filtros se muestran en una tarjeta superior con labels asociados (`htmlFor`/`id`) y un botón «Aplicar filtros»; en móvil los selects ocupan el ancho disponible.

### 7. Recharts: versión, dependencia y separación cliente/servidor

Se añade `recharts` a `dependencies` en `package.json` (y `package-lock.json`). Se elige la última versión estable de la línea **3.x** que declare compatibilidad con React 19 en sus `peerDependencies` y compile con Next.js 16; la versión exacta quedará fijada en `package.json`/lockfile al implementar y se verificará con `npm run check`. Si la última 3.x no fuera compatible con React 19/Next 16, se selecciona la versión estable más reciente que sí lo sea y se documenta en la PR.

Justificación frente a alternativas:

- **Recharts (requerido por la issue):** componentes React declarativos, `ResponsiveContainer`, tooltips y tipos TypeScript; evita construir ejes/escalas manualmente.
- **Chart.js / ECharts:** añaden otra dependencia con ciclo de vida imperativo y no aportan ventaja para gráficos React pequeños; se descartan.
- **SVG propio:** evitaría dependencia pero multiplicaría código de escalas, ejes, leyendas y tooltips accesibles; se descarta.
- **Recharts 2.x:** sus peers pueden no cubrir React 19; se prefiere 3.x compatible.

Separación estricta:

- `src/db/analytics.ts` es módulo de servidor; solo se importa desde el Server Component de la página. Contiene consultas Drizzle y agregaciones; no se importa desde archivos con `"use client"`.
- `src/lib/analytics.ts` contiene tipos serializables, parseo de filtros y cálculo de periodo; es puro y no importa `better-sqlite3`.
- `src/components/analytics/*.tsx` llevan `"use client"` y solo importan `recharts`, React y tipos/utilidades puras de formato; no importan `src/db`, `better-sqlite3`, `fs` ni variables de entorno de servidor.
- La página pasa únicamente arrays/objetos planos con strings, numbers, booleans y nulls (sin `Date`, funciones, clases, ResultSets ni filas Drizzle). Las etiquetas de fecha/número se preformatean en servidor para evitar desajustes de hidratación.
- Recharts se renderiza dentro de contenedores de tamaño definido para evitar problemas de medición en SSR/cliente; si Next 16/React 19 presenta avisos de hidratación con `ResponsiveContainer`, se encapsula la carga en un componente cliente con dimensiones fijas o importación dinámica `ssr: false` desde un módulo cliente, sin afectar las consultas de servidor.

### 8. Capa de datos, rendimiento, privacidad y autenticación

- `src/db/analytics.ts` expone funciones tipadas que reciben `athleteId`, periodo y filtros ya validados: series de lanzamientos, tonelaje semanal, puntos de 1RM, carga semanal y readiness, y resúmenes. El número de consultas es constante y no depende de semanas, ejercicios ni puntos; no hay consultas dentro de bucles.
- Todas las consultas filtran por `athleteId` en `sessions` o `readinessLogs` y hacen `innerJoin`/`leftJoin` a `sessions` comprobando también el atleta cuando corresponde; los filtros de ejercicio/implemento solo restringen por catálogo y nunca relajan el filtro de atleta. La ruta no acepta IDs de sesiones, bloques, check-ins ni `athleteId` de otro atleta en filtros.
- Se usan los índices existentes: `(athleteId, date)` en `sessions` y `readinessLogs`, `sessionId` en `throwBlocks`/`strengthBlocks`, `implementId` y `exerciseId`. No se prevé cambio de esquema; si un `EXPLAIN QUERY PLAN` mostrara necesidad de índice, se generaría migración Drizzle versionada y se actualizaría `design.md`/spec antes de implementar.
- No se añaden variables de entorno. Se reutilizan `APP_TIMEZONE` (#45) y, si existe, la protección de #48; la ruta bajo `/athletes/[athleteId]` hereda el bloqueo de sesión. No se cachean respuestas ni se escribe en IndexedDB/localStorage; no se toca PWA (#52).
- Límite razonable de datos: el periodo acota las consultas; `all` carga el histórico del atleta seleccionado (volumen propio de un atleta) con una sola consulta por serie, sin seleccionar columnas innecesarias ni datos de otros atletas. Los textos de notas solo se envían al cliente para los bloques del atleta seleccionado en el periodo/filtro.

### 9. Documentación y verificación

`README.md` añade la ruta `/athletes/[athleteId]/analytics` en la sección de rutas y una sección breve de analítica con: gráficos, filtros y sus alcances, semántica de semanas lunes-domingo y exclusión de futuro, check-ins elegibles, estados vacíos/tablas, dependencia Recharts y separación servidor/cliente, y limitaciones (sin offline/predicciones/exportación). La spec `athlete-analytics` describe el comportamiento completo.

Verificación reproducible planificada:

1. `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh`; comprobar que `recharts` queda en `package.json`/lockfile y que no hay `any` injustificado.
2. Preparar dos atletas (A y B) con datos:
   - Atleta A: sesiones en semanas anteriores y en la semana actual, con sesiones `completada`, `planificada`, `cancelada` y una sesión `completada` con fecha futura; bloques de lanzamiento con distintos implementos/técnicas, marcas nulas y no nulas, intentos/nulos/RPE/notas; bloques de fuerza en kg y en porcentaje con/sin 1RM; check-in rápido diario y check-in vinculado a sesión completada/planificada/cancelada.
   - Atleta B: datos de lanzamiento/fuerza/readiness en las mismas fechas para detectar mezclas.
3. Abrir `/athletes/A` → enlace «Análisis» → `/athletes/A/analytics`; comprobar enlace de vuelta, título, filtros y carga de gráficos sin errores de consola/hidratación.
4. Verificar series: lanzamientos muestra solo bloques con `bestMarkM` de sesiones completadas de A dentro del periodo/filtros y tooltip con intentos/nulos/RPE/notas; fuerza muestra tonelaje semanal y 1RM con `estimateOneRepMax` solo de sesiones completadas; carga/readiness muestra semanas lunes-domingo continuas, medias correctas, sin fechas futuras ni sesiones planificadas/canceladas, check-ins de sesiones no completadas excluidos y check-ins rápidos incluidos. Los datos de B nunca aparecen al navegar con filtros de A.
5. Probar periodos `4`, `8`, `12`, `all`, filtros combinados de implemento/técnica y ejercicio, valores inválidos en URL (por ejemplo `period=foo`, `exercise=999999`, `technique=invalida`) y botón atrás/recarga: los filtros válidos se conservan, los inválidos se normalizan y no rompen la página ni la selección.
6. Comprobar estados vacíos en un atleta sin datos o con filtros sin resultados, resúmenes y tablas alternativas, leyendas/unidades, responsive móvil y contraste en modo oscuro; inspeccionar el bundle/archivos cliente para confirmar que `better-sqlite3` no se importa en componentes cliente ni en `src/components/analytics`.

## Risks / Trade-offs

- **Incompatibilidad o avisos de Recharts 3.x con React 19/Next 16** → Se verifica la versión estable 3.x con peers compatibles antes de fijarla, se ejecuta `npm run build`/`npm run check` y se comprueba consola/hidratación; si aparecen problemas de SSR con `ResponsiveContainer`, se encapsula en componente cliente con dimensiones fijas o carga dinámica `ssr: false`, manteniendo Recharts solo en cliente.
- **Aumento del bundle de la ruta** → Recharts solo se importa desde componentes cliente de `/analytics` (Next lo separa por ruta); si el tamaño es alto, se puede cargar dinámicamente el contenedor de gráficos sin afectar las consultas de servidor.
- **Desajustes de fechas por zona horaria/DST** → Se consumen `todayISO`/`startOfWeekISO`/`endOfWeekISO` de #44/#45, se trabaja con cadenas de calendario y aritmética UTC, y se formatea con `timeZone: "UTC"`; se prueba cerca de domingo/lunes y con `APP_TIMEZONE` por defecto.
- **Mezcla de datos entre atletas o filtros manipulados** → Todas las consultas filtran `athleteId`; los filtros se validan contra catálogos/enums y se normalizan de forma tolerante; las opciones son etiquetas de catálogo, no datos de otro atleta; se prueba con dos atletas y parámetros inválidos.
- **Interpretación divergente de «semana cerrada» o check-ins** → Se define explícitamente en spec/design: intervalos lunes-domingo, periodo con semana actual incluida y acotada a hoy, sin futuro; se reutiliza la regla de readiness de #44 y la unicidad de #45. Si #44/#45 no están integrados, se respeta su diseño y se resuelve el merge sin duplicar lógica.
- **Consultas pesadas en `all` con históricos largos** → Pocas consultas acotadas por atleta, agregación SQL para totales/medias y selección de columnas necesarias; el histórico de un atleta es manejable en SQLite. Si creciera, se podría añadir paginación o índices en un change posterior, no en silencio.
- **Errores de redondeo entre SQL, `estimateOneRepMax` y UI** → El tonelaje usa la misma fórmula que `blockTonnage`/resumen semanal y el 1RM usa la función existente en servidor; el redondeo de presentación se hace con helpers es-ES y la tabla muestra los valores exactos presentados.
- **Gráficos poco accesibles o confusos en móvil** → Paleta contrastada, patrones/marcadores además de color, leyendas con wrap, alturas y tooltips legibles, tablas alternativas completas y pruebas en viewport móvil.
- **Dependencia de terceros y cadena de suministro** → Se fija versión exacta en lockfile desde npm, sin CDN; se revisa que no se añadan otras dependencias.
- **Riesgo de exponer datos si #48 no está implementado** → El change no implementa autenticación; cuando #48 esté integrado, la ruta hereda la protección por estar bajo `/athletes/[athleteId]`. La PR de #53 debe verificar que no se añade ninguna exclusión pública en proxy ni acceso directo a SQLite y que la página sigue el patrón de las demás páginas del atleta.
- **Expectativa de exportaciones o predicciones** → Quedan explícitamente fuera de alcance y documentadas en README/spec; se podrán planificar en issues posteriores.
