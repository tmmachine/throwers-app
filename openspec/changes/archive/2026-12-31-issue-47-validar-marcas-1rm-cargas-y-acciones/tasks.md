# Tasks

## 1. Validación Zod y Helpers de Servidor

- [ ] 1.1 Extender `src/lib/validation.ts` con esquemas Zod robustos para marcas 1RM, bloques de fuerza, check-ins, molestias y sesiones, y verificar que pasa el typecheck con `npm run typecheck`.
- [ ] 1.2 Implementar helpers de servidor para verificar la existencia y pertenencia de registros (sesión, marca, molestia) respecto al `athleteId`, y verificar que los tests o typechecks pasan con `npm run typecheck`.

## 2. Server Actions y Lógica de Negocio

- [ ] 2.1 Actualizar `saveMaxes` en `src/app/actions.ts` para conservar `testedAt` si el valor no cambia, rechazar valores inválidos (`<= 0`, no numéricos) y validar con Zod, y verificar con `./scripts/post-edit-hook.sh`.
- [ ] 2.2 Actualizar las acciones de bloques de fuerza / sesiones para rechazar `loadMode = "percent"` sin 1RM disponible y validar todas las Server Actions con Zod y comprobación de pertenencia, y verificar con `./scripts/post-edit-hook.sh`.

## 3. UI, Métricas y Presentación

- [ ] 3.1 Actualizar `src/lib/metrics.ts` y componentes de visualización para tratar `weightKg = 0` como sin carga externa (tonelaje 0, sin 1RM estimado), y verificar con `./scripts/post-edit-hook.sh`.
- [ ] 3.2 Actualizar la interfaz en el creador/editor de sesiones y en la página de marcas para bloquear porcentajes sin 1RM y mostrar errores de validación de forma clara, y verificar con `./scripts/post-edit-hook.sh`.

## 4. Verificación y Cierre

- [ ] 4.1 Ejecutar `npm run check`, `./scripts/post-edit-hook.sh` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`, y verificar que todo pasa en verde.
