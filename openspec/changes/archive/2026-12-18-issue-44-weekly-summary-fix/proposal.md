# Proposal

## Why

El resumen semanal de un atleta (`getWeeklySummary` en `src/db/queries.ts`) calcula la carga acumulada filtrando únicamente con `date >= weekStart`, sin cota superior, y suma todos los bloques de entrenamiento sin comprobar el estado de la sesión. Por eso las tarjetas de la semana actual incluyen sesiones y check-ins de semanas futuras, y las sesiones `planificada` o `cancelada` inflan el volumen como si se hubieran realizado.

La issue [#44](https://github.com/tmmachine/throwers-app/issues/44) pide cerrar el rango de lunes a domingo y separar la carga completada de las sesiones meramente planificadas o canceladas.

## What Changes

- Añadir una utilidad `endOfWeekISO(weekStartISO)` en `src/lib/date.ts` que devuelve el domingo de la semana (lunes + 6 días) sin depender de la zona horaria del servidor.
- Modificar `getWeeklySummary` para usar el rango cerrado `weekStart <= date <= weekEnd` en sesiones, bloques de lanzamiento, bloques de fuerza y check-ins.
- Calcular los totales de carga (bloques, intentos, series y tonelaje) únicamente con sesiones en estado `completada`. Las sesiones `planificada` y `cancelada` no aportan volumen real.
- Devolver contadores separados de sesiones: `sessionCount` (planificadas + completadas, sin canceladas), `plannedCount` y `completedCount`. Las sesiones canceladas no se cuentan como realizadas ni como planificadas.
- Calcular las medias de check-in dentro del rango semanal. Los check-ins rápidos sin sesión (`sessionId IS NULL`) cuentan; los check-ins vinculados a una sesión solo cuentan si esa sesión está `completada`.
- Actualizar la ficha del atleta (`src/app/athletes/[athleteId]/page.tsx`) para que las tarjetas y etiquetas indiquen que la carga mostrada es la completada y para diferenciar sesiones planificadas y completadas.
- Actualizar la especificación de la nueva capacidad `training-summary`.

## Capabilities

### New Capabilities
- `training-summary`: resumen semanal de carga de entrenamiento con rango cerrado de lunes a domingo, volumen limitado a sesiones completadas, contadores de sesiones sin canceladas y medias de check-in acotadas a la semana.

### Modified Capabilities

(ninguna)

## Impact

- `src/lib/date.ts`: nueva utilidad de fin de semana.
- `src/db/queries.ts`: consulta y contrato de retorno de `getWeeklySummary`.
- `src/app/athletes/[athleteId]/page.tsx`: textos y contadores del resumen semanal.
- `openspec/changes/issue-44-weekly-summary-fix/specs/training-summary/spec.md`: especificación de la capacidad.
- Sin cambios de esquema, migraciones, dependencias ni código de autenticación, PWA o analítica.

## Out of Scope

- Cambiar `todayISO`/`startOfWeekISO` a una zona horaria configurable y deduplicar check-ins; eso corresponde a la issue [#45](https://github.com/tmmachine/throwers-app/issues/45).
- Histórico avanzado, gráficos o comparativas entre semanas ([#53](https://github.com/tmmachine/throwers-app/issues/53)).
- Autenticación ([#48](https://github.com/tmmachine/throwers-app/issues/48)), PWA/offline ([#52](https://github.com/tmmachine/throwers-app/issues/52)) y despliegue ([#54](https://github.com/tmmachine/throwers-app/issues/54)).
- Cambiar el significado de los estados de sesión o añadir estados nuevos.
- Modificar la UI de detalle de sesión o los formularios de creación/edición.
