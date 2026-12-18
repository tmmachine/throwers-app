# Proposal

## Why

Hoy solo existen `createSession`, `markSessionCompleted` y `deleteSession` en `src/app/actions.ts`. Una vez creada una sesión no se pueden corregir sus metadatos, añadir o quitar bloques ni completar los resultados reales sin eliminarla y recrearla; como la sesión tiene bloques e historial asociados, se pierde el identificador y el trabajo previo. El constructor de sesiones incluso indica que las marcas se podrán completar después, pero hoy ese camino no existe.

La issue [#46](https://github.com/tmmachine/throwers-app/issues/46) pide habilitar la edición completa de sesiones existentes desde su detalle, con guardado transaccional, validación en servidor y recálculo de las métricas visibles.

## What Changes

- Añadir una vista y un formulario de edición de sesión accesibles desde el detalle (`/athletes/[athleteId]/sessions/[sessionId]/edit`), mobile-first y coherentes con el modo oscuro actual.
- Permitir editar los metadatos de la sesión: fecha, tipo, fase, semana, ubicación, foco y notas, manteniendo `athleteId` y el estado de la sesión.
- Permitir añadir, editar, reordenar y eliminar bloques de lanzamiento y de fuerza de una sesión existente, conservando el orden (`orderIndex`) según la posición en el formulario.
- Extraer/refactorizar el formulario y los esquemas de validación compartidos entre creación y edición para no duplicar reglas de negocio.
- Implementar `updateSession` en `src/app/actions.ts`: valida la entrada con Zod en servidor, comprueba que la sesión pertenece al `athleteId` indicado, verifica que los bloques editados pertenecen a esa sesión y aplica todos los cambios en una única transacción SQLite; cualquier error revierte todo y devuelve un mensaje controlado.
- Actualizar los bloques existentes por identificador para no perder campos no editables en el formulario (`avgMarkM`, `bestAttemptNo`, `restSec`, `tempo`, `createdAt`) ni recrear innecesariamente filas; insertar los nuevos y eliminar los quitados.
- Recalcular al guardar el tonelaje, el 1RM estimado, el resumen semanal y el detalle de sesión a partir de los datos persistidos, invalidando las rutas afectadas.
- Mantener el botón para marcar la sesión como completada desde el detalle, sin que editar o completar elimine metadatos, bloques, check-in o molestias.
- Documentar en la especificación que los valores guardados son los datos definitivos de la sesión: cada guardado sustituye el plan anterior por los valores reales, sin comparación planificado/real ni histórico de versiones.
- Actualizar la nueva capacidad `session-management` en OpenSpec.

## Capabilities

### New Capabilities
- `session-management`: edición de metadatos de sesiones existentes, gestión de bloques de lanzamiento y fuerza con orden e integridad transaccional, finalización de sesión sin pérdida de datos y recálculo de métricas definitivas.

### Modified Capabilities

(ninguna)

## Impact

- Archivos de código previstos: `src/app/actions.ts`, `src/lib/validation.ts`, la página de detalle de sesión, una nueva página de edición y un componente cliente compartido para el formulario de sesión.
- Se reutilizan `src/db/schema.ts`, `src/db/queries.ts` y `src/lib/metrics.ts`; no se necesita migración porque todas las columnas, claves e índices requeridos ya existen (justificación en `design.md`).
- No se rompe `createSession`, `markSessionCompleted` ni `deleteSession`; las sesiones y datos existentes siguen siendo válidos.
- Sin nuevas dependencias, cambios de autenticación, PWA, analítica ni cambios de esquema.
- La semántica del resumen semanal (rango lunes-domingo y filtrado por estado completada) corresponde a la issue [#44](https://github.com/tmmachine/throwers-app/issues/44); esta propuesta solo asegura que, tras guardar, las vistas reflejen los datos persistidos según las consultas vigentes.

## Out of Scope

- Comparación planificado vs. real e historial o versiones de una sesión.
- Reabrir sesiones completadas o editar el estado desde el formulario; se mantiene la acción existente para marcar como completada.
- Autenticación y permisos ([#48](https://github.com/tmmachine/throwers-app/issues/48)); aquí solo se verifica la pertenencia `sessionId` + `athleteId` en servidor.
- PWA/offline ([#52](https://github.com/tmmachine/throwers-app/issues/52)), analítica y gráficos ([#53](https://github.com/tmmachine/throwers-app/issues/53)) o despliegue ([#54](https://github.com/tmmachine/throwers-app/issues/54)).
- Edición de atletas, catálogos de implementos/ejercicios o marcas 1RM.
- Añadir campos de bloque que hoy no están en el formulario de creación (`avgMarkM`, `bestAttemptNo`, `restSec`, `tempo`) o editar el check-in y las molestias desde este formulario.
