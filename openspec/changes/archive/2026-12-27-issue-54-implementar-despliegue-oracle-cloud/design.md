# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- La arquitectura de producción está aprobada en `openspec/specs/production-deployment-architecture/spec.md` (issue #43): Oracle Cloud Always Free, una VM Ubuntu 24.04, Docker Compose, Caddy con HTTPS, SQLite persistente en volumen local y backups fuera de la VM.
- El repositorio no tiene `Dockerfile`, `.dockerignore`, `compose.yaml`, `Caddyfile`, workflow de publicación en GHCR ni scripts de backup/restauración.
- `next.config.ts` declara `serverExternalPackages: ["better-sqlite3"]` pero no `output: "standalone"`; el build standalone de Next.js 16 es requisito de la issue.
- `drizzle-kit` y `tsx` son `devDependencies`; la etapa de migraciones/seed debe incluirlos en la imagen sin ejecutar `npx` con descargas en tiempo de ejecución. Los scripts actuales `db:migrate` y `db:seed` usan los binarios locales.
- La base SQLite está en modo WAL; el backup online debe usar la API/CLI de backup de SQLite en caliente sin detener la aplicación.
- La autenticación de aplicación de #48 ya está fusionada en `develop`. Este change no la modifica: Caddy mantendrá HTTP Basic Auth provisional como capa exterior hasta que #48 esté desplegada y verificada; el runbook indicará cuándo retirarla.
- Las API de Oracle Cloud Object Storage son compatibles con S3 y el bucket debe ser privado; las credenciales viven solo en `.env` de la VM.

## Goals / Non-Goals

**Goals:**
- Producir una imagen Docker multi-arquitectura (amd64/arm64), no root, reproducible y con healthcheck.
- Ejecutar migraciones y seed idempotente en un servicio `migrate` one-shot que bloquee el arranque de `app` si falla y que no descargue paquetes en ejecución.
- Desplegar con Compose (`app`, `migrate`, `caddy`) con persistencia local en `/srv/throwers/data`, TLS automático, redirección HTTPS y Basic Auth provisional.
- Publicar imágenes inmutables en GHCR (versión de release y SHA) solo tras lint/typecheck/build.
- Tener backup online, retención 7 diarios + 4 semanales, subida externa con aviso de fallo y restauración verificada.
- Documentar un runbook operativo completo y un smoke test reproducible.

**Non-Goals:**
- Provisionar la cuenta Oracle, la VM, DNS o certificados reales desde el repositorio o CI.
- Despliegue automático desde CI a la VM, secretos de producción en CI, monitorización externa de pago.
- Alta disponibilidad, múltiples réplicas o cambiar SQLite/Drizzle/`better-sqlite3`.
- Añadir autenticación de aplicación, PWA o analítica; eso pertenece a #48, #52 y #53.

## Decisions

### 1. Imagen Docker multi-stage y build standalone

- **Base:** `node:24-bookworm-slim` en todas las etapas para compatibilidad glibc con binarios nativos de `better-sqlite3` en Linux amd64 y arm64.
- **Etapas:**
  1. `builder` / `deps`: `npm ci` (con dependencias de desarrollo para compilar) e instalación solo en esta etapa de herramientas de compilación (`python3`, `make`, `g++`) si el prebuild de `better-sqlite3` no está disponible; se ejecuta `npm run build` con `output: "standalone"` en `next.config.ts`.
  2. `migrate`: imagen/etapa separada basada en `node:24-bookworm-slim` que contiene `node_modules` con `drizzle-kit` y `tsx`, `drizzle/`, `src/db/seed.ts`, `src/db/schema.ts`, `src/db/index.ts`, `src/lib/` (constantes que importa el esquema), `drizzle.config.ts` y `package.json`. Ejecuta `npm run db:migrate` y `npm run db:seed` usando los binarios locales (sin `npx` ni descargas de red). Es el target que usa el servicio `migrate` de Compose.
  3. `runner`: imagen final sin herramientas de compilación; copia `.next/standalone`, `.next/static`, `public/` si existe y los prebuilds de `better-sqlite3` (amd64/arm64) desde `deps`, y configura `NODE_ENV=production`, `PORT=3000`, `HOSTNAME=0.0.0.0`. Crea/usa usuario no root `nextjs` (UID/GID 1001) y `USER nextjs`.
- **Healthcheck:** el contenedor `app` ejecuta un healthcheck con Node (`fetch("http://127.0.0.1:3000/login")`) esperando HTTP 200; `/login` es la ruta pública que no requiere sesión ni toca SQLite. El healthcheck de Compose usa la misma comprobación.
- **`.dockerignore`:** excluye `.git`, `node_modules`, `.next`, `data`, `*.db*`, `.env`, `.env.*` (permitiendo solo lo necesario del build), documentación no necesaria y artefactos locales para que secretos y bases de datos nunca entren en el contexto de build.

**Alternativas descartadas:**
- **Imagen `alpine`:** `musl` complica los binarios nativos de `better-sqlite3` en multi-arquitectura; se elige Debian slim.
- **`next start` sin standalone:** requiere copiar todo `node_modules` y no cumple el criterio de build standalone; se añade `output: "standalone"`.
- **Instalar `drizzle-kit`/`tsx` en tiempo de ejecución con `npx`:** puede descargar paquetes, depende de red y rompe la reproducibilidad; se incluyen en la etapa `migrate`.
- **Un único contenedor que migre y arranque la app:** mezcla responsabilidades y dificulta impedir el arranque ante fallo; se usa un servicio one-shot separado con `depends_on` condicional.

### 2. Orquestación Compose y arranque seguro

- `compose.yaml` define red bridge interna, volumen bind persistente del host `/srv/throwers/data:/app/data`, `DATABASE_PATH=/app/data/throwers.db`, `NODE_ENV=production` y variables desde `.env` (no versionado).
- `migrate`: `image` con target `migrate` (construida localmente o desde GHCR con sufijo de etapa si aplica), `restart: "no"`, mismo volumen y `DATABASE_PATH`; ejecuta migraciones y seed idempotente. Debe terminar con código 0.
- `app`: `depends_on: migrate: condition: service_completed_successfully`, `restart: unless-stopped`, healthcheck; no publica el puerto 3000 al host, solo en la red interna para Caddy. Una migración o seed fallido deja `migrate` en error y `app` no arranca.
- `caddy`: imagen oficial `caddy:2`, puertos `80:80`, `443:443` (y `443:udp` si se habilita HTTP/3), volúmenes de configuración `deploy/Caddyfile` en solo lectura y volúmenes persistentes `caddy_data`/`caddy_config`, `depends_on: app: condition: service_healthy`, variables `DOMAIN`, `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD_HASH` desde `.env`.
- **Backup previo al despliegue:** el runbook fija como paso obligatorio ejecutar y verificar `scripts/backup-sqlite.sh` antes de actualizar imágenes; no se ejecuta dentro de `docker compose up` para no mezclar ciclo de vida de contenedores con copias externas.

**Alternativas descartadas:**
- **Volumen nombrado de Docker en lugar de bind mount:** dificulta backups y restauración directa y el requisito pide el volumen persistente en `/srv/throwers/data`; se usa bind mount del host.
- **Publicar el puerto 3000 de `app`:** amplía la superficie de red; solo Caddy publica 80/443 y accede a `app:3000` por la red interna.
- **`restart: always` en `migrate`:** repetiría migraciones/seed ante fallos; `restart: "no"` con dependencia condicional es más seguro.

### 3. Caddy con TLS, cabeceras y Basic Auth provisional

- `deploy/Caddyfile` define el sitio `{$DOMAIN}` con TLS automático de Let's Encrypt (HTTP-01/TLS-ALPN) y `encode zstd gzip`.
- Redirección HTTP→HTTPS gestionada por Caddy (puerto 80 redirige a HTTPS).
- Cabeceras básicas: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` y `Permissions-Policy` acotada.
- `basic_auth` con `{$BASIC_AUTH_USER}` y `{$BASIC_AUTH_PASSWORD_HASH}` (hash generado con `caddy hash-password` y guardado solo en `.env`), protegiendo todas las rutas; la app de #48 queda como segunda capa cuando esté desplegada.
- Runbook documenta Cloudflare con registro DNS A del subdominio en modo **DNS only** para el MVP; si se activa el proxy de Cloudflare, usar SSL/TLS **Full (strict)** con Origin Certificate o DNS-01 en Caddy, manteniendo la redirección y sin exponer el origen.

**Alternativas descartadas:**
- **Certificados manuales:** caducan y añaden operación; se usa TLS automático de Caddy.
- **Escribir el hash o credenciales Basic Auth en el Caddyfile:** incumple el requisito de secretos fuera del repositorio; se usan variables de entorno.
- **DNS-01 como opción por defecto:** requiere plugin/credenciales del proveedor DNS; para DNS only el reto HTTP estándar es suficiente y DNS-01 queda documentado como alternativa si se activa proxy.

### 4. Publicación de imagen en GHCR

- `.github/workflows/publish-image.yml` se dispara en `release: types: [published]` (tags de release de `main`) y `workflow_dispatch` para reintentos manuales; comprueba que el commit/tag corresponde a `main` antes de publicar.
- Ejecuta `npm ci` y `npm run check` (lint + typecheck + build) antes de construir la imagen.
- Usa `docker/setup-qemu-action` y `docker/setup-buildx-action`, login en `ghcr.io` con `GITHUB_TOKEN` (`permissions: contents: read`, `packages: write`) y construye para `linux/amd64,linux/arm64`.
- Publica `ghcr.io/<owner>/throwers-app:v<version>` y `ghcr.io/<owner>/throwers-app:sha-<commit-sha>` (runner) y sus equivalentes `v<version>-migrate` y `sha-<commit-sha>-migrate` (etapa de migraciones) como etiquetas inmutables; no se publica `latest` para evitar ambigüedad. Ejecuta un smoke de `better-sqlite3` y de migraciones/seed en `linux/amd64` y `linux/arm64`. No usa secretos de aplicación ni de producción.
- El runbook fija las etiquetas inmutables en Compose para desplegar y hacer rollback.

**Alternativas descartadas:**
- **Publicar solo `latest`:** impide identificar y volver a una versión concreta; se usan versión y SHA.
- **Construir en cada push a `develop`:** genera imágenes no desplegables y consume minutos; solo release/tag de `main` y dispatch manual.
- **Guardar credenciales GHCR como secretos de aplicación:** basta el `GITHUB_TOKEN` del workflow con permisos mínimos.

### 5. Backups, retención y aviso de fallos

- `scripts/backup-sqlite.sh` (ejecutado en la VM por cron/systemd timer y en el paso previo al despliegue):
  - Crea un snapshot consistente en caliente con `sqlite3 "$DATABASE_PATH" ".backup '$TMP_DB'"` (API de backup online de SQLite; no copia el archivo WAL en caliente).
  - Valida el snapshot con `PRAGMA integrity_check` y lo comprime con `gzip` en `BACKUP_DIR` (por defecto `/srv/throwers/backups`).
  - Aplica retención local: 7 copias diarias y 4 semanales, borrando antiguas solo tras verificar las nuevas.
  - Sube la copia comprimida al bucket privado de Oracle Cloud Object Storage usando AWS CLI (`aws s3 cp --endpoint-url ...`) con `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_REGION`, `AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY` desde `.env`.
  - Si falla la subida externa: conserva la copia local, escribe el error real en stderr, sale con código distinto de 0 y, si `BACKUP_ALERT_WEBHOOK_URL` está definida, envía un aviso HTTP POST con el fallo. El runbook configura systemd/cron para capturar el fallo y el webhook opcional.
- `scripts/verify-sqlite-backup.sh`: descomprime la copia indicada en un directorio temporal, ejecuta `PRAGMA integrity_check` (esperando `ok`) y comprueba tablas principales y recuentos mínimos; limpia el temporal y devuelve código 0/1.
- `scripts/restore-sqlite-backup.sh`: descarga una copia concreta desde Object Storage (o acepta una ruta local), la verifica con `verify-sqlite-backup.sh`, muestra/valida el destino y, con confirmación explícita, detiene `app`, sustituye la base (con copia de seguridad previa) y vuelve a arrancar `app` y Caddy. El runbook incluye la prueba de restauración desde Object Storage antes del go-live y la frecuencia mensual.

**Alternativas descartadas:**
- **Copiar `throwers.db` con `cp` en caliente:** puede perder transacciones del WAL o corromper la copia; se usa `.backup` de SQLite.
- **Solo retención local en la VM:** no protege ante pérdida de la VM; se sube a Object Storage y se verifica la copia externa.
- **`rclone`/`s3cmd`/`curl`:** añaden herramientas/formatos distintos; AWS CLI funciona con la API S3 compatible de Oracle y es fácil de documentar. Queda como alternativa si el entorno prefiere otro cliente.
- **Marcar el backup como exitoso si falla la subida:** ocultaría pérdida de protección externa; el script falla y avisa.

### 6. Runbook y verificación reproducible

`docs/deployment.md` documentará, en orden y con comandos copiables:

1. Provisión de la VM Ubuntu 24.04 en Oracle Cloud Always Free, instalación de Docker/Compose, sqlite3, AWS CLI y usuario de despliegue.
2. Security Lists/firewall: 80/tcp y 443/tcp públicos (y 443/udp si aplica), SSH restringido por IP; sin exponer 3000 ni SQLite.
3. Subdominio en Cloudflare (registro A, DNS only; alternativa proxied Full strict/Origin Certificate o DNS-01).
4. Creación de `.env` en la VM (propietario/permisos 600) con `DOMAIN`, `DATABASE_PATH`, `AUTH_*` si aplica #48, `BASIC_AUTH_*`, credenciales S3 y `BACKUP_ALERT_WEBHOOK_URL`; generación de hashes con `caddy hash-password` y `npm run auth:hash` cuando corresponda.
5. Primer despliegue: backup inicial si existe base, `docker compose pull`/`build`, `docker compose up -d`, comprobación de `migrate` y healthchecks.
6. Actualización: backup previo verificado, `docker compose pull`, `docker compose up -d`, verificación de migración y smoke test; rollback por etiqueta de imagen anterior y, si la migración es incompatible, restauración del backup previo.
7. Restauración por desastre desde Object Storage con `restore-sqlite-backup.sh` y prueba documentada antes del go-live.
8. Smoke test reproducible: acceso HTTPS válido, `401`/reto Basic Auth sin credenciales, login/creación/lectura de datos, persistencia tras `docker compose restart` y ejecución de `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh`.

`README.md` incluirá el enlace a `docs/deployment.md`, la tabla de variables de producción y no contendrá credenciales reales.

## Risks / Trade-offs

- **Binarios nativos `better-sqlite3` en amd64 y arm64** → usar `node:24-bookworm-slim`, compilar en `builder` y construir multi-arquitectura en CI; smoke de arranque en ambas plataformas en el workflow.
- **Migración o seed fallido deja la app sin arrancar** → `depends_on` con `condition: service_completed_successfully` y `restart: "no"` en `migrate`; el runbook define rollback de imagen y restauración de backup.
- **Fuga de secretos en la imagen o en git** → `.dockerignore`, `.gitignore`, `.env` solo en VM, `.env.example` con placeholders y revisión del workflow sin secretos de producción.
- **Conflicto TLS con proxy Cloudflare** → documentar DNS only para el MVP y Full (strict) con Origin Certificate/DNS-01 si se activa el proxy; no exponer el origen sin TLS.
- **Fallo de subida a Object Storage o credenciales caducadas** → copia local intacta, exit code distinto de 0, aviso por webhook/log y verificación periódica de restauración.
- **Copia SQLite inconsistente en WAL** → usar `.backup` online y `PRAGMA integrity_check` sobre cada snapshot antes de considerarlo válido.
- **Basic Auth provisional y #48** → #48 ya está en `develop`; Caddy Basic Auth se mantiene como capa exterior hasta desplegar y verificar #48, evitando dejar la app sin protección durante la transición.
- **Rollback con cambios de esquema** → backup previo obligatorio y procedimiento de restauración documentado; nunca se publica una imagen sin backup verificado en el runbook.
- **Coste/recursos Always Free** → mantener una sola VM/instancia y una sola réplica escribiendo SQLite; sin réplicas ni servicios gestionados de pago.

## Verification Plan

- `npx --yes @fission-ai/openspec@2.4.1 validate issue-54-implementar-despliegue-oracle-cloud --strict` y `validate --all --strict`.
- `npm run check` y `./scripts/post-edit-hook.sh` tras la implementación.
- `docker compose config` para validar sintaxis y expansión de variables; `docker build` de los targets `runner` y `migrate` (multi-arquitectura en CI).
- Pruebas locales de `backup-sqlite.sh` (snapshot + `verify-sqlite-backup.sh` + retención con archivos simulados), `restore-sqlite-backup.sh` sobre copia local y fallo de subida externa con aviso/exit code.
- Verificación del workflow `publish-image.yml` en CI y smoke manual documentado en `docs/deployment.md`.
