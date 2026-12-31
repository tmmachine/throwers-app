# Contexto del Proyecto: throwers-app

Aplicación web progresiva (PWA) para la planificación, registro y análisis de entrenamientos de atletismo (lanzamientos: martillo, disco, peso, jabalina) y acondicionamiento de fuerza/potencia. Soporta varios atletas por instalación.

## Dominio de Entrenamiento

- **Lanzamientos (técnica y específico):** registro por sesión de implemento (peso en kg: martillo 7,26 kg, 6 kg, 8 kg, pesado/ligero), tipo de lanzamiento (completo, giros, boleos, parado), número de lanzamientos, nulos, distancia máxima, RPE y sensaciones/notas técnicas.
- **Fuerza y potencia:** levantamiento olímpico (arrancada, cargada), fuerza básica (sentadilla, media sentadilla, press banca), lanzamientos medicinales, saltos/pliometría y trabajo de tronco/rotación. Registro de series, repeticiones, carga (kg) o porcentaje de 1RM, RPE, tonelaje y 1RM estimado.
- **Control de carga y molestias:** volumen semanal (lanzamientos + tonelaje de fuerza), check-in rápido (sueño, energía, estrés, agujetas) y registro de molestias articulares/tendinosas para adaptar cargas.
- **Marcas:** 1RM por atleta y ejercicio en `athlete_maxes`; es la base para convertir porcentajes de carga en kilos.

## Stack Tecnológico

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript estricto + Tailwind CSS 4.
- **Base de datos:** SQLite con Drizzle ORM + `better-sqlite3` (autocontenida, fácil de respaldar).
- **Validación:** Zod.
- **Gráficos:** Recharts (pendiente de integrar).
- **Interfaz:** mobile-first, responsive, modo oscuro.

## Modelo de Datos

Tablas principales: `athletes`, `sessions`, `implements`, `exercises`, `throw_blocks`, `strength_blocks`, `athlete_maxes`, `readiness_logs` y `niggle_reports`. El esquema vive en `src/db/schema.ts`; las migraciones generadas en `drizzle/` se commitean siempre.

## Fuente de Verdad: OpenSpec

Este repositorio usa **OpenSpec** como fuente de verdad de las especificaciones:

- `openspec/specs/` describe el comportamiento actual del sistema.
- `openspec/changes/<change>/` contiene un cambio planificado: `proposal.md`, `specs/`, `design.md` y `tasks.md`.
- `openspec/changes/archive/` guarda los cambios cerrados.
- `openspec/config.yaml` define el esquema (`spec-driven`), el idioma y las reglas del proyecto.

Las skills generadas por OpenSpec están en `.agents/skills/openspec-*`. La skill orquestadora propia es `.agents/skills/openspec-github-workflow/SKILL.md`.

Comandos base:

```bash
npx @fission-ai/openspec@2.4.1 list
npx @fission-ai/openspec@2.4.1 new change <change>
npx @fission-ai/openspec@2.4.1 instructions proposal --change <change>
npx @fission-ai/openspec@2.4.1 status --change <change> --json
npx @fission-ai/openspec@2.4.1 validate --all --strict
npx @fission-ai/openspec@2.4.1 archive <change> --yes
```

## Regla de Oro

**No se modifica código de producción sin un change aprobado en `openspec/changes/<change>/` con `proposal.md`, `specs/`, `design.md` y `tasks.md`.**

Se considera código de producción: `src/**`, `drizzle/**`, `public/**`, `package.json`, `next.config.ts`, `tsconfig.json`, `drizzle.config.ts` y `eslint.config.mjs`. Los cambios solo de documentación, `openspec/**`, `.github/**` o `scripts/**` no requieren change, salvo que cambien comportamiento observable.

Si el alcance cambia durante la implementación, actualiza la spec y el `design.md` antes de seguir. No implementes en silencio algo distinto de lo aprobado.

## Ciclo SDD

Toda funcionalidad o bug complejo sigue este ciclo:

```text
Issue -> Propuesta/Specs -> Design -> Tasks -> Implementación con subagentes -> Revisión -> PR -> Merge
```

### 1. Intake desde la issue

1. Abre una issue con la plantilla **Especificación (SDD)** (`feature_spec.yml`). Añade `spec` y `agent:plan`.
2. Lee la issue con `gh`:

   ```bash
   gh issue view <num> --json number,title,body,labels,author,url,state
   ```

3. Crea la rama desde `develop`:

   ```bash
   git fetch origin --prune
   git switch -c feature/issue-<num>-<slug> origin/develop
   ```

4. Crea el change con OpenSpec:

   ```bash
   npx @fission-ai/openspec@2.4.1 new change issue-<num>-<slug>
   npx @fission-ai/openspec@2.4.1 instructions proposal --change issue-<num>-<slug>
   # escribe proposal.md, specs/ y design.md; NO escribas tasks.md todavía
   npx @fission-ai/openspec@2.4.1 validate issue-<num>-<slug> --strict
   ```

5. Haz commit, push y publica la propuesta en la issue, además de dejarla en `proposal.md`:

   ```bash
   git push -u origin feature/issue-<num>-<slug>
   # Prepara un archivo con un resumen breve (change, rama, capabilities, riesgos),
   # un marcador <!-- openspec-proposal-full:issue-<num> --> y el contenido
   # íntegro de openspec/changes/issue-<num>-<slug>/proposal.md, y publícalo:
   gh issue comment <num> --body-file <archivo-comentario-propuesta>
   gh issue edit <num> --add-label status:awaiting-approval
   ```

   Usa `--body-file` para conservar el Markdown. El comentario MUST incluir `proposal.md` completo (no solo un resumen o un enlace); si corriges `proposal.md` durante la planificación, publica la versión actualizada. `specs/` y `design.md` quedan en la rama.

6. **No implementes código en esta fase.** La fase 1 solo produce planificación.

### 2. Aprobación y desglose de tareas

La aprobación es explícita: un `OWNER`, `MEMBER` o `COLLABORATOR` comenta `/approve` o aplica `status:approved`. Una issue en `status:awaiting-approval` no autoriza implementación.

Tras la aprobación:

```bash
npx @fission-ai/openspec@2.4.1 instructions tasks --change issue-<num>-<slug>
# escribe tasks.md con tareas atómicas - [ ] 1.1 ...
npx @fission-ai/openspec@2.4.1 validate issue-<num>-<slug> --strict
gh issue edit <num> --add-label status:in-progress --remove-label status:awaiting-approval
```

Publica el checklist en la issue con `gh issue comment` y mantén el progreso sincronizado.

### 3. Implementación delegada

- Agrupa las tareas por bloques independientes.
- Para cada bloque, lanza un **subagente limpio** con solo `design.md`, el bloque actual y las reglas de `openspec/config.yaml`. No le pases toda la conversación.
- El subagente implementa solo ese bloque y ejecuta `./scripts/post-edit-hook.sh`.
- Después, lanza un **subagente revisor** con el diff y `specs/` para contrastar los criterios de aceptación.
- Si el revisor encuentra problemas, corrige y repite. Si no, marca la tarea como `[x]` en `tasks.md` y haz commit.

En OpenCode interactivo usa el tool `subagent`; en headless usa `opencode run` con un prompt acotado. El agente principal integra y valida, no delega la responsabilidad final.

### 4. Cierre

```bash
npm run check
npx @fission-ai/openspec@2.4.1 validate --all --strict
npx @fission-ai/openspec@2.4.1 archive issue-<num>-<slug> --yes
git add -A
git commit -m "docs(spec): archive issue-<num>-<slug>"
git push
gh pr create --base develop --head feature/issue-<num>-<slug> --fill
```

La PR debe incluir `Closes #<num>` y enlazar el change. Espera CI en verde, mergea con merge commit y comenta el resumen final en la issue. Como la PR apunta a `develop` (no a la rama por defecto `main`), comprueba si la issue se cerró automáticamente; si sigue abierta, ciérrala con `gh issue close <num> --reason completed` y añade `status:done`. No borres `develop`.

## Hook Post-Edición

El plugin `.opencode/plugins/post-edit/index.ts` ejecuta `./scripts/post-edit-hook.sh` tras cada `edit`/`write` mediante la API V2 `ctx.tool.hook("execute.after")`. Si trabajas fuera de OpenCode o el plugin no está cargado, ejecútalo manualmente:

```bash
./scripts/post-edit-hook.sh
```

El hook ejecuta ESLint sobre los archivos cambiados y `tsc --noEmit`. No ejecuta `next build` para mantenerlo rápido. **No marques una tarea como completada si el hook falla.**

## Gitflow

| Rama | Sale de | Se mergea en | Uso |
| --- | --- | --- | --- |
| `main` | — | — | Producción. Solo releases y hotfixes, siempre vía PR. |
| `develop` | `main` | — | Integración. Base de features, fixes y cambios OpenSpec. |
| `feature/issue-<n>-<slug>` | `develop` | `develop` | Nuevas funcionalidades y cambios planificados. Requiere change aprobado. |
| `fix/issue-<n>-<slug>` | `develop` | `develop` | Correcciones no urgentes. |
| `release/<version>` | `develop` | `main` | Preparación de release, estabilización y bump de versión. |
| `hotfix/<slug>` | `main` | `main` y `develop` | Corrección urgente en producción. |

Reglas:

- Nunca hagas push directo a `main` ni `develop`; todo entra por PR.
- Usa merge commits (`--no-ff` / botón "Merge pull request"), no squash, para conservar la trazabilidad gitflow.
- Borra la rama tras el merge (el repo tiene `delete_branch_on_merge` activado).
- **Nunca abras una PR `develop` → `main`.** La promoción se hace desde `release/*`; si usas `develop` como head, GitHub borraría `develop` al mergear.
- Los PR `main` → `develop` son back-merges de release.
- El workflow `Gitflow` valida rama, base y referencia a spec.

## Commits y Pull Requests

Formato Conventional Commits:

```text
feat(scope): descripción
fix(scope): descripción
docs(scope): descripción
refactor(scope): descripción
test(scope): descripción
chore(scope): descripción
```

- Referencia la issue en el cuerpo: `Closes #12` o `Refs #12`.
- Enlaza el change de OpenSpec en la PR: `Spec: openspec/changes/issue-12-...`.
- Usa la plantilla `.github/pull_request_template.md`.
- No incluyas `.env`, `data/*.db`, `.next`, `node_modules` ni artefactos de build.
- Las PR de `feature/*` deben incluir una referencia `Spec: #<num>` (lo exige `gitflow.yml`).

## Automatización del Entorno

### Scripts npm

| Comando | Efecto |
| --- | --- |
| `npm run setup` | Crea `data/`, aplica migraciones y ejecuta el seed. Idempotente. |
| `npm run dev` | Ejecuta `setup` automáticamente (`predev`) y arranca Next. |
| `npm run check` | Lint + typecheck + build. |
| `npm run typecheck` | TypeScript estricto sin emitir. |
| `npm run lint` | ESLint. |
| `npm run openspec:validate` | `openspec validate --all --strict` con la versión fijada. |
| `npm run spec:gate` | Gate local código → change de OpenSpec. |
| `npm run post-edit` | Ejecuta el hook post-edición. |
| `npm run db:generate` | Genera migración desde el esquema. |
| `npm run db:migrate` | Aplica migraciones. |
| `npm run db:seed` | Carga catálogos base. |
| `npm run db:studio` | Drizzle Studio. |
| `npm run git:feature -- <slug>` | Crea `feature/<slug>` desde `develop`. |
| `npm run git:fix -- <slug>` | Crea `fix/<slug>` desde `develop`. |
| `npm run git:release -- <version>` | Crea `release/<version>` desde `develop` y hace el bump de versión. |
| `npm run git:hotfix -- <slug>` | Crea `hotfix/<slug>` desde `main`. |

### GitHub Actions

| Workflow | Disparador | Función |
| --- | --- | --- |
| `CI` | PR a `develop`/`main`, push a `develop`/`main` | Lint, typecheck, migraciones, seed y build. |
| `OpenSpec` | PR/push a `develop`/`main` | Valida OpenSpec, bloquea código sin change, ejecuta el hook y comenta en la PR. |
| `Gitflow` | PR abierta/editada | Valida nombre de rama, base y referencia a spec. |
| `Spec Review` | Etiqueta `status:awaiting-approval`, comentario `/review`, `workflow_dispatch` | Ejecuta revisión automática advisory con OpenCode, publica comentarios/etiquetas `review:*` y dispara automáticamente la autocorrección (`phase: fix`) si el veredicto es `CAMBIOS` (hasta 2 intentos). |
| `Agent dispatch` | Labels `agent:plan`/`agent:implement`, `/agent`, `/approve`, `/agent fix`, etiqueta `review:changes-requested` (exigiendo `OWNER`/`MEMBER`/`COLLABORATOR`), `workflow_dispatch` | Ejecuta OpenCode headless en fase `plan`, `implement`, `approve` o `fix` y responde en la issue. |
| `Release` | Push a `main` | Crea tag `vX.Y.Z` y GitHub Release si no existe. |

### Agente revisor automático (`Spec Review`)

`.github/workflows/spec-review.yml` ejecuta una revisión **advisory** de propuestas OpenSpec antes de la aprobación humana. Nunca aprueba, no publica `/approve`, no cambia etiquetas `status:*`, no hace push y no modifica código.

- **Disparadores:** etiqueta `status:awaiting-approval` en una issue abierta, comentario `/review` de `OWNER`, `MEMBER` o `COLLABORATOR` en una issue abierta, o `workflow_dispatch` con número de issue.
- **Alcance:** exige rama `feature/issue-<n>-*` o `fix/issue-<n>-*` y change activo en `openspec/changes/issue-<n>-*`; ejecuta `openspec validate <change> --strict` antes del modelo. Si falta la rama/change o falla la validación, publica `BLOQUEADA` sin invocar al modelo.
- **Aislamiento:** el paso de OpenCode no recibe `GITHUB_TOKEN`, `AGENT_PAT` ni secretos de implementación; solo la clave de revisión cuando el modelo la requiere. El comentario y las etiquetas se publican en pasos separados con `contents: read` e `issues: write`. El perfil `.opencode/agents/spec-reviewer.md` es de solo lectura (`read`, `glob`, `grep`); antes de ejecutarlo se restaura `.opencode/`, `.agents/`, `AGENTS.md` y `opencode.json*` desde `origin/develop`.
- **Configuración:** variable de repositorio `REVIEW_MODEL` (por defecto `openrouter/z-ai/glm-5.3:free`) y secret `REVIEW_API_KEY` (solo si el modelo empieza por `openrouter/`). Alternativa sin clave: `REVIEW_MODEL=opencode/deepseek-v4.1-flash-free`.
- **Límites gratuitos:** OpenRouter free permite 20 RPM y 50 peticiones/día sin créditos comprados; los modelos gratuitos de OpenCode no publican cuota diaria y pueden rotar.
- **Veredictos y etiquetas:** `LISTA` → `review:listed`; `CAMBIOS` o `BLOQUEADA` → `review:changes-requested`; fallo, rate limit o salida inválida → comentario `Revisión no disponible` y `review:unavailable`. Las etiquetas `review:*` son informativas y best-effort.
- **Activación:** los eventos `issues` e `issue_comment` usan el workflow de la rama por defecto (`main`); el revisor se activa cuando el change llega a `main` mediante un release. La revisión automática no sustituye la aprobación humana.

### GitHub CLI

```bash
gh auth status
gh issue list --label agent:plan
gh issue view <num>
gh issue comment <num> --body "..."
gh issue edit <num> --add-label status:in-progress
gh pr checks
gh pr merge --merge
```

Todas las automatizaciones locales asumen `gh` autenticado y el remoto `origin` configurado por SSH.

### Limitación conocida

Los commits y PR creados por un workflow con `GITHUB_TOKEN` no disparan otros workflows (GitHub suprime los eventos recursivos). Dos soluciones:

1. **Recomendada:** crea un secret `AGENT_PAT` (fine-grained: `contents: write`, `issues: write`, `pull-requests: write`). `Agent dispatch` lo usa para checkout, push y PR, y los checks arrancan solos.
2. Sin PAT, habilita en **Settings → Actions → General** la opción **Allow GitHub Actions to create and approve pull requests** para que `gh pr create` funcione con `GITHUB_TOKEN`, y relanza los checks y reabre la PR para disparar `Gitflow`:

```bash
gh workflow run ci.yml --ref feature/issue-<num>-<slug>
gh workflow run ci-openspec.yml --ref feature/issue-<num>-<slug>
gh pr close <pr> && gh pr reopen <pr>
```

El modelo del agente se configura con la variable de repositorio `OPENCODE_MODEL` (por defecto `google/gemini-flash-lite-latest`). El secret `GEMINI_API_KEY` es obligatorio.

## Reglas de Desarrollo

1. Código modular y estrictamente tipado en TypeScript. Nada de `any` sin justificación.
2. Verifica `npm run check` (o como mínimo `npm run build`) antes de abrir una PR.
3. Las migraciones se generan con `drizzle-kit generate` y se versionan.
4. No commitees `.env` ni bases de datos locales (`data/*.db`, WAL/SHM).
5. Acceso a base de datos solo en servidor (Server Components/Actions). No importes `better-sqlite3` en componentes cliente.
6. Mantén el diseño mobile-first y el tema oscuro.
7. Actualiza la spec si cambia el alcance aprobado; no la implementes en silencio.
8. Ejecuta `./scripts/post-edit-hook.sh` antes de marcar una tarea como completada.

## Definition of Done

- Issue con un change de OpenSpec aprobado (`status:approved` o `/approve`).
- `proposal.md`, `specs/`, `design.md` y `tasks.md` completos y validados.
- Implementación en `feature/issue-<n>-<slug>` (o `fix/...`) con PR a `develop`.
- `Closes #N` y referencia `Spec:` en la PR; CI y OpenSpec en verde.
- `./scripts/post-edit-hook.sh` pasa.
- Change archivado en `openspec/changes/archive/` y specs actualizadas.
- Migraciones incluidas si cambia el esquema.
- Sin secretos ni bases de datos en el diff.
- Documentación/README actualizados si cambia el uso.
- Release promovida a `main` y back-merge a `develop` cuando aplique.
