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

## Autenticación y acceso

El acceso está protegido con credenciales de entorno para el cuerpo técnico. No
hay usuarios ni contraseñas en SQLite ni en el repositorio, y no existen
credenciales por defecto.

Variables obligatorias (ver `.env.example`; `.env` está ignorado por git):

| Variable | Descripción |
| --- | --- |
| `AUTH_USERNAME` | Usuario único del cuerpo técnico (no vacío, máximo 200 caracteres). |
| `AUTH_PASSWORD_HASH` | Hash `scrypt$N$r$p$sal$hash` de la contraseña. |
| `AUTH_SECRET` | Secreto de firma HMAC de la cookie de sesión (mínimo 32 caracteres). |

Generar el hash de la contraseña sin dejarla en el historial (mínimo 12
caracteres):

```bash
npm run auth:hash
# En entornos no interactivos: printf '%s' 'contraseña-larga' | npm run auth:hash --silent
```

Generar un `AUTH_SECRET` aleatorio:

```bash
openssl rand -base64 48
```

Copia los valores a `.env` y arranca la aplicación. Sin las tres variables
válidas el sistema **falla cerrado**: las rutas protegidas responden `503` sin
datos, el login no emite cookie y las Server Actions se rechazan sin escribir.
La validación es perezosa (en tiempo de petición), por lo que `npm run build`
funciona en CI sin secretos.

La sesión viaja en una cookie `throwers_session` firmada con HMAC-SHA256,
`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en producción y caducidad
absoluta de 12 horas. En producción es obligatorio servir la aplicación por
HTTPS (el despliegue con Caddy de las issues #43/#54 lo gestiona); sin HTTPS la
cookie `Secure` no se envía. Rotar `AUTH_SECRET` invalida todas las sesiones y
rotar la contraseña requiere regenerar `AUTH_PASSWORD_HASH`.

Limitaciones conocidas:

- No hay revocación individual de sesiones en servidor; caducan a las 12 horas
  o al rotar `AUTH_SECRET`.
- La mitigación de fuerza bruta es en memoria por IP (5 intentos fallidos en
  15 minutos bloquean la IP 15 minutos, con retardo progresivo acotado). Un
  reinicio limpia los contadores y no se comparte entre instancias; el proxy
  inverso (Caddy/WAF) es una capa complementaria recomendable.
- La IP se toma de `x-forwarded-for` / `x-real-ip`, por lo que la aplicación
  debe estar detrás del proxy inverso.

Verificación reproducible del acceso:

1. Configura un `.env` con las tres variables y arranca con `npm run dev` (o
   `npm run build && npm start`).
2. Sin cookie, `curl -i http://localhost:3000/` responde `307`/`302` a
   `/login`; `GET /login` responde `200`; las rutas de atletas redirigen a
   `/login`.
3. Un POST de Server Action sin sesión (cabecera `Next-Action` o método no GET)
   responde `401` sin modificar la base de datos.
4. Inicia sesión en `/login` con usuario y contraseña válidos: se emite la
   cookie y redirige a `/`; las rutas y acciones funcionan con normalidad.
5. Pulsa «Salir»: se elimina la cookie y se redirige a `/login`; las peticiones
   posteriores vuelven a ser denegadas.
6. Comprobaciones del repositorio: `npm run check`,
   `npx --yes @fission-ai/openspec@2.4.1 validate --all --strict` y
   `./scripts/post-edit-hook.sh`.

## Despliegue en producción

El runbook completo está en [`docs/deployment.md`](docs/deployment.md). Resumen
de la arquitectura: Oracle Cloud Always Free (VM Ubuntu 24.04), Docker Compose
con servicios `migrate` (one-shot), `app` (Next.js standalone, usuario no root)
y `caddy` (TLS Let's Encrypt + Basic Auth provisional), volumen persistente
`/srv/throwers/data:/app/data` y backups fuera de la VM en Oracle Cloud Object
Storage.

El workflow `.github/workflows/publish-image.yml` publica la imagen multi-arquitectura
(`linux/amd64` y `linux/arm64`) en GHCR al publicar una GitHub Release de
`main`, con etiquetas inmutables `vX.Y.Z` y `sha-<commit>` para la aplicación y
`vX.Y.Z-migrate` / `sha-<commit>-migrate` para las migraciones.

Variables de producción (ver `.env.example`; nunca guardes secretos reales en
git; los valores con `$` van entre comillas simples en `.env`):

| Variable | Descripción |
| --- | --- |
| `DOMAIN` | Subdominio público servido por Caddy con TLS automático. |
| `BASIC_AUTH_USER` | Usuario de HTTP Basic Auth provisional de Caddy. |
| `BASIC_AUTH_PASSWORD_HASH` | Hash bcrypt generado con `caddy hash-password`. |
| `AUTH_USERNAME` | Usuario de la autenticación de aplicación (#48). |
| `AUTH_PASSWORD_HASH` | Hash scrypt generado con `npm run auth:hash`. |
| `AUTH_SECRET` | Secreto de firma HMAC de la cookie de sesión (mínimo 32 caracteres). |
| `THROWERS_IMAGE` | Imagen inmutable del runner en GHCR (`vX.Y.Z` o `sha-...`). |
| `THROWERS_MIGRATE_IMAGE` | Imagen inmutable de migraciones/seed en GHCR. |
| `THROWERS_DATA_DIR` | Directorio del host montado en `/app/data` (por defecto `/srv/throwers/data`). |
| `DATABASE_PATH` | Ruta de SQLite en el host para los scripts de backup/restore. |
| `BACKUP_DIR` | Directorio local de backups (por defecto `/srv/throwers/backups`). |
| `BACKUP_S3_ENDPOINT` | Endpoint S3 compatible de Oracle Cloud Object Storage. |
| `BACKUP_S3_BUCKET` | Bucket privado de backups. |
| `BACKUP_S3_REGION` | Región del bucket/endpoint. |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | Credenciales S3 limitadas al bucket. |
| `BACKUP_ALERT_WEBHOOK_URL` | URL opcional que recibe un POST JSON si falla el backup. |

Herramientas operativas del repositorio:

- `scripts/backup-sqlite.sh`: backup online, compresión, verificación,
  retención de 7 diarios + 4 semanales y subida a Object Storage.
- `scripts/verify-sqlite-backup.sh`: comprueba integridad y tablas principales
  restaurando en un directorio temporal.
- `scripts/restore-sqlite-backup.sh`: descarga/verifica/restaura con confirmación
  explícita, copia previa de la base y parada/arranque controlados.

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

### 6. Conflictos de rebase automático en fases no-plan del agente
- **Causa:** Durante las fases `approve`, `implement` o `fix`, el workflow intenta rebasar la rama de la issue sobre `origin/develop`, pero hay cambios incompatibles.
- **Solución:** El workflow intenta resolver los conflictos automáticamente con OpenCode en un paso aislado (sin `AGENT_PAT` ni `GH_TOKEN`) y exige que pasen `POST_EDIT_MODE=ci ./scripts/post-edit-hook.sh`, `npm run check` y `npx @fission-ai/openspec@2.4.1 validate --all --strict`. Solo si todo pasa publica la rama con `--force-with-lease`, comenta los archivos en conflicto y continúa la fase. Si la resolución o alguna validación falla, aplica un rollback local, deja intacta la rama remota, comenta el motivo en la issue y detiene la ejecución. En ese caso, clona la rama localmente, resuelve los conflictos, haz commit y push, y reintenta la fase.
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
| `npm run auth:hash` | Genera un hash scrypt para `AUTH_PASSWORD_HASH` |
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
   Antes de aprobar, si `Spec Review` emite `CAMBIOS`, la propuesta puede
   corregirse con `/agent fix` o mediante la autocorrección disparada por
   `review:changes-requested` (máximo 2 intentos automáticos) sin salir de
   `status:awaiting-approval`.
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

El paso de OpenCode solo recibe la clave del proveedor de revisión cuando el modelo la requiere; no recibe `GITHUB_TOKEN`, `AGENT_PAT` ni secretos de implementación. El comentario y las etiquetas se publican en pasos separados con un token de permisos mínimos (`contents: read`, `issues: write`). El job añade `actions: write` únicamente para invocar `workflow_dispatch` de la fase `fix` de `Agent dispatch`; ese permiso no se expone al paso de OpenCode.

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

### Autocorrección de propuestas (`fix`)

Cuando `Spec Review` emite `CAMBIOS`, el workflow aplica `review:changes-requested` y, si la issue está abierta, conserva `status:awaiting-approval`, no tiene `status:approved`, `status:in-progress` ni `status:done`, y hay rama y change válidos, publica un comentario con el marcador `<!-- spec-autofix-attempt -->` y dispara `Agent dispatch` en fase `fix` mediante `workflow_dispatch` (hasta 2 intentos automáticos por issue). Al alcanzar el límite se detiene la automatización y se pide intervención manual.

- **Corrección manual:** un `OWNER`, `MEMBER` o `COLLABORATOR` puede comentar `/agent fix` o añadir la etiqueta `review:changes-requested` (esta última respeta el límite de 2 intentos) en una issue abierta con última revisión `Spec Review` con veredicto `CAMBIOS`. El comando `/agent fix` no consume el contador automático.
- **Alcance:** la fase `fix` solo puede modificar `proposal.md`, `design.md` y `specs/**/spec.md` del change activo de la issue. El workflow rechaza cambios en `tasks.md`, `archive/`, código de producción o cualquier ruta fuera del change, ejecuta `openspec validate <change> --strict` y solo entonces hace commit y push a la rama de la issue.
- **Resultado:** se republica `proposal.md` completo con el marcador `<!-- openspec-proposal-full:issue-<n> -->`, la issue permanece en `status:awaiting-approval` y `Spec Review` se relanza mediante `AGENT_PAT`; sin `AGENT_PAT` se comenta que un maintainer debe ejecutar `/review`. La fase `fix` nunca crea `tasks.md`, no implementa código, no archiva, no abre PR, no publica `/approve` ni cambia a `status:approved`/`status:in-progress`.
- **Aprobación humana:** sigue siendo obligatoria; una autocorrección no aprueba la propuesta ni autoriza a implementar. Los comandos heredados `/opencode` y `/oc` están retirados y no forman parte de la automatización soportada.

### Activación

Los disparadores `issues` e `issue_comment` solo ejecutan el workflow que está en la rama por defecto (`main`). Por tanto, el revisor y la autocorrección (`Spec Review` → `Agent dispatch` fase `fix`, y el relanzamiento posterior de `Spec Review`) empiezan a funcionar cuando los workflows se integran en `develop` y se promueven a `main` mediante un release; hasta entonces solo se validan en CI o mediante `workflow_dispatch` cuando el workflow está disponible en la rama. Si `Agent dispatch` no dispone de `AGENT_PAT` o el límite de 2 intentos se ha agotado, la corrección debe pedirse manualmente con `/agent fix` o `/review`.

## Rutas

- `/login` — acceso del cuerpo técnico (pública, sin datos de atletas).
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
