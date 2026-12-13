# Tasks

## 1. OpenSpec y reglas globales

- [x] 1.1 Inicializar OpenSpec con `openspec init --tools opencode --scope project --language es` y verificar que existen `openspec/config.yaml`, `openspec/specs/` y `.agents/skills/openspec*/SKILL.md`
- [x] 1.2 Reescribir `AGENTS.md` con la regla de change aprobado, las cuatro fases y los comandos de OpenSpec; verificar que no quedan referencias a `specs/` ni a `spec:new`
- [x] 1.3 Añadir `openspec/AGENTS.md` como puente a `openspec/config.yaml` y a la skill orquestadora; verificar que `openspec validate --all --strict` no falla por este archivo

## 2. Skill orquestadora

- [x] 2.1 Crear `.agents/skills/openspec-github-workflow/SKILL.md` con las fases 1-4, el protocolo `/approve` y los comandos `gh`/`openspec`; verificar que OpenCode la lista con `opencode run` o que el frontmatter es válido
- [x] 2.2 Documentar en la skill la delegación a subagentes (implementador y revisor) y el uso de `openspec instructions`; verificar que las rutas y comandos existen en el repo

## 3. Hooks locales

- [x] 3.1 Crear `scripts/post-edit-hook.sh` con ESLint de archivos cambiados + `tsc --noEmit`, `chmod +x`, y verificar que termina en 0 con el árbol actual
- [x] 3.2 Crear `.opencode/plugins/post-edit/index.ts` con `Plugin.define` y `ctx.tool.hook("execute.after")`; verificar con `npx tsc --noEmit` que tipa
- [x] 3.3 Añadir un shim local de tipos para `@opencode/plugin` y verificar `npm run typecheck` sin dependencias nuevas

## 4. GitHub: plantilla, labels y CI

- [x] 4.1 Crear `.github/ISSUE_TEMPLATE/feature_spec.yml` con Objetivo, Contexto, Criterios de aceptación, Restricciones y Fuera de alcance; verificar que GitHub la renderiza sin errores de YAML
- [x] 4.2 Crear `scripts/setup-github-labels.sh` idempotente con `agent:plan`, `agent:implement`, `status:awaiting-approval`, `status:approved`, `status:in-progress`, `status:blocked`, `spec:skip`; ejecutarlo y verificar con `gh label list`
- [x] 4.3 Crear `scripts/ci-spec-gate.mjs` y verificar que bloquea un diff de `src/` sin change y que permite un diff con `openspec/changes/**`
- [x] 4.4 Crear `.github/workflows/ci-openspec.yml` con validación, gate, hook y comentario sticky en la PR; verificar el YAML con un parser y el workflow en una PR real

## 5. Despacho agéntico

- [x] 5.1 Crear `.github/workflows/agent-issue-dispatch.yml` para `agent:plan`, `agent:implement`, `/agent`, `/approve` y `workflow_dispatch`; verificar que el YAML parsea y que el guard de `author_association` está presente
- [x] 5.2 Verificar que el workflow mapea `GEMINI_API_KEY`/`GOOGLE_GENERATIVE_AI_API_KEY`, usa `OPENCODE_MODEL` y no imprime secretos
- [x] 5.3 Retirar `specs/`, `scripts/spec-new.mjs`, `scripts/validate-specs.mjs`, `scripts/lib/spec.mjs`, `.github/workflows/spec-check.yml` y `.github/workflows/spec-intake.yml`; actualizar `package.json` y `README.md` y verificar `npm run check`

## 6. Integración y cierre

- [x] 6.1 Ejecutar `npm run lint`, `npm run typecheck`, `npm run build`, `openspec validate --all --strict` y `bash -n` sobre los scripts; verificar que todo pasa
- [x] 6.2 Abrir la PR a `develop` con `Closes #6`, comprobar CI y mergear con merge commit; verificar que `develop` avanza y que el check nuevo aparece

## Workflow follow-up

- Archivar el change con `openspec archive add-openspec-github-workflow --yes` tras el merge.
- Añadir `OpenSpec checks` a la protección de `develop` y `main`.
- Probar una issue real con `/agent` y `/approve` antes de confiar en el despacho automático.
