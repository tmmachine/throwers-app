# Design

## Context

Véase `proposal.md` para la motivación (issue #86: https://github.com/tmmachine/throwers-app/issues/86). `Agent dispatch` comprueba si existe una rama `feature/issue-<n>-*` o `fix/issue-<n>-*` y la hace checkout para las fases `approve`, `implement` y `fix`, pero no la sincroniza con `develop`. Mientras una propuesta espera revisión o aprobación, `develop` puede recibir cambios que dejan la rama obsoleta y provocan conflictos o pérdida de contexto al implementar.

## Goals / Non-Goals

**Goals:**
- Rebasear automáticamente la rama de la issue sobre `origin/develop` antes de ejecutar OpenCode en fases no-plan.
- Publicar el rebase con `--force-with-lease` para que el agente trabaje sobre una rama remota ya sincronizada.
- Detener la ejecución de forma segura y comprensible si el rebase tiene conflictos.
- Mantener intacto el comportamiento de la fase `plan` y el caso sin rama existente.

**Non-Goals:**
- Resolver conflictos de rebase automáticamente.
- Cambiar los disparadores, permisos o fases del dispatch.
- Rebasear ramas ajenas al flujo de issues (`dependabot/*`, `release/*`, `hotfix/*`).

## Decisions

- **Decisión 1: Paso propio después de `Configure git` y antes de `Run OpenCode`.** El paso `Checkout existing issue branch` guardará la rama detectada en un output (`branch`) y el nuevo paso `Rebase issue branch onto develop` se ejecutará solo si la fase no es `plan` y el output no está vacío. Se coloca después de `Configure git` para reutilizar la identidad de git y la autenticación de `gh` ya configuradas; la alternativa de ejecutarlo antes de instalar dependencias obligaría a duplicar la configuración de identidad y autenticación. El coste de instalar antes de detectar un conflicto se acepta como trade-off menor frente a mantener un único punto de configuración.
- **Decisión 2: `git fetch origin develop`, `git rebase origin/develop` y `git push --force-with-lease origin "$branch"`.** Se usa rebase y no merge para mantener el historial lineal de la rama de la issue. Se publica inmediatamente con `--force-with-lease`; la alternativa de dejar el rebase solo en local haría que el push posterior del agente fallara por historia divergente. `--force-with-lease` evita sobrescribir cambios remotos inesperados; el grupo de concurrencia por issue ya serializa ejecuciones del mismo número.
- **Decisión 3: Manejo de conflictos sin tocar remoto.** Si `git rebase` falla, se capturan los archivos en conflicto con `git diff --name-only --diff-filter=U`, se ejecuta `git rebase --abort`, se comenta en la issue con el motivo y la rama afectada, y se termina con error antes de OpenCode. No se hace push ni se modifica la rama remota. La alternativa de resolver conflictos automáticamente se descarta por riesgo de mezclar cambios semánticos sin revisión humana.
- **Decisión 4: Alcance limitado a ramas de issue en fases no-plan.** La fase `plan` parte de `develop` y no hace checkout de rama existente, por lo que no se rebasa. Si no hay rama, se conserva el aviso actual. Para `fix`, el rebase ocurre después de la guardia de precondiciones y antes de OpenCode; el change activo sigue presente y la verificación de alcance posterior no cambia.
- **Decisión 5: Documentación explícita.** Se actualizan `AGENTS.md`, `README.md` y la skill `openspec-github-workflow` para indicar que la rama se rebasa automáticamente antes de `approve`, `implement` y `fix` y que un conflicto requiere resolución manual antes de reintentar.

## Risks / Trade-offs

- [Riesgo] Un `--force-with-lease` falla si la rama remota cambia entre el fetch y el push. → [Mitigación] El workflow usa concurrencia por issue y el fallo detiene la ejecución antes de OpenCode; se puede reintentar tras revisar la rama.
- [Riesgo] El rebase puede reescribir commits de la rama y romper enlaces a commits anteriores. → [Mitigación] Solo afecta a ramas de issue en curso, no a `develop` ni a ramas de release; los cambios quedan reflejados en el PR al abrirse.
- [Riesgo] Conflictos frecuentes en branches antiguas bloquean la ejecución automática. → [Mitigación] El workflow comenta los archivos en conflicto y pide resolución manual; el maintainer puede rebasar la rama y reintentar con `/approve`, `/agent` o `/agent fix`.
- [Riesgo] La guardia de `fix` valida la rama antes del rebase y el rebase podría alterar el árbol. → [Mitigación] Si el rebase entra en conflicto se aborta; si aplica limpio, el change activo y sus artefactos se conservan y la verificación de alcance posterior sigue aplicando.
- [Riesgo] Si el rebase falla después de instalar dependencias, se consume tiempo de runner. → [Mitigación] El tiempo máximo del job sigue acotado y el fallo es explícito; se puede optimizar el orden en un cambio posterior si ocurre con frecuencia.
