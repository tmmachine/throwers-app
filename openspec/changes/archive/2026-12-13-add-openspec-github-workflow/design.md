# Design

## Context

El repositorio es una app Next.js 16 con npm, TypeScript estricto, ESLint 9, `tsc --noEmit`, `next build` y Drizzle/SQLite. No hay framework de tests. Ya existen gitflow, `ci.yml`, `gitflow.yml`, `release.yml` y un flujo previo basado en `specs/` que se retira. `gh` está autenticado y el secreto `GEMINI_API_KEY` existe en el repositorio. OpenSpec 2.4.1 genera `openspec/config.yaml` y skills en `.agents/skills/`; OpenCode 2.5.1 descubre esas skills y los plugins de `.opencode/plugins/`.

## Goals / Non-Goals

**Goals:**

- Una sola fuente de verdad: `openspec/specs/` para comportamiento actual y `openspec/changes/` para cambios planificados.
- Aprobación humana explícita antes de implementar.
- Verificación rápida y automática tras cada edición.
- Gate de CI que relacione código y change.
- Despacho del agente desde GitHub sin exponer secretos.

**Non-Goals:**

- Añadir tests E2E o un framework de tests nuevo.
- Desplegar la app en producción.
- Cambiar el modelo o el proveedor de OpenCode.
- Sustituir gitflow o los workflows de release.

## Decisions

### 1. OpenSpec `spec-driven` en español

Se usa `npx @fission-ai/openspec@latest init --tools opencode --scope project --language es --no-animation`. Genera `openspec/config.yaml`, `openspec/specs/`, `openspec/changes/archive/` y siete skills en `.agents/skills/`. Se commitea todo. Alternativa descartada: mantener `specs/` en paralelo; duplicaría la fuente de verdad y rompería el gate.

### 2. Rama `feature/issue-<n>-<slug>`

Se mantiene el prefijo `feature/` que ya valida `gitflow.yml`. Alternativa descartada: `feat/`, que obligaría a ampliar la validación y rompería la convención existente.

### 3. Aprobación por `/approve` y label `status:approved`

La fase 1 termina con `status:awaiting-approval`. Un maintainer aprueba con `/approve` o el label `status:approved`; solo entonces se genera `tasks.md` y se implementa. El workflow comprueba `author_association` antes de ejecutar. Alternativa descartada: aprobar por reacción, difícil de auditar y de consultar en el workflow.

### 4. Hook rápido: ESLint + typecheck

`scripts/post-edit-hook.sh` ejecuta ESLint sobre los archivos cambiados y `tsc --noEmit`. No ejecuta `next build` para no penalizar cada edición; el build completo queda en `ci.yml`. El plugin V2 usa `ctx.tool.hook("execute.after", ...)`, no `tool.execute.after` (API V1), y añade la salida del hook al resultado de la herramienta para que el agente vea el error. Para tiparlo sin añadir el SDK completo a la app se usa un shim local en `.opencode/plugins/post-edit/opencode-plugin.d.ts`; OpenCode resuelve `@opencode/plugin` en runtime. Alternativas descartadas: hook con `npm run check` completo (demasiado lento) y `@opencode/plugin` como dependencia (arrastra cientos de paquetes).

### 5. Gate de CI pragmático

`ci-openspec.yml` ejecuta `openspec validate --all --strict`, `scripts/ci-spec-gate.mjs` y el hook en modo CI. El gate exige un change tocado o referenciado cuando se modifican `src/**`, `drizzle/**` o `package.json`; las rutas de documentación, infraestructura y el propio `openspec/` están exentas. `spec:skip` permite una excepción justificada. Alternativa descartada: mapear cada archivo a una capability, frágil y costoso de mantener.

### 6. Despacho headless con actores de confianza

`agent-issue-dispatch.yml` se dispara con `agent:plan`, `agent:implement`, `/agent` y `/approve`. Mapea `GEMINI_API_KEY` a `GEMINI_API_KEY` y `GOOGLE_GENERATIVE_AI_API_KEY`, usa `OPENCODE_MODEL` como variable de repo con fallback y ejecuta `opencode run --agent build --auto`. El token de GitHub se usa para comentar y para que el agente pueda hacer push/PR. Los PR creados con `GITHUB_TOKEN` no disparan otros workflows; se documenta y se añade `workflow_dispatch` para relanzar la CI.

### 7. Retirada del flujo previo

Se eliminan `specs/`, `scripts/spec-new.mjs`, `scripts/validate-specs.mjs`, `scripts/lib/spec.mjs`, `spec-check.yml` y `spec-intake.yml`. La spec existente se migra a `openspec/specs/` al archivar el change. Alternativa descartada: dejar ambos flujos, que confundiría a agentes y revisores.

## Risks / Trade-offs

- **Los PR del agente no disparan CI** → documentar y usar `workflow_dispatch`; el maintainer puede reabrir la PR o relanzar el workflow.
- **El agente puede salirse del alcance** → el prompt incluye solo `design.md` y la tarea actual; el revisor contrasta con `specs/`.
- **El hook añade latencia** → solo ESLint de archivos cambiados + typecheck incremental; sin build.
- **Deriva de versiones de OpenSpec** → fijar la versión en los comandos de CI (`@latest` en local, versión validada en CI) y revisar el changelog al actualizar.
- **Secretos en logs** → nunca se imprime `GEMINI_API_KEY`; el workflow solo lo pasa como env.

## Migration Plan

1. Mergear la rama `feature/issue-6-openspec-github-workflow` en `develop`.
2. Ejecutar `scripts/setup-github-labels.sh`.
3. Añadir el check `OpenSpec checks` a la protección de `develop` y `main`.
4. Archivar el change con `openspec archive add-openspec-github-workflow --yes`.
5. Abrir issues nuevas con `feature_spec.yml` y label `agent:plan`.

Rollback: revertir el merge en `develop`; los workflows antiguos y `specs/` siguen en el historial de git.
