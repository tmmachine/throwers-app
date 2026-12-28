# Proposal

## Why

La aplicación registra sesiones, bloques de lanzamiento y fuerza, marcas y check-ins, pero solo ofrece el resumen de la semana actual en la ficha del atleta. No existe una vista histórica que permita ver la progresión de las mejores marcas, el tonelaje y 1RM estimado por ejercicio, ni la relación semanal entre carga de entrenamiento y estado físico. `AGENTS.md` menciona Recharts y el análisis como parte del propósito de la aplicación, pero `package.json` no incluye Recharts y no hay rutas de analítica.

La issue [#53](https://github.com/tmmachine/throwers-app/issues/53) pide incorporar esa capacidad como una ruta de análisis por atleta. Reutiliza la semántica ya implementada del resumen semanal de [#44](https://github.com/tmmachine/throwers-app/issues/44) (rango lunes-domingo cerrado y solo sesiones completadas para carga real), las fechas locales de [#45](https://github.com/tmmachine/throwers-app/issues/45), la autenticación de [#48](https://github.com/tmmachine/throwers-app/issues/48) y el diseño mobile-first en modo oscuro.

## What Changes

- Añadir la ruta `/athletes/[athleteId]/analytics` (`src/app/(protected)/athletes/[athleteId]/analytics/page.tsx`, dentro del layout protegido) y un enlace de acceso desde la cabecera de la ficha del atleta, con navegación de vuelta y sin modificar las rutas existentes.
- Implementar en servidor las consultas y agregaciones acotadas por atleta y periodo sobre SQLite/Drizzle, con un número constante de consultas (sin N+1) y props serializables para los componentes cliente de gráficos.
- Añadir tres bloques analíticos:
  - Progresión de lanzamientos: puntos por bloque de lanzamiento de sesiones completadas con `bestMarkM` no nula, filtrables por implemento y técnica, eje en metros, fechas en español y tooltip con intentos, nulos, RPE y notas cuando existan.
  - Evolución de fuerza: tonelaje semanal de sesiones completadas y 1RM estimado por ejercicio en kg reutilizando `estimateOneRepMax`, filtrable por ejercicio.
  - Carga semanal y readiness: intentos de lanzamiento, tonelaje, y medias semanales de energía, sueño y agujetas en semanas naturales lunes-domingo, usando solo sesiones completadas para carga, check-ins elegibles según [#44](https://github.com/tmmachine/throwers-app/issues/44) y sin fechas futuras.
- Añadir filtros en la URL (`period`, `implement`, `technique`, `exercise`) con valores por defecto, validación tolerante y opciones de catálogo; el periodo admite `4`, `8`, `12` semanas o `all`, con `8` por defecto. Los filtros se conservan entre cambios y no mezclan datos de otros atletas.
- Mostrar estados vacíos claros en español por sección, resúmenes textuales y tablas alternativas accesibles junto a los gráficos.
- Integrar Recharts en componentes cliente (`"use client"`), usando una versión 3.x estable compatible con React 19, Next.js 16 y TypeScript estricto; ningún componente cliente importa `better-sqlite3` ni código de servidor.
- Actualizar `README.md` con la nueva ruta, filtros, semántica temporal, dependencia y verificación, y añadir la capability `athlete-analytics` en OpenSpec.

## Capabilities

### New Capabilities
- `athlete-analytics`: análisis histórico por atleta con progresión de lanzamientos, fuerza/1RM estimado, carga semanal, readiness, filtros de periodo y catálogo, estados vacíos, resúmenes tabulares y separación servidor/cliente.

### Modified Capabilities

(ninguna)

## Impact

- **Archivos previstos:** `package.json` y `package-lock.json` (dependencia `recharts`), `src/app/(protected)/athletes/[athleteId]/analytics/page.tsx`, `src/app/(protected)/athletes/[athleteId]/page.tsx` (enlace "Análisis"), `src/components/analytics/*.tsx` (gráficos y contenedores cliente), `src/db/analytics.ts` (consultas y agregaciones de servidor), `src/lib/analytics.ts` (tipos serializables, parseo de filtros y cálculo de periodo), `README.md` y `openspec/changes/issue-53-analisis-historico-recharts/specs/athlete-analytics/spec.md`.
- **Reutilización:** `src/lib/date.ts` (`getAppTimeZone`, `todayISO`, `startOfWeekISO`, `endOfWeekISO` ya disponibles tras [#44](https://github.com/tmmachine/throwers-app/issues/44)/[#45](https://github.com/tmmachine/throwers-app/issues/45)), `src/lib/metrics.ts` (`estimateOneRepMax`, `formatKg`, `formatMeters`, `formatNumber`), `src/lib/constants.ts` y componentes UI existentes. No se modifica la semántica semanal.
- **Base de datos:** sin cambios de esquema ni migraciones previstas; se consultan `sessions`, `throw_blocks`, `strength_blocks`, `implements`, `exercises` y `readiness_logs` usando los índices existentes por atleta/fecha y por sesión/ejercicio/implemento. Si la implementación necesitara un índice, se generaría una migración Drizzle versionada.
- **Seguridad y privacidad:** todas las consultas están acotadas por `athleteId`; los filtros solo aceptan IDs de catálogo y enums validados, nunca IDs de sesiones/bloques; los componentes cliente reciben únicamente series agregadas y etiquetas del atleta seleccionado, sin acceso a SQLite. La ruta queda bajo la protección ya implementada de [#48](https://github.com/tmmachine/throwers-app/issues/48) (proxy y layout protegido con `requirePageSession()`), sin abrir accesos nuevos.
- **Rendimiento:** consultas fijas con agregación SQL para totales/medias, acotadas al periodo seleccionado; sin bucles de consultas por semana o ejercicio y sin cargar datos de otros atletas.
- **Compatibilidad:** React 19, Next.js 16 y TypeScript estricto; Recharts solo en cliente y sin `any` injustificado. No se rompen las rutas existentes ni los flujos de sesiones, marcas, check-in, auth, PWA o CI.
- **Verificación:** escenario manual reproducible con dos atletas y sesiones completadas, planificadas, canceladas y futuras, más `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh`.

## Out of Scope

- Predicciones, IA o recomendaciones automáticas de entrenamiento.
- Exportación a PDF/CSV ni informes imprimibles.
- Comparativas entre atletas, rankings o análisis en tiempo real.
- Rediseño de formularios de registro, cambios de esquema no justificados, PWA/offline ([#52](https://github.com/tmmachine/throwers-app/issues/52)) o cambios de autenticación ([#48](https://github.com/tmmachine/throwers-app/issues/48)).
- Caché offline de datos analíticos, notificaciones o analítica de uso.
- Modificar la semántica de fechas locales ([#45](https://github.com/tmmachine/throwers-app/issues/45)) ni la del resumen semanal ([#44](https://github.com/tmmachine/throwers-app/issues/44)); solo se consumen.
