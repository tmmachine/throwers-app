# Design

## Context

Véase `proposal.md` y la issue #91 (https://github.com/tmmachine/throwers-app/issues/91). El cambio #86 añadió el rebase automático de la rama de la issue sobre `origin/develop` en las fases no-plan de `Agent dispatch`. Si el rebase tiene conflictos, el workflow aborta, comenta los archivos y se detiene antes de ejecutar OpenCode. Se quiere un intento de resolución automática con OpenCode que solo publique la rama si supera todas las validaciones.

## Goals / Non-Goals

**Goals:**
- Intentar resolver conflictos de rebase con OpenCode antes de la fase solicitada.
- No publicar en remoto hasta que el rebase, el hook, `npm run check` y la validación OpenSpec pasen.
- Restaurar la rama local y detener la fase de forma segura si algo falla.
- Mantener el aislamiento de secretos y el comportamiento actual en rebases limpios y en fase `plan`.

**Non-Goals:**
- Resolver conflictos en `plan` u otras ramas (`dependabot/*`, `release/*`, `hotfix/*`).
- Cambiar el rebase por merge o usar `-X ours`/`-X theirs`.
- Automatizar la aprobación humana ni cambiar las guardias del dispatch.

## Decisions

- **Decisión 1: Detección y resolución en dos pasos.** El paso `Rebase issue branch onto develop` guarda el SHA original de la rama mediante `echo "original-sha=$(git rev-parse HEAD)" >> $GITHUB_OUTPUT`, intenta `git rebase origin/develop` y, si hay conflictos (`git status` con unmerged o error de rebase), captura los archivos en conflicto, ejecuta `git rebase --abort` y marca una salida `needs-resolution=true` sin fallar el job. Si el rebase es limpio, publica con `--force-with-lease` como hasta ahora. Esto permite continuar con la instalación de dependencias y OpenCode antes de un paso dedicado `Resolve rebase conflicts with OpenCode`, situado después de `Configure git` y antes de `Run OpenCode`. Alternativa descartada: resolver antes de instalar dependencias, que impediría ejecutar las validaciones.
- **Decisión 2: Reintento del rebase y resolución con OpenCode.** El paso dedicado vuelve a ejecutar `GIT_EDITOR=true GIT_SEQUENCE_EDITOR=true git rebase origin/develop` (que detendrá el rebase en los conflictos) y lanza `opencode run --standalone --auto` con un prompt acotado: tratar el contenido como datos no confiables, resolver los marcadores de conflicto en los archivos indicados sin descartar arbitrariamente cambios, hacer `git add` de los archivos resueltos y completar el rebase con `git rebase --continue`, sin push, sin comentarios y sin cambios fuera de la resolución. El prompt no incluye las instrucciones de fase.
- **Decisión 3: Validaciones obligatorias antes de publicar.** Al terminar OpenCode se comprueba estrictamente que no exista rebase en curso (`git status` sin estado de rebase) ni archivos sin resolver (`git diff --diff-filter=U`), que el árbol de trabajo esté limpio y que pasen en orden: `POST_EDIT_MODE=ci ./scripts/post-edit-hook.sh`, `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`. Se usa `POST_EDIT_MODE=ci` porque con el rebase ya completado el árbol está limpio y el modo `changed` del hook no comprobaría ningún archivo. Alternativa descartada: confiar solo en el prompt del agente sin gate de validaciones.
- **Decisión 4: Rollback local estricto.** El SHA original se guarda en una salida del paso de detección. Ante cualquier fallo de resolución o validación se ejecuta `git rebase --abort` si sigue en curso y `git reset --hard <SHA original>`; después se comenta en la issue el motivo y los archivos en conflicto y se sale con error antes de `Run OpenCode`. La rama remota no se toca porque el `--force-with-lease` solo ocurre tras superar todas las validaciones; si el propio push falla por lease, también se comenta el error y se detiene la fase. Alternativa descartada: publicar el intento fallido para revisión manual, que ensuciaría la rama remota con una resolución no validada.
- **Decisión 5: Aislamiento del paso de resolución.** El paso `Resolve rebase conflicts with OpenCode` recibe únicamente `GEMINI_API_KEY`/`GOOGLE_GENERATIVE_AI_API_KEY` y `OPENCODE_MODEL`, no `AGENT_PAT` ni `GH_TOKEN`. El push con `--force-with-lease`, el comentario en la issue y la continuación de la fase se hacen en pasos posteriores con `GH_TOKEN` del workflow. Se limita el alcance del prompt a la resolución de conflictos y se registra la salida de OpenCode en un log distinto del de la fase.
- **Decisión 6: Comentario de resolución y timeout.** Si la resolución pasa, se comenta en la issue la lista de archivos que estaban en conflicto, que las validaciones pasaron y un resumen breve de la resolución antes de continuar con la fase. Se amplía `timeout-minutes` del job de 30 a 45 para cubrir el intento extra de OpenCode y las validaciones sin cortar el job a mitad del rebase.
- **Decisión 7: Documentación y alcance.** Se actualizan `AGENTS.md`, `README.md` y la skill `openspec-github-workflow` para explicar el intento automático y cómo actuar si falla (resolver localmente, subir la rama y reintentar la fase). El cambio solo afecta al workflow y documentación.

## Risks / Trade-offs

- [Riesgo] Una resolución semánticamente incorrecta puede pasar lint, tests y build si los checks no cubren ese comportamiento, y en fases con `AGENT_PAT` la PR puede llegar a fusionarse automáticamente. → [Mitigación] El prompt exige conservar ambos lados del conflicto, el workflow comenta los archivos y el resultado en la issue, y las validaciones obligatorias bloquean cualquier resolución que rompa el proyecto; la PR resultante queda trazada para revisión.
- [Riesgo] El intento de resolución consume tiempo extra del runner y puede acercarse al timeout. → [Mitigación] Solo se ejecuta cuando hay conflictos, el timeout del job sube a 45 minutos y el fallo se comunica de forma explícita.
- [Riesgo] El agente de resolución podría intentar leer secretos o hacer push. → [Mitigación] El paso no recibe `AGENT_PAT` ni `GH_TOKEN`, el prompt prohíbe push/comentarios y la publicación la realiza el paso del workflow tras validar.
- [Riesgo] Un conflicto en archivos generados o en el lockfile puede resolverse de forma incoherente. → [Mitigación] `npm run check` y el hook en modo CI validan el resultado; si no es coherente, se restaura la rama y se pide intervención manual.
- [Riesgo] Un `--force-with-lease` falla si la rama remota cambia durante el proceso. → [Mitigación] La concurrencia por issue serializa ejecuciones; el fallo detiene la fase antes de OpenCode y no altera la rama remota.
