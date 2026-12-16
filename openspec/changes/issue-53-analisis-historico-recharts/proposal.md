# Proposal

## Why

La aplicación cuenta con fichas de atleta y resúmenes semanales básicos, pero carece de herramientas visuales e históricas para analizar la progresión de marcas de lanzamientos, el volumen de fuerza y tonelaje, y la relación con el estado físico y las molestias a lo largo del tiempo. Issue #53 introduce vistas analíticas con gráficos basados en Recharts para dar a los atletas y entrenadores visibilidad completa de su evolución temporal.

## What Changes

- Se añade una nueva capacidad y ruta web para el análisis histórico por atleta bajo `src/app/athletes/[athleteId]/analytics/`.
- Se integra la biblioteca `recharts` (compatible con React 19 y Next.js 16) para renderizar gráficos interactivos en componentes cliente.
- Se implementan consultas de servidor optimizadas en Drizzle/SQLite para extraer series temporales de lanzamientos (`bestMarkM`), fuerza/tonelaje semanal, 1RM estimado y métricas de readiness (`readiness_logs` / `niggle_reports`).
- Se incluyen filtros por periodo temporal (4, 8, 12 semanas, todo el histórico) y por ejercicio/implemento.
- Se actualizan la documentación (`README.md`) y la especificación de OpenSpec.

## Capabilities

### New Capabilities
- `athlete-analytics`: Capacidades analíticas históricas y gráficos interactivos por atleta para lanzamientos, fuerza, carga de entrenamiento y estado físico.

### Modified Capabilities
- (Ninguna capability existente requiere modificación de requisitos fundamentales; se introduce una nueva capacidad independiente).

## Impact

- **Código:** Nuevos componentes de analítica en `src/components/analytics/`, helpers de consulta de analítica en `src/db/queries.ts` o módulo dedicado, y nueva página en `src/app/athletes/[athleteId]/analytics/page.tsx`.
- **Dependencias:** Adición de `recharts` en `package.json`.
- **Base de datos:** Sin cambios en el esquema principal (se aprovechan las tablas existentes `sessions`, `throw_blocks`, `strength_blocks`, `athlete_maxes`, `readiness_logs`, etc.).
- **Rendimiento / Seguridad:** Consultas agregadas en servidor y componentes cliente limpios sin importar `better-sqlite3` en el cliente.
