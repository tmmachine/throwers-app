# Tasks

## 1. Actualización de workflows y soporte para la fase `fix`

- [ ] 1.1 Extender el workflow `Agent dispatch` (`.github/workflows/agent-dispatch.yml`) para aceptar la fase `fix` y el comando `/agent fix`, asegurando el checkout de la rama existente de la issue y la lectura del reporte de revisión (`Spec Review`). Verificar con revisión de sintaxis de YAML / pruebas estáticas del workflow.
- [ ] 1.2 Configurar en el workflow `Agent dispatch` las restricciones y exclusiones estrictas de la fase `fix`: prohibir modificaciones en `src/**`, `drizzle/**`, `public/**`, `package.json`, `tasks.md`, `openspec/changes/archive/` y en etiquetas de aprobación, permitiendo exclusivamente editar `proposal.md`, `design.md` y `specs/**/spec.md`. Verificar mediante inspección y dry-run del workflow.
- [ ] 1.3 Implementar el control de límite de intentos (máximo 2 intentos) para la corrección automática mediante un comentario marcador en la issue. Verificar inspeccionando la lógica de conteo en el workflow.

## 2. Automatización y relanzamiento de Spec Review

- [ ] 2.1 Actualizar el workflow `Spec Review` (`.github/workflows/spec-review.yml`) para que, al emitir el veredicto `CAMBIOS` y aplicar la etiqueta `review:changes-requested`, invoque automáticamente la fase `fix` de `Agent dispatch` mediante `workflow_dispatch` (cuando se cumplan las condiciones y no se supere el límite de intentos). Verificar con simulación de evento.
- [ ] 2.2 Asegurar que tras una corrección válida por la fase `fix`, el sistema valide `openspec validate <change> --strict`, republique el `proposal.md` completo en la issue, mantenga la etiqueta `status:awaiting-approval` y relance `Spec Review`. Verificar ejecutando validaciones locales y simulación.

## 3. Documentación y Especificaciones OpenSpec

- [ ] 3.1 Actualizar las especificaciones en `openspec/specs/` (`automated-spec-review`, `automated-spec-fix`, `development-workflow` y `workflow-security`) así como `AGENTS.md`, `README.md` y la skill `openspec-github-workflow` para reflejar el comportamiento de la fase `fix`. Verificar con `npx @fission-ai/openspec@2.4.1 validate --all --strict`.

## Workflow follow-up

- Validar todo el proyecto con `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`.
- Archivar el change en `openspec/changes/archive/` tras la revisión final.
- Abrir la PR a `develop` con `Closes #78` y los metadatos correspondientes.
