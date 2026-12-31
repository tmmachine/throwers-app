# Proposal

**Issue:** #47 — https://github.com/tmmachine/throwers-app/issues/47

## Why

Las acciones de servidor, la gestión de marcas 1RM y la creación de bloques de fuerza actuales presentan vulnerabilidades de validación, reescritura innecesaria de fechas y manejo de cargas porcentuales o sin peso externo que pueden corromper datos o desorientar al usuario. Es necesario endurecer las validaciones con Zod en todas las Server Actions, verificar la pertenencia de los datos por atleta, corregir la actualización de 1RM, evitar bloques porcentuales sin 1RM y mostrar correctamente las cargas sin peso externo (`weightKg = 0`).

## What Changes

- **Modificación en Server Actions**: Todas las Server Actions de datos existentes (`createAthlete`, `createSession`, `updateSession`, `saveMaxes`, `saveReadiness`, `addNiggle`, `resolveNiggle`, `markSessionCompleted`, `deleteSession`) validarán rigurosamente la entrada con Zod manteniendo la exigencia de sesión válida de #48 y comprobarán la existencia y pertenencia del atleta, sesión o marca.
- **Gestión de marcas 1RM**: `saveMaxes` solo actualizará la fecha `testedAt` de las marcas cuyo valor numérico realmente cambie; se rechazarán valores menores o iguales a 0 o no válidos.
- **Validación de bloques de fuerza en porcentaje**: Se rechazará en servidor e impedirá en UI la creación o edición de bloques con `loadMode = "percent"` cuando el atleta no disponga de una 1RM registrada para ese ejercicio (evitando `weightKg = null`).
- **Visualización de cargas sin peso externo**: Los bloques en modo `kg` con `weightKg = 0` se mostrarán como "Sin carga externa", tonelaje 0 y sin estimación de 1RM con valor 0 kg (no existe un modo `bodyweight` en el esquema).

## Capabilities

### New Capabilities
- `data-validation-and-safety`: Validación centralizada con Zod, verificación de pertenencia atleta-datos y robustez en 1RM y bloques de fuerza en Server Actions y UI.

### Modified Capabilities
- `session-management`: Se añade el requisito de rechazar bloques porcentuales sin 1RM del atleta en `createSession`/`updateSession`.

## Out of Scope

- Autenticación de usuarios, roles y permisos (#48 ya implementada; este change mantiene la comprobación de sesión existente).
- Histórico de marcas 1RM más allá de conservar `testedAt` en las no modificadas.
- PWA, analítica o rediseño completo de formularios.
- Cambiar SQLite/Drizzle o la plataforma de despliegue.

## Impact

- `src/app/(protected)/actions.ts` (y archivos de Server Actions en `src/app/(protected)` o `src/app/actions.ts` según corresponda): Validación Zod, comprobación de pertenencia y lógica mejorada de `saveMaxes`.
- `src/lib/validation.ts` y otros helpers: Nuevos esquemas Zod reutilizables.
- Componentes de UI (`workout-builder.tsx`, `session-form.tsx`, `maxes/page.tsx`, detalle de sesión bajo `(protected)/athletes/[athleteId]/sessions/[sessionId]`, etc.): Prevención en cliente de bloques porcentuales sin 1RM, visualización correcta de cargas sin peso externo y muestra de errores de validación.
- Esquema de base de datos / migraciones si procede; no se prevé cambio de esquema.
