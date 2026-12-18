# Tasks

## 1. Utilidad de fecha local y zona horaria configurable

- [ ] 1.1 Modificar `src/lib/date.ts` para implementar `getAppTimeZone()` con fallback a `Europe/Madrid` mediante validación `Intl.DateTimeFormat`, actualizar `todayISO()` usando `Intl.DateTimeFormat.formatToParts()` y añadir validación estricta `isValidISODate()`. Verificar ejecutando un test unitario rápido en Node.
- [ ] 1.2 Actualizar `startOfWeekISO()` en `src/lib/date.ts` para validar la fecha de entrada con `isValidISODate` y calcular el lunes de la semana con aritmética UTC sin depender de la hora local del servidor. Verificar que devuelve el lunes correcto para varias fechas conocidas.

## 2. Validación de fechas en servidor y esquemas Zod

- [ ] 2.1 Actualizar `src/lib/validation.ts` para que el validador de fecha ISO incorpore `isValidISODate` y rechace fechas inexistentes (como `2026-02-31`). Verificar pasando casos de prueba válidos e inválidos por Zod.
- [ ] 2.2 Actualizar `src/app/actions.ts` y las actions afectadas para que una fecha malformada o inválida sea rechazada de forma controlada sin convertirse silenciosamente en `today()`. Verificar que las Server Actions devuelven error de validación ante fechas incorrectas.

## 3. Esquema de base de datos, migración y upsert de readiness

- [ ] 3.1 Añadir el índice único parcial `readiness_logs_athlete_date_null_session_idx` en `src/db/schema.ts` para filas donde `sessionId` es nulo. Verificar que compila con TypeScript.
- [ ] 3.2 Generar y ajustar la migración de base de datos (`drizzle/`) incluyendo el `DELETE` determinista de duplicados (`WHERE session_id IS NULL` conservando `MAX(id)`) y la creación del índice parcial con `WHERE session_id IS NULL`. Verificar ejecutando `npm run db:migrate` y `npm run setup`.
- [ ] 3.3 Actualizar `saveReadiness` en `src/app/actions.ts` para implementar `onConflictDoUpdate` con el `target` y `targetWhere` correspondientes al índice parcial cuando `sessionId` es nulo. Verificar mediante doble guardado del check-in diario que no se duplican filas.

## 4. Pruebas, integración y cierre del change

- [ ] 4.1 Ejecutar el comando `./scripts/post-edit-hook.sh`, `npm run check`, `npm run setup` dos veces y `npx @fission-ai/openspec@2.4.1 validate --all --strict` para garantizar que todo el proyecto compila, pasa el linter y cumple con los estándares de OpenSpec.
- [ ] 4.2 Archivar el cambio con `npx @fission-ai/openspec@2.4.1 archive issue-45-fechas-locales-checkin-unico --yes`, commitear los cambios y abrir la PR hacia `develop` con `gh pr create`. Comprobar los resultados y comentar en la issue #45.

## Workflow follow-up

- Verificar el estado de la PR y los checks en GitHub.
- Marcar la issue #45 como completada una vez integrada la PR.
