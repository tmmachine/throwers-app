# Tasks

## 1. Validación y Esquemas (Zod)

- [ ] 1.1 Extraer bloques base y añadir esquemas de actualización con `sessionId` e `ids` opcionales en `src/lib/validation.ts`, verificando que `sessionPlanSchema` sigue intacto y `npm run typecheck` pasa.
- [ ] 1.2 Añadir validación en servidor para comprobar pertenencia de sesión y bloques, prevenir identificadores duplicados y validar rangos/tipos, verificando que compila correctamente.

## 2. Server Action y Consultas

- [ ] 2.1 Implementar `updateSession` en `src/app/actions.ts` usando transacciones para actualizar metadatos, actualizar bloques existentes por `id`, insertar bloques nuevos con `orderIndex` e IDs derivados, y eliminar bloques ausentes, verificando que compila.
- [ ] 2.2 Verificar revalidación de rutas (`/`, `/athletes/[athleteId]`, `/athletes/[athleteId]/sessions/[sessionId]`) tras guardar, comprobando que se actualizan los totales y listados.

## 3. Componentes y UI

- [ ] 3.1 Extraer el builder de creación a un componente reutilizable en `src/components/session-form.tsx` (o equivalente) que soporte modo creación y edición (preservando IDs de bloques existentes, botones de reordenar y estado de guardado), verificando `npm run check`.
- [ ] 3.2 Crear la página `/athletes/[athleteId]/sessions/[sessionId]/edit/page.tsx` para cargar los datos de la sesión y renderizar el formulario de edición con enlace de retorno, verificando navegación y modo oscuro.
- [ ] 3.3 Añadir el botón/enlace de edición en la página de detalle de la sesión (`src/app/athletes/[athleteId]/sessions/[sessionId]/page.tsx`), verificando que no rompe la vista ni el botón de completar.

## 4. Verificación y Cierre

- [ ] 4.1 Ejecutar `npm run check`, `openspec validate --all --strict` y `./scripts/post-edit-hook.sh`, comprobando que todo pasa sin errores.
- [ ] 4.2 Archivar el change en OpenSpec, crear la PR a `develop` y comentar en la issue #46.

## Workflow follow-up

- Verificar que la PR a `develop` pasa los checks y queda lista para revisión y merge.
