# Proposal

**Issue:** #54 — https://github.com/tmmachine/throwers-app/issues/54

## Why

La issue [#43](https://github.com/tmmachine/throwers-app/issues/43) estableció la decisión y arquitectura de despliegue en producción sobre Oracle Cloud Always Free (Docker Compose + Caddy, SQLite persistente, backups a Object Storage) y su spec `production-deployment-architecture` ya está aprobada y archivada. Esta issue (#54) implementa los artefactos de infraestructura, automatización y operación necesarios para llevar throwers-app a producción: Dockerfile multi-stage, `compose.yaml`, Caddyfile, workflow de publicación en GHCR, scripts de backup/verificación/restauración y el runbook de despliegue.

El despliegue actual no dispone de imagen reproducible, arranque con migraciones controladas, proxy HTTPS con Basic Auth provisional, publicación versionada de imágenes ni backups fuera de la VM. Sin estos elementos no se puede publicar la aplicación con un coste de 0 €/mes y recuperación verificable.

## What Changes

- Añadir `Dockerfile` multi-stage basado en Node 24 Debian bookworm slim para compilar Next.js 16 en modo standalone, incluir `better-sqlite3` en Linux amd64 y arm64, ejecutar como usuario no root e incorporar un healthcheck operativo.
- Añadir una etapa de migraciones en la imagen que incluya `drizzle-kit`, `tsx` y el seed idempotente, ejecutada sin descargas `npx` en tiempo de ejecución; un fallo de migración o seed impide arrancar la nueva versión de la aplicación.
- Añadir `.dockerignore` para excluir secretos, `.env`, bases de datos, artefactos de build y documentación innecesaria del contexto de la imagen.
- Ajustar `next.config.ts` con `output: "standalone"`, cambio mínimo estrictamente necesario para que el build Docker standalone requerido por la issue funcione y copie `better-sqlite3` como dependencia externa.
- Añadir `compose.yaml` con servicios `app`, `migrate` (one-shot) y `caddy`, volumen persistente `/srv/throwers/data:/app/data`, `DATABASE_PATH=/app/data/throwers.db`, `NODE_ENV=production`, healthchecks y variables desde `.env` fuera de git.
- Añadir `deploy/Caddyfile` con TLS automático de Let's Encrypt para el subdominio configurado en Cloudflare, redirección HTTP→HTTPS, cabeceras de seguridad básicas y HTTP Basic Auth provisional con hash en variable de entorno.
- Añadir `.github/workflows/publish-image.yml` para ejecutar lint, typecheck y build, construir la imagen multi-arquitectura y publicarla en GHCR con etiquetas inmutables de versión de release y SHA del commit ante tags/releases de `main`, sin secretos en el repositorio.
- Añadir `scripts/backup-sqlite.sh` para backup online consistente de SQLite, compresión, retención local de 7 diarios y 4 semanales, subida automática a un bucket privado de Oracle Cloud Object Storage (API S3 compatible) con credenciales de `.env`, aviso si falla la copia externa y ejecución obligatoria antes de cada despliegue.
- Añadir `scripts/verify-sqlite-backup.sh` para validar `PRAGMA integrity_check` y contenido esperado en una ubicación temporal, y `scripts/restore-sqlite-backup.sh` para restaurar una copia desde Object Storage o local con verificación previa.
- Añadir `docs/deployment.md` con el runbook completo de provisión de VM/red/Cloudflare, variables de entorno, despliegue, actualización, rollback por etiqueta de imagen, restauración por desastre y prueba de restauración desde Object Storage antes del go-live.
- Actualizar `README.md` con el enlace al runbook, las variables de entorno de producción y el flujo de verificación.
- Añadir la capability nueva `production-deployment-implementation` con su delta de especificación.

## Capabilities

### New Capabilities
- `production-deployment-implementation`: implementación verificable de la imagen Docker, migraciones/seed, orquestación Compose, proxy Caddy, publicación GHCR, backups/verificación/restauración y runbook operativo sobre la arquitectura ya aprobada en `production-deployment-architecture`.

### Modified Capabilities

(ninguna)

## Out of Scope

- Alta de la cuenta Oracle Cloud, creación de la VM, recursos de red/security lists, dominio o subdominio en Cloudflare: se documentan en el runbook, no se provisionan desde este repositorio ni desde CI.
- Despliegue automático desde GitHub Actions a la VM, integración de secretos de producción en CI o SSH automatizado.
- Alta disponibilidad, réplicas múltiples, escalado horizontal o migración a otro motor de base de datos.
- Alertas de monitorización externas de pago; solo se incluye el aviso de fallo de backup y los healthchecks definidos.
- Autenticación de aplicación (#48), PWA (#52), análisis/gráficos (#53) o cambios funcionales de entrenamientos; #54 solo añade la protección provisional HTTP Basic Auth de Caddy. La autenticación de aplicación de #48 ya está fusionada en `develop` y se mantendrá como capa interna cuando se despliegue esta infraestructura.
- Modificar el esquema SQLite, migraciones existentes, dependencias de aplicación o la lógica de negocio.

## Impact

- **Infraestructura y Docker:** `Dockerfile`, `.dockerignore`, `compose.yaml`, `deploy/Caddyfile`.
- **Configuración de build:** `next.config.ts` (`output: "standalone"`), necesario para el criterio de compilación standalone; sin cambios en lógica de negocio.
- **CI/CD:** `.github/workflows/publish-image.yml` (nuevo workflow; no modifica los workflows existentes).
- **Scripts operativos:** `scripts/backup-sqlite.sh`, `scripts/verify-sqlite-backup.sh`, `scripts/restore-sqlite-backup.sh`.
- **Documentación:** `docs/deployment.md` y actualización de `README.md` (enlace al runbook y variables de producción).
- **OpenSpec:** `openspec/changes/issue-54-implementar-despliegue-oracle-cloud/` con `proposal.md`, `design.md` y `specs/production-deployment-implementation/spec.md`; la spec `production-deployment-architecture` de #43 no cambia.
- **Dependencias y datos:** no se añaden dependencias a la aplicación; no se versionan `.env`, credenciales ni bases de datos; se mantiene SQLite/Drizzle/`better-sqlite3` y una sola instancia escribiendo.
