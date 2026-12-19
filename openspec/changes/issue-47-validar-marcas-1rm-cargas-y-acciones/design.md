# Design: Validación de 1RM, cargas y Server Actions

## Overview
Esta solución endurece la seguridad, la integridad de los datos y la robustez de la aplicación mediante validación estricta con Zod en todas las Server Actions de formularios, comprobación explícita de pertenencia de atleta, optimización del guardado de marcas 1RM para preservar `testedAt` en marcas inalteradas, restricción de bloques porcentuales sin 1RM previa, y corrección en la visualización de cargas 0 kg o peso corporal.

## Architectural Approach
1. **Esquemas Zod centralizados y reutilizables**: Ampliar o crear esquemas Zod en `src/lib/validation.ts` (o similar) para `saveMaxes`, check-ins, niggle reports y acciones de sesiones.
2. **Helper de verificación de pertenencia**: Crear un helper seguro en servidor para verificar que sesiones, marcas y registros pertenecen al `athleteId` especificado.
3. **Lógica de marcas 1RM**: En `saveMaxes`, consultar las marcas existentes antes de actualizar, comparando el nuevo valor con el almacenado para decidir si se actualiza `testedAt` o se conserva el anterior.
4. **Validación de bloques porcentuales**: En `saveSession`/`updateSession` y en el cliente (`workout-builder.tsx`), comprobar la existencia de 1RM antes de aceptar `loadMode = "percent"`.
5. **UI y visualización de cargas**: Ajustar los componentes de detalle de sesión y métricas para tratar `weightKg = 0` como "Sin carga externa" sin estimar 1RM en 0 kg.

## Components & Modules Affected
- `src/lib/validation.ts`: Nuevos esquemas Zod.
- `src/app/actions.ts`: Validación Zod, verificación de pertenencia, lógica de 1RM en `saveMaxes`.
- `src/app/athletes/[athleteId]/sessions/new/workout-builder.tsx`: Validación de porcentajes en cliente con aviso claro.
- `src/app/athletes/[athleteId]/sessions/[sessionId]/page.tsx` y componentes de resumen: Visualización de cargas sin peso externo.
- `src/app/athletes/[athleteId]/maxes/page.tsx`: Manejo de errores de validación de 1RM.

## Data & State Changes
No se requiere nueva migración de esquema de base de datos a menos que se añadan columnas auxiliares (no previstas, las tablas actuales cubren los requisitos). Se mantiene SQLite con Drizzle ORM.

## Verification Plan
- Validar con `npx @fission-ai/openspec@2.4.1 validate issue-47-validar-marcas-1rm-cargas-y-acciones --strict`.
- Ejecutar pruebas de tipo y lint (`npm run check`).
