# Tasks

## 1. Utilidad de fechas y refactorización de `getWeeklySummary`

- [ ] 1.1 Añadir `endOfWeekISO` en `src/lib/date.ts` y verificar con test unitario o script que calcula correctamente el domingo de la semana.
- [ ] 1.2 Actualizar `getWeeklySummary` en `src/db/queries.ts` para usar el rango cerrado (`weekStart <= date <= weekEnd`) en sesiones, bloques y check-ins.
- [ ] 1.3 Filtrar bloques de lanzamiento y fuerza en `getWeeklySummary` por sesiones `completada` y actualizar el conteo de sesiones excluyendo canceladas.
- [ ] 1.4 Verificar tipos y compilación con `npm run typecheck`.

## 2. Actualización de la UI y verificación

- [ ] 2.1 Actualizar `src/app/athletes/[athleteId]/page.tsx` para mostrar contadores de sesiones completadas/planificadas/totales y etiquetas correctas de carga completada.
- [ ] 2.2 Ejecutar `./scripts/post-edit-hook.sh` y comprobar que ESLint y TypeScript pasan sin errores.
- [ ] 2.3 Ejecutar verificación reproducible con sesiones de prueba (completada, planificada, cancelada y semana siguiente) y comprobar los totales.

## Workflow follow-up

- Archivar el change con `npx @fission-ai/openspec@2.4.1 archive issue-44-weekly-summary-fix --yes`.
- Abrir la PR a `develop` y comentar el resultado en la issue #44.
