# Design

## Context

El workflow `.github/workflows/opencode.yml` permite disparar ejecuciones mediante comentarios sin verificar la asociación del autor (`author_association`), lo cual representa un riesgo de seguridad en un repositorio público. Adicionalmente, el script `.github/scripts/validate-issue.mjs` es código muerto que falla por importar un módulo inexistente.
Ver proposal.md para la motivación completa.

## Goals / Non-Goals

**Goals:**
- Asegurar que cualquier ejecución disparada por comentarios verifique que el autor sea un actor confiable (`OWNER`, `MEMBER`, `COLLABORATOR`), o eliminar el workflow si es redundante con `agent-issue-dispatch.yml`.
- Eliminar código obsoleto (`.github/scripts/validate-issue.mjs`).

**Non-Goals:**
- Cambiar la infraestructura de automatización general ni reescribir `agent-issue-dispatch.yml`.

## Decisions

1. **Eliminación vs Endurecimiento de `opencode.yml`**:
   - *Decisión*: Evaluar la eliminación de `opencode.yml` si su propósito ya está cubierto y mejor estructurado en `agent-issue-dispatch.yml`, o endurecerlo con el mismo guard de actores. Dadas las directrices de la issue y la redundancia observada, eliminar `opencode.yml` evita duplicidades y vectores de ataque innecesarios.
   - *Alternativa considerada*: Mantener `opencode.yml` añadiendo comprobaciones de `author_association`. Descartada porque `agent-issue-dispatch.yml` maneja el dispatch de manera centralizada y segura.

2. **Limpieza de scripts obsoletos**:
   - *Decisión*: Borrar `.github/scripts/validate-issue.mjs` puesto que importa módulos eliminados (`../../scripts/lib/spec.mjs`) y no se utiliza en ningún workflow actual.

## Risks / Trade-offs

- [Pérdida de un punto de entrada alternativo] → Mitigación: `agent-issue-dispatch.yml` cubre completamente la interacción agéntica autorizada.
