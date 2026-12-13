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
| `npm run spec:new -- <n>` | Convierte una issue en spec, rama y PR |
| `npm run git:feature -- <slug>` | Crea `feature/<slug>` desde `develop` |
| `npm run git:fix -- <slug>` | Crea `fix/<slug>` desde `develop` |
| `npm run git:release -- <version>` | Crea `release/<version>` y sube la versión |
| `npm run git:hotfix -- <slug>` | Crea `hotfix/<slug>` desde `main` |

## Flujo de trabajo (SDD + gitflow)

El proceso completo está en `AGENTS.md`. Resumen:

1. Abre una issue con la plantilla **Especificación (SDD)**. El workflow
   `Spec intake` validará el contenido y aplicará `spec:ready`.
2. `npm run spec:new -- <issue>` genera `specs/<issue>-<slug>.md`, la rama
   `spec/<issue>-<slug>` y una PR a `develop`.
3. Con la spec mergeada, `npm run git:feature -- <slug>` crea la rama de
   implementación. La PR a `develop` debe incluir `Spec: #<issue>`.
4. `CI`, `Gitflow` y `Spec check` validan cada PR. Nada entra en `main` o
   `develop` por push directo.
5. `npm run git:release -- <version>` abre la promoción a `main`; el workflow
   `Release` crea el tag y la GitHub Release.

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
