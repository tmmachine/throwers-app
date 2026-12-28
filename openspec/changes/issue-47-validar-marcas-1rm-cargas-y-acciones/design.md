# Design

**Issue:** #47 — https://github.com/tmmachine/throwers-app/issues/47

## Context

Véase `proposal.md` para la motivación. Las Server Actions actuales no validan de forma uniforme con Zod ni verifican de forma consistente la pertenencia al atleta; `saveMaxes` reescribe `testedAt` en marcas sin cambios, los bloques porcentuales sin 1RM persisten con `weightKg = null` y los bloques sin carga externa muestran una estimación de 1RM de 0 kg.

## Goals / Non-Goals

**Goals:**
- Centralizar la validación Zod de las Server Actions de formularios en `src/lib/validation.ts` (o helpers equivalentes).
- Verificar en servidor la existencia y pertenencia atleta-sesión/marca/registro antes de leer o escribir.
- Corregir `saveMaxes` para conservar `testedAt` en marcas cuyo valor no cambia y rechazar valores inválidos.
- Rechazar en servidor bloques `loadMode = "percent"` sin 1RM del atleta e impedirlo en la UI.
- Mostrar "Sin carga externa" con tonelaje 0 y sin 1RM estimado de 0 kg en bloques en modo `kg` con `weightKg = 0`.
- Mostrar en la UI los errores de validación sin romper el flujo móvil.

**Non-Goals:**
- Implementar autenticación, roles o permisos (ya cubiertos por #48; este change mantiene la exigencia de sesión válida existente).
- Rediseñar el modelo de datos o migrar de SQLite/Drizzle.
- Cambiar la lógica de negocio de edición de sesiones ya cubierta por `session-management`.
- Añadir un framework de tests E2E completo.

## Decisions

- **Validación Zod centralizada**: Extender `src/lib/validation.ts` con esquemas reutilizables por Server Action (rangos, enums, fechas, identificadores) en lugar de validar manualmente en cada acción. Se descarta duplicar reglas entre cliente y servidor: el cliente reutiliza los esquemas y el servidor siempre revalida.
- **Helper común de pertenencia**: Añadir un helper de servidor que compruebe que la sesión, marca, check-in o molestia existe y pertenece al `athleteId` indicado, devolviendo un resultado tipado. Se descarta confiar en el `athleteId` oculto del formulario o en validaciones solo en cliente.
- **Comparación previa en `saveMaxes`**: Leer las marcas existentes del atleta y comparar el valor numérico antes de actualizar; solo actualizar `testedAt` cuando el valor cambia. Se conserva el borrado con valor vacío y se rechazan valores no numéricos o `<= 0` (hoy se ignoran silenciosamente). Se descarta comparar solo por fecha o reescribir siempre `testedAt`.
- **Bloques porcentuales sin 1RM**: Validar en servidor en `createSession`/`updateSession` que exista 1RM para el ejercicio cuando `loadMode = "percent"`, y replicar el aviso y el bloqueo en la UI de creación (`src/app/(protected)/athletes/[athleteId]/sessions/new/workout-builder.tsx`) y edición (`src/components/session-form.tsx`). Se descarta permitir `weightKg = null` y corregir a posteriori.
- **Presentación de carga sin peso externo**: Tratar los bloques en modo `kg` con `weightKg = 0` como "Sin carga externa" con tonelaje 0, y omitir la estimación de 1RM cuando no hay carga externa. No existe un modo `bodyweight` en `LOAD_MODES`; se descarta mostrar 0 kg como si fuera una estimación real.
- **Respuestas de error controladas**: Las Server Actions devuelven errores en español con resultados tipados; la UI los muestra sin romper el flujo móvil. Se descarta lanzar excepciones no controladas.

## Risks / Trade-offs

- [Riesgo] Relajar o romper sesiones, marcas o check-ins existentes con datos previos limítrofes. → [Mitigación] Mantener compatibilidad con los datos existentes, validar únicamente en escritura y añadir comprobaciones de regresión para los casos descritos en la issue.
- [Riesgo] Duplicar reglas de validación entre cliente y servidor y que se desincronicen. → [Mitigación] Reutilizar los esquemas Zod en `src/lib/validation.ts` y considerar siempre la validación de servidor como autoritativa.
- [Riesgo] Rechazar bloques porcentuales legítimos por una consulta de 1RM incorrecta. → [Mitigación] Consultar la 1RM por `athleteId` y `exerciseId` con la misma lógica que el resto de la app y cubrir el caso con verificación reproducible.
- [Riesgo] Cambios de UI que afecten al flujo móvil. → [Mitigación] Mostrar los errores con mensajes claros y probar el flujo en móvil/escritorio.


## Verification Plan

- Validar con `npx @fission-ai/openspec@2.4.1 validate issue-47-validar-marcas-1rm-cargas-y-acciones --strict`.
- Ejecutar `./scripts/post-edit-hook.sh`, `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`.
- Comprobar de forma reproducible los casos de aceptación: 1RM sin cambios conserva `testedAt`, bloque porcentual sin 1RM rechazado, bloque sin carga externa mostrado correctamente y Server Actions con datos inválidos o de otro atleta rechazadas.
