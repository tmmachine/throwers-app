# Proposal

**Issue:** #51 — https://github.com/tmmachine/throwers-app/issues/51

## Why

`openspec/specs/` ya es la fuente de verdad del proyecto y contiene specs para sesiones/edición (`session-management`), resumen semanal (`training-summary`), unicidad de check-ins (`unique-daily-readiness`), autenticación (`user-auth`), fechas locales (`local-date-management`), despliegue y flujo de trabajo. Sin embargo, faltan specs de dominio para atletas, fórmulas de cálculo de cargas, marcas 1RM, captura de check-ins y molestias.

Sin esas specs, los cambios de dominio no tienen línea base contra la que validar y la regla de oro de OpenSpec queda incompleta. Esta propuesta cubre solo los huecos reales y evita duplicar o contradecir las specs existentes, tal como exige la issue.

## What Changes

- Añadir la capability `athletes`: listado y selección multi-atleta, alta con validaciones y estado activo.
- Añadir la capability `training-metrics`: fórmulas observables de 1RM estimado (Epley), conversión de porcentaje a kg, tonelaje por bloque y formato numérico.
- Añadir la capability `athlete-maxes`: gestión de 1RM por atleta y ejercicio, guardado/borrado, fechas de test y consumo en bloques porcentuales.
- Añadir la capability `readiness-checkins`: captura y presentación del check-in rápido y del check-in de sesión, campos, escalas y defaults, remitiendo la unicidad a `unique-daily-readiness` y las medias semanales a `training-summary`.
- Añadir la capability `niggle-tracking`: registro, resolución y listado de molestias articulares/tendinosas, estados, severidad y relación con sesión y atleta.
- No crear specs nuevas para sesiones, resumen semanal ni unicidad de check-ins porque ya están cubiertas por `session-management`, `training-summary` y `unique-daily-readiness`; las nuevas specs las referencian sin repetir requisitos.
- Documentar en `design.md` las brechas conocidas entre el comportamiento esperado y el código actual que dependen de la issue #47 (validación estricta, `testedAt` de marcas y bloques porcentuales sin 1RM).

## Capabilities

### New Capabilities
- `athletes`: alta, listado ordenado, perfil mínimo y selección de atletas.
- `training-metrics`: cálculo y formato de 1RM estimado, carga porcentual y tonelaje.
- `athlete-maxes`: marcas 1RM por atleta y ejercicio y su uso en cargas porcentuales.
- `readiness-checkins`: captura de check-in rápido y de sesión y su presentación.
- `niggle-tracking`: registro y seguimiento de molestias articulares y tendinosas.

### Modified Capabilities
- (Ninguna. Las capacidades existentes `session-management`, `training-summary` y `unique-daily-readiness` no se modifican para evitar duplicidades.)

## Out of Scope

- Cambiar código de producción, esquema, migraciones o lógica de negocio.
- Corregir los bugs conocidos de validación, `testedAt` o bloques porcentuales: se documentan como brechas enlazadas a la issue #47.
- Redefinir el resumen semanal, la unicidad de check-ins, la autenticación, las fechas locales ni el despliegue.
- Añadir tests automáticos completos.

## Impact

- Solo documentación/OpenSpec: se añaden cinco specs de dominio en `openspec/specs/` al archivar el change.
- No se toca `src/**`, `drizzle/**`, `package.json` ni la base de datos.
- Las specs describen el comportamiento esperado o vigente y señalan las brechas conocidas para que futuras issues las corrijan sin congelar bugs.
