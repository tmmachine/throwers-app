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

## Flujo de Trabajo: SDD (Spec-Driven Development)

Este repositorio trabaja con SDD: **toda funcionalidad nace de una issue de GitHub y se aprueba como spec antes de implementarse**.

> **Bootstrap:** la versión inicial (app + infraestructura SDD/gitflow/CI) se
> integró como commit fundacional con la issue #1 como origen. A partir de
> `v0.1.0`, todo cambio sigue el flujo completo sin excepciones.

### 1. Crear la issue de especificación

- Usa la plantilla **"Especificación (SDD)"** al abrir la issue. Añade la etiqueta `spec` (la plantilla ya la incluye).
- La issue debe cubrir: contexto/problema, resultado esperado, alcance, fuera de alcance, criterios de aceptación, notas técnicas, riesgos y área afectada.
- El workflow `Spec intake` valida las secciones y aplica `spec:ready` o `spec:invalid`. Una issue sin `spec:ready` no debe implementarse.

### 2. Convertir la issue en spec

```bash
npm run spec:new -- <numero-de-issue>
```

El script:

1. Lee la issue con `gh`.
2. Valida las secciones obligatorias.
3. Crea `specs/<issue>-<slug>.md` con metadatos y enlace a la issue.
4. Crea la rama `spec/<issue>-<slug>` desde `develop`.
5. Hace commit, push y abre una PR a `develop` (o actualiza la existente).

La PR de spec debe revisarse y mergearse **antes** de implementar. El workflow `Spec check` valida el formato.

### 3. Implementar

```bash
npm run git:feature -- nombre-corto
# crea feature/nombre-corto desde develop y hace fetch previo
```

- Commits pequeños con Conventional Commits.
- La PR debe ir a `develop` e incluir `Spec: #<numero>` en el cuerpo (el workflow `Gitflow` lo exige para ramas `feature/*`).
- No se mergea sin CI en verde (`CI / Quality checks`).

### 4. Release

```bash
npm run git:release -- 0.2.0
# crea release/0.2.0 desde develop, sube versión y abre PR a main
```

- La release se mergea a `main` con merge commit.
- El workflow `Release` crea la etiqueta `vX.Y.Z` y la GitHub Release.
- Después, `main` se back-mergea a `develop` (PR `main` → `develop`) para no perder el commit de release.

### 5. Hotfix

```bash
npm run git:hotfix -- descripcion
```

Sale de `main`, se mergea a `main` y se back-mergea a `develop`. Requiere issue de bug (`bug`) y PR con CI verde.

## Gitflow

| Rama | Sale de | Se mergea en | Uso |
| --- | --- | --- | --- |
| `main` | — | — | Producción. Solo releases y hotfixes, siempre vía PR. |
| `develop` | `main` | — | Integración. Base de features, fixes y specs. |
| `feature/<slug>` | `develop` | `develop` | Nuevas funcionalidades. Requiere spec. |
| `fix/<slug>` | `develop` | `develop` | Correcciones no urgentes. |
| `spec/<issue>-<slug>` | `develop` | `develop` | Documento de especificación. |
| `release/<version>` | `develop` | `main` | Preparación de release, estabilización y bump de versión. |
| `hotfix/<slug>` | `main` | `main` y `develop` | Corrección urgente en producción. |

Reglas:

- Nunca hagas push directo a `main` ni `develop`; todo entra por PR.
- Usa merge commits (`--no-ff` / botón "Merge pull request"), no squash, para conservar la trazabilidad gitflow.
- Borra la rama tras el merge (el repo tiene `delete_branch_on_merge` activado).
- **Nunca abras una PR `develop` → `main`.** La promoción se hace desde `release/*`; si usas `develop` como head, GitHub borraría `develop` al mergear.
- Los PR `main` → `develop` son back-merges de release.
- El workflow `Gitflow` valida rama y base de cada PR.

## Commits y Pull Requests

Formato Conventional Commits:

```
feat(scope): descripción
fix(scope): descripción
docs(scope): descripción
refactor(scope): descripción
test(scope): descripción
chore(scope): descripción
```

- Referencia la issue/spec en el cuerpo: `Spec: #12` o `Closes #12`.
- PRs de feature: enlace a la spec, resumen, evidencia de pruebas y checklist.
- Usa la plantilla `.github/pull_request_template.md`.
- No incluyas `.env`, `data/*.db`, `.next`, `node_modules` ni artefactos de build.

## Automatización del Entorno

### Scripts npm

| Comando | Efecto |
| --- | --- |
| `npm run setup` | Crea `data/`, aplica migraciones y ejecuta el seed. Idempotente. |
| `npm run dev` | Ejecuta `setup` automáticamente (`predev`) y arranca Next. |
| `npm run check` | Lint + typecheck + build. |
| `npm run typecheck` | TypeScript estricto sin emitir. |
| `npm run lint` | ESLint. |
| `npm run db:generate` | Genera migración desde el esquema. |
| `npm run db:migrate` | Aplica migraciones. |
| `npm run db:seed` | Carga catálogos base. |
| `npm run db:studio` | Drizzle Studio. |
| `npm run spec:new -- <n>` | Convierte una issue en spec + rama + PR. |
| `npm run git:feature -- <slug>` | Crea `feature/<slug>` desde `develop`. |
| `npm run git:fix -- <slug>` | Crea `fix/<slug>` desde `develop`. |
| `npm run git:release -- <version>` | Crea `release/<version>` desde `develop` y hace el bump de versión. |
| `npm run git:hotfix -- <slug>` | Crea `hotfix/<slug>` desde `main`. |

### GitHub Actions

| Workflow | Disparador | Función |
| --- | --- | --- |
| `CI` | PR a `develop`/`main`, push a `develop`/`main` | Lint, typecheck, migraciones, seed y build. |
| `Gitflow` | PR abierta/editada | Valida nombre de rama, base y referencia a spec. |
| `Spec intake` | Issue con etiqueta `spec` | Valida secciones y aplica `spec:ready`/`spec:invalid`. |
| `Spec check` | PR que toca `specs/**` | Valida frontmatter, enlace a issue y secciones. |
| `Release` | Push a `main` | Crea tag `vX.Y.Z` y GitHub Release si no existe. |

### GitHub CLI

```bash
gh auth status
gh issue list --label spec
gh pr checks
gh pr merge --merge --delete-branch
```

Todas las automatizaciones locales asumen `gh` autenticado y el remoto `origin` configurado por SSH.

## Reglas de Desarrollo

1. Código modular y estrictamente tipado en TypeScript. Nada de `any` sin justificación.
2. Verifica `npm run check` (o como mínimo `npm run build`) antes de abrir una PR.
3. Las migraciones se generan con `drizzle-kit generate` y se versionan.
4. No commitees `.env` ni bases de datos locales (`data/*.db`, WAL/SHM).
5. Acceso a base de datos solo en servidor (Server Components/Actions). No importes `better-sqlite3` en componentes cliente.
6. Mantén el diseño mobile-first y el tema oscuro.
7. Actualiza la spec si cambia el alcance aprobado; no la implementes en silencio.

## Definition of Done

- Issue con `spec:ready` y spec mergeada en `develop`.
- Implementación en rama `feature/*` (o `fix/*`) con PR a `develop`.
- `Spec: #N` en la PR y CI en verde.
- Migraciones incluidas si cambia el esquema.
- Sin secretos ni bases de datos en el diff.
- Documentación/README actualizados si cambia el uso.
- Release promovida a `main` y back-merge a `develop` cuando aplique.
