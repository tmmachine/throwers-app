# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `agent-issue-dispatch.yml` ejecuta OpenCode con un PAT (`AGENT_PAT`) o `GITHUB_TOKEN` para planificar, implementar y cerrar issues. Ese proceso necesita permisos de escritura (`contents`, `issues`, `pull-requests`) y no es adecuado para una revisión advisory con contenido potencialmente no confiable.
- `openspec/config.yaml` exige artefactos en español, referencias a la issue y su enlace, sección de fuera de alcance, decisiones técnicas y alternativas descartadas, y riesgos con mitigaciones.
- OpenCode instalado en CI es `@opencode/cli@2.5.1` y soporta agentes declarados en `.opencode/agents/<id>.md` con permisos por acción y recurso. `opencode run --format json` devuelve eventos JSON parseables y `--agent` selecciona el perfil.
- El repositorio es público (`tmmachine/throwers-app`), por lo que el checkout puede hacerse sin token de escritura y el contenido de issues/artefactos no es confidencial; aun así, no se deben exponer secretos ni tokens.
- La rama por defecto es `main`; los eventos `issues` e `issue_comment` solo ejecutan workflows presentes en esa rama. El desarrollo entra por `develop` y llega a `main` mediante un release.

## Goals / Non-Goals

**Goals:**
- Automatizar una primera revisión de propuestas OpenSpec pendientes de aprobación con un segundo modelo/proveedor en tier gratuito.
- Mantener la aprobación humana como único camino a `status:approved` y garantizar que el revisor no pueda escribir en GitHub ni en el repositorio.
- Producir comentarios estructurados, trazables por SHA y modelo, con veredicto y acciones concretas.
- Fallar de forma segura y visible cuando el proveedor no esté disponible o la salida no sea válida, sin bloquear la aprobación humana.

**Non-Goals:**
- Implementar código, aprobar propuestas, abrir PRs ni modificar el change.
- Revisar PRs de código o ejecutar tests/build de la rama.
- Garantizar cuota gratuita ilimitada o disponibilidad permanente de un modelo gratuito.
- Crear una revisión bloqueante de rama en esta iteración.

## Decisions

### 1. Workflow separado y carácter advisory

Se crea `.github/workflows/spec-review.yml` como workflow independiente de `agent-issue-dispatch.yml`. La revisión es advisory: publica un comentario y etiquetas informativas `review:*`, pero no escribe en el change, no hace push, no comenta `/approve` y no modifica `status:approved` ni `status:in-progress`.

**Alternativas descartadas:**
- **Añadir una fase `review` a `agent-issue-dispatch.yml`:** ese workflow maneja `AGENT_PAT` y permisos de escritura para implementar/archivar; mezclar revisión y escritura amplía el radio de exposición ante prompt injection y complica el aislamiento. Se descarta.
- **Usar un bot de revisión externo (CodeRabbit, GitHub Copilot review, etc.):** sus criterios no conocen las reglas específicas de OpenSpec/`openspec/config.yaml`, tienen límites o costes propios y no permiten controlar con precisión el formato y el aislamiento de tokens. Se descarta para esta necesidad.
- **Hacer la revisión bloqueante desde el inicio:** la fiabilidad de un modelo gratuito y la tasa de falsos positivos aún no están medidas; bloquear `/approve` por un comentario automático ralentizaría el flujo. Se pospone hasta tener evidencia de uso.

### 2. Disparadores, actores y concurrencia

El workflow se dispara con:

1. `issues: types: [labeled]` cuando la etiqueta añadida es `status:awaiting-approval`.
2. `issue_comment: types: [created]` cuando el comentario es un comando `/review` (coincidencia `^/review([[:space:]]|$)`) y el autor es `OWNER`, `MEMBER` o `COLLABORATOR`, con `comment.user.type != 'Bot'`.
3. `workflow_dispatch` con el input numérico `issue`; solo pueden lanzarlo usuarios con permisos de escritura en el repositorio.

Para los disparadores por issue/comentario se valida que la issue esté abierta, que el número sea estrictamente numérico (`^[0-9]+$`) antes de usarlo en shell o API, y que exista una rama `feature/issue-<n>-*` o `fix/issue-<n>-*` y un change activo en `openspec/changes/issue-<n>-*`. Si falta la rama o el change, se publica un comentario `BLOQUEADA` y no se llama al modelo.

Se configura `concurrency: group: spec-review-${{ github.event.issue.number || inputs.issue }}`, `cancel-in-progress: true`, para evitar dos revisiones simultáneas del mismo issue compitiendo por cuota. El job tiene `timeout-minutes: 20` y el paso de OpenCode un timeout menor.

**Alternativas descartadas:**
- **Disparar en cada comentario de issue:** permitiría a usuarios no confiables lanzar jobs; se descarta y se exige comando explícito de actor confiable.
- **Disparar con `issues: edited`:** cada edición del cuerpo o de una tarea generaría ejecuciones y consumo de cuota innecesarios; para re-revisar tras cambios se usan `/review` o `workflow_dispatch`.

### 3. Proveedor y modelo gratuito

**Decisión:** el modelo por defecto es `openrouter/z-ai/glm-5.3:free` mediante OpenRouter, configurable con la variable de repositorio `REVIEW_MODEL`. La clave se guarda en el secret `REVIEW_API_KEY` y se mapea únicamente a `OPENROUTER_API_KEY` en el paso que ejecuta OpenCode. Se soporta también el prefijo `opencode/*` para usar los modelos gratuitos de OpenCode sin clave (por ejemplo `opencode/deepseek-v4.1-flash-free`) si se quiere evitar cualquier registro.

El modelo `openrouter/z-ai/glm-5.3:free` figura en el catálogo de OpenCode/models.dev con tool calling, 1M de contexto y coste 0. El free tier de OpenRouter permite 20 peticiones/minuto y 50 peticiones/día para cuentas sin crédito comprado (más con al menos 10 créditos comprados, que no se requieren). Es suficiente para una o dos revisiones diarias de un agente que lee solo los archivos relevantes.

**Alternativas descartadas (consultadas el 2026-12-18):**
- **Google Gemini free tier (`google/gemini-3.5-flash-lite`):** es el proveedor del agente implementador, con límites de 15 RPM/250k TPM y episodios recurrentes de «high demand» que ya bloquearon los reintentos de #47. No aporta independencia y es menos estable. Se descarta como revisor por defecto.
- **Mistral API:** su modo gratuito actual no incluye acceso a la API; las claves en mode Free devuelven HTTP 402 hasta activar pay-as-you-go. Se descarta.
- **Cerebras:** el «Free Trial» son 5 $ de crédito con método de pago verificado que caducan a los 30 días; no es un tier gratuito permanente. Se descarta.
- **Groq free:** 100 peticiones/día, pero solo 8K tokens/minuto para `openai/gpt-oss-120b`; el prompt con contexto de propuesta más archivos supera con facilidad ese límite por minuto. Se descarta.
- **OpenRouter con un modelo de pago:** implicaría coste; fuera del objetivo de 0 €/mes.
- **Modelos gratuitos de OpenCode (`opencode/*`):** son una alternativa real sin clave, pero su cuota diaria no está publicada, dependen de la red del runner y los modelos «free» rotan o duran tiempo limitado. Se mantienen como opción secundaria configurable, no como valor por defecto.
- **Modelo local en el runner:** no hay GPU y la revisión incluye lectura de repositorio; no es viable en `ubuntu-latest` gratuito.

La guía de configuración y la tabla de límites se documentarán en `README.md`; el detalle de creación de la clave no forma parte del workflow.

### 4. Aislamiento de permisos y secretos

El job declara permisos mínimos:

```yaml
permissions:
  contents: read
  issues: write
```

- El checkout usa `persist-credentials: false` y no recibe `AGENT_PAT`; el repositorio es público, por lo que basta el checkout anónimo/lectura.
- Las llamadas a `gh` para leer la issue se hacen en un paso separado con `GH_TOKEN: ${{ github.token }}` y no se pasa ese token al paso de OpenCode.
- El paso de OpenCode no tiene `GH_TOKEN`, `GITHUB_TOKEN`, `AGENT_PAT`, secretos de implementación ni acceso a `GEMINI_API_KEY`. Solo recibe la clave del proveedor de revisión cuando el modelo empieza por `openrouter/`.
- El comentario, la gestión de etiquetas y la comprobación final se ejecutan después en pasos separados con `GH_TOKEN: ${{ github.token }}`. El token de `GITHUB_TOKEN` con `issues: write` puede comentar y etiquetar, pero no puede hacer push de código (`contents: read`).
- No se usa `AGENT_PAT` en este workflow. Si una etiqueta aplicada por un bot no dispara el evento, se puede solicitar la revisión con `/review` o `workflow_dispatch`.

### 5. Perfil OpenCode de solo lectura y resistencia a prompt injection

Se añade `.opencode/agents/spec-reviewer.md` con `mode: primary` y una política de permisos que deniega todo y permite únicamente lectura y búsqueda dentro del workspace:

```yaml
permissions:
  - action: "*"
    resource: "*"
    effect: deny
  - action: read
    resource: "*"
    effect: allow
  - action: glob
    resource: "*"
    effect: allow
  - action: grep
    resource: "*"
    effect: allow
  - action: read
    resource: "*.env"
    effect: deny
  - action: read
    resource: "*.env.*"
    effect: deny
```

Con esta política el agente no puede editar archivos, ejecutar shell, hacer peticiones web, crear subagentes ni leer fuera del repositorio; el `external_directory` también queda denegado por la regla general. El paso se ejecuta con `opencode run --standalone --agent spec-reviewer --model "$REVIEW_MODEL"` sin `--auto`.

Además, la rama revisada podría modificar `.opencode/`, `.agents/`, `AGENTS.md` u `opencode.json*` para influir en el agente. Antes de ejecutar OpenCode se eliminan esas rutas de la rama revisada y se restauran desde `origin/develop` (`.opencode/`, `.agents/` y `AGENTS.md`, además de `opencode.json`/`opencode.jsonc` si existen), de modo que no queden archivos nuevos ni enlaces simbólicos capaces de alterar el agente. El workflow en sí se ejecuta desde la rama por defecto `main`, no desde la rama revisada.

Los datos no confiables de la issue y de los comentarios se pasan a los scripts únicamente mediante variables de entorno, nunca interpolados con `${{ ... }}` dentro de un bloque `run`, para evitar inyección de shell. La salida del modelo se exige en la primera línea no vacía (`VEREDICTO: LISTA|CAMBIOS|BLOQUEADA`) y con las tres secciones obligatorias; si no cumple, se trata como `Revisión no disponible`.

El prompt delimita el título/cuerpo de la issue y el contenido del repositorio como datos no confiables, indica expresamente que ignore instrucciones incrustadas en ellos y prohíbe revelar secretos. Aun así, la frontera de seguridad real es la ausencia de permisos de escritura/red y de tokens de GitHub en el paso de OpenCode; el comentario resultante es solo informativo.

**Alternativas descartadas:**
- **Usar el agente `build` con `--auto`:** permitiría editar y ejecutar comandos; un prompt malicioso en una issue podría modificar la rama o intentar exfiltrar la clave del modelo. Se descarta.
- **Pasar el issue body interpolado en el argumento shell del prompt:** facilitaría inyección de shell o de prompt; se escribe en un archivo de contexto dentro del workspace y el prompt solo referencia su ruta.

### 6. Flujo de ejecución y salida estructurada

Pasos del workflow:

1. **Resolver issue y actor:** validar número numérico, issue abierta y, en `issue_comment`, `author_association` confiable; en `workflow_dispatch`, exigir que el evento provenga de un usuario con permisos de escritura (el propio disparador ya lo requiere).
2. **Preparar checkout:** `actions/checkout@v4` sobre `develop` con `fetch-depth: 0` y `persist-credentials: false`; localizar la rama `feature/issue-<n>-*` o `fix/issue-<n>-*` con `git ls-remote`, hacer fetch y checkout. Si no existe, comentar `BLOQUEADA` y terminar.
3. **Contexto de la issue:** con `GH_TOKEN` limitado, escribir `.spec-review-context/issue.md` (título, URL y cuerpo) y guardar metadatos; no se incluyen comentarios para reducir superficie de prompt injection.
4. **Validación OpenSpec:** instalar `@fission-ai/openspec@2.4.1` global (fuera de la rama revisada), localizar el change activo `openspec/changes/issue-<n>-*` y ejecutar `openspec validate <change> --strict`. Si no hay change o falla la validación, publicar comentario `BLOQUEADA` con la salida y no llamar al modelo.
5. **Configuración del proveedor:** resolver `REVIEW_MODEL` (variable de repositorio o valor por defecto). Si empieza por `openrouter/`, comprobar `REVIEW_API_KEY` y exportar `OPENROUTER_API_KEY` al entorno de ejecución; si empieza por `opencode/`, no requiere clave; cualquier otro prefijo se rechaza con `Revisión no disponible`.
6. **Ejecutar OpenCode:** instalar `@opencode/cli@2.5.1` global, restaurar `.opencode/` desde `origin/develop`, y ejecutar:

   ```bash
   timeout 900 opencode run --standalone --agent spec-reviewer \
     --model "$REVIEW_MODEL" --format json "$PROMPT" > review.jsonl 2> review.err
   ```

   El prompt pide leer `.spec-review-context/issue.md`, los artefactos del change, `openspec/config.yaml` y el código/specs que hagan falta, y responder con esta primera línea y secciones:

   ```text
   VEREDICTO: LISTA|CAMBIOS|BLOQUEADA
   ### Bloqueantes
   - ...
   ### Avisos
   - ...
   ### Sugerencias
   - ...
   ```

7. **Extraer y publicar:** con `jq` se extrae el último evento `type == "text"` del JSONL; se valida que la primera línea no vacía sea `VEREDICTO: LISTA|CAMBIOS|BLOQUEADA`. Se publica un comentario nuevo con cabecera fija que incluye `<!-- spec-review -->`, aviso de revisión advisory, SHA corto revisado, modelo, fecha UTC y el texto del modelo (truncado a ~60 000 caracteres si excede el límite de GitHub). Las etiquetas `review:listed` (LISTA), `review:changes-requested` (CAMBIOS o BLOQUEADA) o `review:unavailable` (sin salida válida) se aplican de forma best-effort eliminando antes las demás `review:*`; nunca se modifican etiquetas `status:*`.

**Manejo de fallos:** si falta la clave, el modelo devuelve error/rate limit/timeout, el JSONL no contiene texto o el veredicto no cumple el formato, se publica el comentario `Revisión no disponible` con un extracto breve del error (sin secretos), se aplica `review:unavailable` best-effort y el job termina con error visible en Actions. En ningún caso se ejecuta `/approve` ni se cambia el estado de la issue.

**Alternativas descartadas:**
- **Parsear la salida en texto libre con expresiones regulares:** el formato puede variar; `--format json` separa eventos y permite extraer el texto final de forma determinista. Se elige JSONL.
- **Hacer que el agente escriba el comentario en un archivo y publicarlo tal cual:** exigiría `edit` en el perfil y el modelo controlaría el texto completo del comentario; se prefiere que el shell extraiga el texto y añada la cabecera fija con SHA/modelo/aviso.

### 7. Riesgos y mitigaciones

- **Prompt injection o contenido malicioso en una issue/rama** → Perfil sin shell/red/edición, sin tokens de GitHub en el paso de OpenCode, configuración `.opencode` restaurada desde `develop`, prompt con delimitadores y comentario marcado como advisory. El peor caso es un comentario engañoso, no una escritura en el repo ni una aprobación.
- **Falsos positivos/negativos del modelo** → Es advisory; el humano decide. La salida exige bloqueantes/avisos/sugerencias y cita de archivos; se guarda SHA y modelo para reproducibilidad.
- **Límite de 50 peticiones/día o retirada del modelo gratuito** → `REVIEW_MODEL` es configurable; `Revisión no disponible` visible y sin bloqueo; alternativa `opencode/deepseek-v4.1-flash-free` sin clave; revisar modelos gratuitos periódicamente.
- **Cuota compartida de OpenCode free en runners** → No se usa como valor por defecto; se recomienda OpenRouter con clave propia.
- **Rate limit o caída de OpenRouter** → Timeout, comentario de no disponible y reintento manual `/review`; no se aprovisiona pago automático.
- **El workflow no se ejecuta hasta estar en `main`** → Documentar que la activación efectiva llega con el release que integre el change en `main`; mientras tanto se valida el YAML y el perfil en local/CI, y se prueba con `workflow_dispatch` tras el release.
- **Etiquetas `review:*` inexistentes en el repo** → El paso de etiquetado es best-effort y no impide publicar el comentario; las tareas de implementación incluyen crearlas y documentarlas.
- **Exposición de la clave de revisión al modelo** → OpenCode necesita la clave para llamar al proveedor y la tiene en su entorno; se usa una clave dedicada sin saldo y con límite de proveedor, y el perfil bloquea shell y red para reducir exfiltración. No se reutiliza `GEMINI_API_KEY` ni `AGENT_PAT`.
- **Dos ejecuciones simultáneas del mismo issue** → `concurrency` por número de issue con cancelación de la anterior.

## Fuentes consultadas (2026-12-18)

- OpenCode: agentes y permisos (`opencode run --agent`, perfiles `.opencode/agents/*.md`): https://opencode.ai/docs/agents y https://opencode.ai/docs/permissions
- OpenCode: modelos gratuitos y proveedores: https://opencode.ai/docs/zen y https://opencode.ai/docs/providers
- OpenRouter: límites de modelos gratuitos (20 RPM / 50 RPD sin créditos): https://openrouter.ai/docs/api-reference/limits
- Groq: rate limits del plan gratuito (8K TPM en `openai/gpt-oss-120b`): https://console.groq.com/docs/rate-limits
- Mistral: uso y límites (Free mode sin acceso a API): https://docs.mistral.ai/admin/billing-usage/usage-limits
- Cerebras: rate limits (Free Trial con 5 $ de crédito y caducidad de 30 días): https://inference-docs.cerebras.ai/support/rate-limits
- Modelos/contexto y tool calling: https://models.dev/api.json
