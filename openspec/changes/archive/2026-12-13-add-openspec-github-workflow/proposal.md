# Proposal

## Why

El flujo SDD actual (`specs/` + scripts propios) funciona, pero está desconectado del ciclo de vida agéntico: no hay una única fuente de verdad para specs, la implementación no se delega a subagentes con contexto acotado y la aprobación del issue no bloquea técnicamente el código. Queremos que OpenSpec sea la fuente de verdad y que GitHub Issues, OpenCode y CI compartan el mismo contrato.

## What Changes

- Inicializar OpenSpec 2.4.1 con `spec-driven`, `openspec/specs`, `openspec/changes` y `config.yaml` en español.
- Sustituir el flujo `specs/` por OpenSpec; migrar la spec existente y retirar `scripts/spec-new.mjs`, `scripts/validate-specs.mjs`, `scripts/lib/spec.mjs`, `specs/` y `spec-check.yml`.
- Reescribir `AGENTS.md` con la regla de change aprobado obligatorio, el ciclo Propuesta → Design → Tasks → Implementación → Revisión → PR y el uso de `gh`.
- Añadir la skill orquestadora `.agents/skills/openspec-github-workflow/SKILL.md` con cuatro fases y el protocolo `/approve`.
- Añadir `scripts/post-edit-hook.sh` (ESLint + typecheck) y el plugin V2 `.opencode/plugins/post-edit/index.ts` que lo ejecuta tras `edit`/`write`.
- Añadir `scripts/setup-github-labels.sh`, `scripts/ci-spec-gate.mjs` y la plantilla `feature_spec.yml`.
- Añadir `ci-openspec.yml` (validación, gate código→change, hook y comentario en la PR) y `agent-issue-dispatch.yml` (labels y comandos `/agent`, `/approve`).
- Añadir un shim local de tipos para validar el plugin sin arrastrar el SDK completo de OpenCode.

## Capabilities

### New Capabilities

- `development-workflow`: contrato observable del ciclo SDD con OpenSpec, aprobación en el issue, verificación local, gate de CI y despacho del agente.

### Modified Capabilities

<!-- Ninguna: no existen specs previas en openspec/specs. -->

## Impact

- `openspec/`, `.agents/skills/`, `.opencode/plugins/`, `.github/`, `scripts/`, `AGENTS.md`, `README.md`, `package.json`, `tsconfig.json`.
- Se eliminan `specs/`, `scripts/spec-new.mjs`, `scripts/validate-specs.mjs`, `scripts/lib/spec.mjs`, `.github/workflows/spec-check.yml` y `.github/workflows/spec-intake.yml`.
- Dependencia de `gh` autenticado, OpenSpec CLI 2.x y OpenCode 2.x.
- Sin cambios en el esquema de datos ni en la aplicación Next.js.
