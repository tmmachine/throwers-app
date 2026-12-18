# Throwers

Aplicación web para planificar y registrar entrenamientos de lanzamientos
(martillo, disco, peso, jabalina) y de fuerza/potencia. Multi-atleta, mobile-first
y con base de datos SQLite local.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript estricto
- Tailwind CSS 4
- Drizzle ORM + `better-sqlite3`
- Validación con Zod

## Puesta en marcha

Requisitos: Node.js 22 o superior (probado con Node 24), npm y `gh` autenticado
para el flujo SDD.

```bash
npm install
npm run setup   # crea data/, aplica migraciones y carga catálogos
npm run dev     # predev ejecuta setup automáticamente
```

La base de datos se crea en `data/throwers.db` (ignorada por git). Para usar otra
ruta, define `DATABASE_PATH` con una ruta absoluta o relativa al proyecto (ver
`.env.example`).

## Solución de problemas

A continuación se documentan los errores más comunes del flujo OpenSpec y GitHub Actions, junto con sus soluciones:

### 1. `openspec validate` falla con errores de estructura o delta specs
- **Causa:** Algún artefacto en `openspec/changes/<change>/` (`proposal.md`, `specs/`, `design.md`, `tasks.md`) no cumple con el esquema estricto o las referencias cruzadas.
- **Solución:** Ejecuta `npx @fission-ai/openspec@2.4.1 validate <change> --strict` para ver el detalle exacto de la validación y corrige los campos o apartados indicados en los archivos markdown del change.

### 2. El hook post-edición (`./scripts/post-edit-hook.sh` / `npm run post-edit`) falla
- **Causa:** Hay errores de ESLint en los archivos modificados o problemas de tipos detectados por TypeScript (`tsc --noEmit`).
- **Solución:** Revisa la salida del comando, corrige los errores de lint o tipado en el código fuente y vuelve a ejecutar `./scripts/post-edit-hook.sh`. No marques ninguna tarea como completada si este hook falla.

### 3. El comando `gh` falla por falta de permisos o de autenticación
- **Causa:** El CLI de GitHub (`gh`) no está autenticado o el token actual no tiene los permisos requeridos (`contents: write`, `issues: write`, `pull-requests: write`).
- **Solución:** Comprueba el estado con `gh auth status` y autentícate de nuevo ejecutando `gh auth login` o configurando un Personal Access Token (PAT) con los permisos correspondientes.

### 4. Una Pull Request creada por el agente no dispara los workflows de CI (GitHub Actions)
- **Causa:** Por seguridad, GitHub suprime la ejecución recursiva de workflows cuando se crean commits o PRs utilizando el `GITHUB_TOKEN` por defecto.
- **Solución:**
  - **Recomendada:** Configura un secret `AGENT_PAT` (fine-grained con permisos de contenido, issues y PRs) para que las automatizaciones usen dicho token.
  - **Sin PAT:** Relanza manualmente los checks con `gh workflow run ci.yml --ref <rama>` y `gh workflow run ci-openspec.yml --ref <rama>`, o cierra y reabre la PR (`gh pr close <pr> && gh pr reopen <pr>`) para disparar el flujo de validación.

### 5. Fallos en el agente revisor automático (`Spec Review`)
- **Causa:** El secret `REVIEW_API_KEY` no está configurado, el modelo elegido no está disponible, se ha alcanzado el rate limit del proveedor gratuito (OpenRouter) o la salida no contiene un veredicto válido.
- **Solución:** Comprueba que la variable de repositorio `REVIEW_MODEL` y el secret `REVIEW_API_KEY` están definidos correctamente (si usas OpenRouter), o cambia a un modelo sin clave como `opencode/deepseek-v4.1-flash-free`. El workflow publicará un comentario `Revisión no disponible` y aplicará la etiqueta `review:unavailable`, sin bloquear la aprobación humana de la propuesta.

## Scripts

| Script | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run typecheck` | Comprobación de tipos |
| `npm run lint` | ESLint |
| `npm run db:generate` | Genera una migración desde `src/db/schema.ts` |
| `npm run db:migrate` | Aplica las migraciones pendientes |
| `npm run db:push` | Sincroniza el esquema sin migración (solo desarrollo) |
| `npm run db:studio` | Drizzle Studio |
| `npm run db:seed` | Carga implementos y ejercicios base |
| `npm run setup` / `db:setup` | Migraciones + seed idempotentes |
| `npm run check` | Lint + typecheck + build |
| `npm run openspec:validate` | Valida todos los changes y specs de OpenSpec |
| `npm run openspec:list` | Lista los changes activos |
| `npm run spec:gate` | Comprueba que el código tiene su change de OpenSpec |
| `npm run post-edit` | ESLint de archivos cambiados + typecheck |
| `npm run git:feature -- <slug>` | Crea `feature/<slug>` desde `develop` |
| `npm run git:fix -- <slug>` | Crea `fix/<slug>` desde `develop` |
| `npm run git:release -- <version>` | Crea `release/<version>` y sube la versión |
| `npm run git:hotfix -- <slug>` | Crea `hotfix/<slug>` desde `main` |

## Flujo de trabajo (OpenSpec + gitflow)

El proceso completo está en `AGENTS.md` y en la skill
`.agents/skills/openspec-github-workflow/SKILL.md`. Resumen:

1. Abre una issue con la plantilla **Especificación (SDD)** y la etiqueta
   `agent:plan`.
2. El agente (o tú) crea la rama `feature/issue-<n>-<slug>`, el change
   `openspec/changes/issue-<n>-<slug>/` con `proposal.md`, `specs/` y
   `design.md`, y publica en un comentario de la issue el contenido completo de
   `proposal.md` además de dejarlo en la rama. La issue queda en
   `status:awaiting-approval`.
3. Un maintainer responde `/approve` o aplica `status:approved`. Solo entonces
   se genera `tasks.md` y se implementa, delegando bloques a subagentes.
4. `./scripts/post-edit-hook.sh` ejecuta ESLint + typecheck tras cada edición.
5. `CI` y `OpenSpec` validan la PR; `OpenSpec` bloquea código sin change (salvo
   `spec:skip`). `Gitflow` valida rama y base. Nada entra en `main` o `develop`
   por push directo.
6. Al cerrar, `openspec archive` mueve el change a `archive/` y actualiza
   `openspec/specs/`. La PR a `develop` incluye `Closes #<n>`.
7. `npm run git:release -- <version>` abre la promoción a `main`; el workflow
   `Release` crea el tag y la GitHub Release.

## Agente revisor automático (`Spec Review`)

El workflow `.github/workflows/spec-review.yml` revisa de forma **advisory** las propuestas OpenSpec pendientes de aprobación. Nunca aprueba, no publica `/approve`, no hace push, no modifica código y no cambia etiquetas `status:*`.

### Disparadores

- Añadir la etiqueta `status:awaiting-approval` a una issue abierta.
- Comentar `/review` en una issue abierta como `OWNER`, `MEMBER` o `COLLABORATOR`.
- Lanzar manualmente `Spec Review` (`workflow_dispatch`) indicando un número de issue.

Solo se revisan issues abiertas con rama `feature/issue-<n>-*` o `fix/issue-<n>-*` y change activo en `openspec/changes/issue-<n>-*`. Antes de llamar al modelo se ejecuta `openspec validate <change> --strict`; si falla o falta la rama/change se publica un comentario `BLOQUEADA` y no se invoca al modelo.

### Configuración del modelo

- Variable de repositorio (Settings → Secrets and variables → Actions → Variables): `REVIEW_MODEL`.
  - Valor por defecto: `openrouter/z-ai/glm-5.3:free`.
- Secret de repositorio: `REVIEW_API_KEY` (solo necesario si `REVIEW_MODEL` empieza por `openrouter/`).
- Alternativa sin clave: `REVIEW_MODEL=opencode/deepseek-v4.1-flash-free`.

El paso de OpenCode solo recibe la clave del proveedor de revisión cuando el modelo la requiere; no recibe `GITHUB_TOKEN`, `AGENT_PAT` ni secretos de implementación. El comentario y las etiquetas se publican en pasos separados con un token de permisos mínimos (`contents: read`, `issues: write`).

### Límites gratuitos

- **OpenRouter (recomendado):** 20 peticiones/minuto y 50 peticiones/día para cuentas sin créditos comprados. Suficiente para revisiones puntuales.
- **OpenCode free (`opencode/*`):** sin registro ni clave; el límite diario no está publicado y los modelos gratuitos pueden rotar o desaparecer.

Si falta configuración, el proveedor falla, hay rate limit, timeout o la salida no incluye un veredicto válido, el workflow publica `Revisión no disponible` y aplica `review:unavailable` de forma best-effort. La aprobación humana (`/approve` o `status:approved`) no queda bloqueada.

### Veredictos y etiquetas

| Veredicto | Significado | Etiqueta |
| --- | --- | --- |
| `LISTA` | La propuesta cumple los criterios y está lista para decisión humana | `review:listed` |
| `CAMBIOS` | Requiere ajustes antes de aprobar | `review:changes-requested` |
| `BLOQUEADA` | Tiene defectos críticos o falló la validación OpenSpec | `review:changes-requested` |
| `Revisión no disponible` | No se pudo obtener una revisión válida del modelo | `review:unavailable` |

El comentario incluye el SHA revisado, el modelo usado y las secciones de bloqueantes, avisos y sugerencias. La revisión automática **no sustituye** la revisión y aprobación humana.

### Activación

Los disparadores `issues` e `issue_comment` solo ejecutan el workflow que está en la rama por defecto (`main`). Por tanto, el revisor empieza a funcionar cuando el change se integra en `develop` y se promueve a `main` mediante un release; hasta entonces solo se valida el workflow en CI.

## Rutas

- `/` — listado y alta de atletas.
- `/athletes/[athleteId]` — semana actual, sesiones, check-in rápido y molestias.
- `/athletes/[athleteId]/sessions/new` — definición de entrenamiento con bloques
  de lanzamiento y de fuerza. Las cargas de fuerza se pueden indicar en kg o como
  porcentaje del 1RM del atleta.
- `/athletes/[athleteId]/sessions/[sessionId]` — detalle de la sesión, check-in,
  molestias y cierre de la sesión.
- `/athletes/[athleteId]/maxes` — registro de 1RM por ejercicio.

## Modelo de datos

- `athletes`: perfiles de los atletas.
- `sessions`: sesiones planificadas o completadas (fecha, tipo, fase, microciclo).
- `throw_blocks`: bloques de lanzamiento (implemento, técnica, intentos, nulos,
  mejor marca, RPE y notas).
- `strength_blocks`: bloques de fuerza (ejercicio, series, reps, kg o % de 1RM,
  RPE y notas).
- `athlete_maxes`: 1RM por atleta y ejercicio; alimenta el cálculo de porcentajes.
- `readiness_logs`: check-in rápido de sueño, energía, estrés y agujetas.
- `niggle_reports`: molestias articulares/tendinosas con zona, lado, severidad y
  estado.
- `implements` y `exercises`: catálogos iniciales editables desde la base de datos.

Los bloques se guardan de forma agregada (una fila por bloque, no por intento o
serie). Tonelaje, 1RM estimado y volumen semanal se calculan a partir de ellos.

## Notas de desarrollo

- El acceso a SQLite es síncrono y solo se ejecuta en el servidor (Server
  Components y Server Actions).
- Las páginas que leen la base de datos son dinámicas.
- Las migraciones generadas viven en `drizzle/` y deben commitearse.
- Las specs viven en `openspec/`; `openspec/specs/` es el comportamiento actual
  y `openspec/changes/` los cambios planificados. No edites `openspec/specs/` a
  mano para cerrar un cambio.
- El plugin `.opencode/plugins/post-edit/index.ts` ejecuta el hook tras `edit` y
  `write`. Si trabajas fuera de OpenCode, ejecuta `npm run post-edit`.
