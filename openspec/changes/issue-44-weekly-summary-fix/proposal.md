# Proposal

## Why

El resumen semanal de un atleta (`getWeeklySummary` en `src/db/queries.ts`) actualmente calcula la carga acumulada filtrando únicamente con `date >= weekStart` y sumando todos los bloques de entrenamiento e intentos sin verificar el estado de la sesión. Esto provoca que sesiones planificadas para el futuro o canceladas inflen indebidamente las métricas y tarjetas de la semana actual con carga no completada.

## What Changes

- Modificar `getWeeklySummary` para utilizar un rango cerrado de fechas de lunes a domingo (`weekStart <= date <= weekEnd`) para sesiones, bloques de entrenamiento y check-ins, garantizando que ninguna sesión o dato fuera de esa semana contamine el resumen.
- Filtrar los cálculos de volumen (bloques de lanzamiento/fuerza, intentos, series, tonelaje) y medias de check-in para considerar únicamente sesiones con estado `completada`. Las sesiones en estado `planificada` o `cancelada` no deben sumar carga real.
- Ajustar los contadores y listados de sesiones del resumen semanal para excluir las canceladas y diferenciar claramente las sesiones planificadas de las completadas.
- Actualizar la interfaz de usuario en la página del atleta (`src/app/athletes/[athleteId]/page.tsx`) si es necesario para reflejar adecuadamente estas métricas de carga completada.

## Capabilities

### Modified Capabilities
- `development-workflow`: N/A (Se actualizará o añadirá spec de dominio si procede, o se creará/modificará spec en `openspec/specs/training-load/spec.md` o equivalente sobre control de carga y resúmenes semanales). Vamos a revisar qué specs existen o crear una nueva capacidad de dominio `training-summary`.

Wait, let's check existing specs using `npx @fission-ai/openspec@2.4.1 list --specs`.
Existing specs: `development-workflow`, `readme-troubleshooting`.
Let's introduce a new capability: `training-summary` for weekly summaries and load control.

- `training-summary`: Gestión del resumen semanal de carga de entrenamiento de los atletas, filtrado por rango de fechas estricto (lunes a domingo) y restricción de volumen a sesiones completadas.

## Impact

- `src/db/queries.ts`: actualización de la consulta `getWeeklySummary`.
- `src/app/athletes/[athleteId]/page.tsx`: presentación de los datos del resumen semanal de carga.
- Nueva especificación en `openspec/specs/training-summary/spec.md`.
