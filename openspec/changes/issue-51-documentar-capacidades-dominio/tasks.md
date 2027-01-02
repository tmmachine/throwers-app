# Tasks

## 1. Validación y Revisión de Artefactos de OpenSpec

- [ ] 1.1 Validar que el change `issue-51-documentar-capacidades-dominio` cumple con la sintaxis estricta ejecutando `npx @fission-ai/openspec@2.4.1 validate issue-51-documentar-capacidades-dominio --strict` y comprobando que no hay errores.
- [ ] 1.2 Verificar que todas las specs nuevas (`athletes`, `training-metrics`, `athlete-maxes`, `readiness-checkins`, `niggle-tracking`) siguen el formato de OpenSpec, con estructuras en inglés (SHALL/MUST) y descripciones en español, sin modificar ningún archivo de código de producción (`src/**`, `drizzle/**`, etc.).

## 2. Validación Global y Preparación de Archivo

- [ ] 2.1 Ejecutar `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict` para asegurar la coherencia general del proyecto.
- [ ] 2.2 Ejecutar `./scripts/post-edit-hook.sh` y comprobar que pasa correctamente.

## Workflow follow-up

- Archivar el change mediante `npx @fission-ai/openspec@2.4.1 archive issue-51-documentar-capacidades-dominio --yes` una vez aprobadas y completadas las tareas anteriores.
- Crear la Pull Request a `develop` con `Closes #51` y referencia a `OpenSpec`.
