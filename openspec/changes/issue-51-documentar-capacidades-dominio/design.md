# Design

## Context

`openspec/specs/` ya contiene once specs, entre ellas `session-management`, `training-summary`, `unique-daily-readiness`, `user-auth`, `local-date-management`, `workflow-security` y las de despliegue. La propuesta inicial de #51 se redactó cuando solo existían `development-workflow` y `readme-troubleshooting`; mantener sus seis capacidades habría duplicado o contradicho specs ya aprobadas.

La revisión del código actual (`src/db/schema.ts`, `src/lib/constants.ts`, `src/lib/metrics.ts`, `src/lib/validation.ts`, `src/app/actions.ts`, `src/db/queries.ts` y páginas protegidas) identifica huecos reales: atletas, fórmulas de cálculo, marcas 1RM, captura de check-ins y molestias.

## Goals / Non-Goals

**Goals:**
- Documentar únicamente los huecos de dominio no cubiertos por specs existentes.
- Describir comportamiento observable con escenarios WHEN/THEN y sin acoplar detalles internos innecesarios.
- Referenciar las specs existentes sin duplicar sus requisitos.
- Señalar explícitamente las brechas conocidas enlazadas a #47 en lugar de congelar el comportamiento defectuoso actual.

**Non-Goals:**
- Modificar código de producción, esquema, migraciones o UI.
- Cambiar la semántica de sesiones, resumen semanal, unicidad de check-ins, autenticación o fechas locales.
- Corregir bugs conocidos en esta issue.

## Decisions

- **Cinco capacidades nuevas**: `athletes`, `training-metrics`, `athlete-maxes`, `readiness-checkins` y `niggle-tracking`. Cada una cubre un dominio cohesionado y verificable.
- **Sin duplicar specs existentes**: no se crean `sessions`, `weekly-summary` ni `readiness-and-nigglies`. Las nuevas specs referencian `session-management` para edición y bloques, `training-summary` para medias y resumen, y `unique-daily-readiness` para unicidad/upsert de check-ins.
- **Comportamiento esperado frente a bugs**: cuando el código actual difiere del comportamiento acordado, la spec describe el comportamiento esperado y `proposal.md`/este `design.md` indican la brecha y la issue que la corrige (#47). Se descarta documentar el bug como si fuera intencional.
- **Alternativas descartadas**:
  - Mantener las seis capacidades originales (`sessions`, `weekly-summary`, `readiness-and-nigglies`, etc.): descartada porque duplica y contradice `session-management`, `training-summary` y `unique-daily-readiness`.
  - Ampliar specs existentes con dominios no relacionados: descartada porque mezcla responsabilidades y dificulta la validación de futuros cambios.
  - Copiar el comportamiento literal del código incluso en bugs: descartada porque la issue pide no congelar bugs conocidos.

## Brechas conocidas (no corregidas aquí)

- **Validación estricta de Server Actions y pertenencia** (`saveReadiness`, `addNiggle`, `resolveNiggle`, `saveMaxes`, `markSessionCompleted`, `deleteSession`): la spec describe validaciones y errores controlados esperados; su corrección corresponde a #47.
- **`saveMaxes`**: la spec espera rechazar valores no numéricos o `<= 0` y conservar `testedAt` cuando el valor no cambia; hoy se ignoran valores inválidos y se reescribe `testedAt`. Brecha cubierta por #47.
- **Bloques porcentuales sin 1RM**: la spec de `athlete-maxes` espera rechazar el guardado cuando falta la marca; la corrección corresponde a #47.
- **Visualización de `weightKg = 0`**: se corrige en #47; no forma parte de las capacidades de esta issue.

## Risks / Trade-offs

- [Desfase entre spec y código mientras #47 siga pendiente] → Mitigación: las brechas están listadas explícitamente en proposal y design, y #47 actualizará las specs afectadas al implementarse.
- [Solapamiento futuro con otras specs] → Mitigación: cada spec tiene un Purpose acotado y remite a las existentes para unicidad, medias semanales y edición.
- [Specs demasiado superficiales] → Mitigación: cada capability incluye requisitos con entradas, validaciones, cálculos, estados y errores, con al menos un escenario WHEN/THEN por requisito.
- [Cambios futuros de código sin actualizar la spec] → Mitigación: las reglas de proyecto y CI exigen change OpenSpec para modificar producción; las specs son la línea base de revisión.
