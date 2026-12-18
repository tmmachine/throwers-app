# Proposal

## Why

La issue #43 estableció la decisión y arquitectura de despliegue en producción sobre Oracle Cloud Always Free (Docker Compose + Caddy, SQLite persistente, backups a Object Storage). Esta issue (#54) implementa los artefactos de infraestructura y automatización necesarios para llevar throwers-app a producción: Dockerfile multi-stage, `compose.yaml`, `Caddyfile`, workflow de GHCR, scripts de backup online y verificación, y el runbook de despliegue.

## What Changes

- Añadir un `Dockerfile` multi-stage basado en Node 24 (Debian slim) para compilar Next.js 16 en modo standalone e incluir `better-sqlite3` para Linux amd64 y arm64, ejecutándose como usuario no root con healthcheck.
- Añadir la etapa/servicio de migraciones y seed idempotente en el arranque, integrado con la imagen sin descargas `npx` en tiempo de ejecución.
- Añadir `compose.yaml` con servicios `app`, `migrate` y `caddy`, volumen persistente `/srv/throwers/data`, variables de entorno y healthchecks.
- Añadir `Caddyfile` con TLS automático, redirección HTTP→HTTPS y HTTP Basic Auth provisional hasta la llegada de la autenticación de aplicación (#48).
- Añadir un workflow de GitHub Actions (`publish-image.yml`) para construir y publicar la imagen en GHCR con etiquetas inmutables en tags/releases de `main`.
- Añadir scripts de backup online de SQLite y subida a Oracle Cloud Object Storage (`scripts/backup-sqlite.sh`), además de scripts de verificación de integridad (`scripts/verify-sqlite-backup.sh`).
- Añadir el runbook de despliegue, actualización, rollback y recuperación ante desastres en `docs/deployment.md`.
- Actualizar el `README.md` con el enlace al runbook y la referencia a las variables de entorno de producción.

## Capabilities

### New Capabilities
- `production-deployment-implementation`: Implementación de los ficheros de Docker, Caddy, workflows, scripts de backup/restauración y runbook operativo para desplegar throwers-app en producción.

### Modified Capabilities
- `production-deployment-architecture`: Se actualizan y concretan los detalles técnicos de los artefactos de despliegue (Docker, Caddy, backups y runbook) cumpliendo con los requisitos especificados en la decisión.

## Impact

- Nuevos ficheros de infraestructura y automatización: `Dockerfile`, `compose.yaml`, `Caddyfile`, `scripts/backup-sqlite.sh`, `scripts/verify-sqlite-backup.sh`, `.github/workflows/publish-image.yml`, `docs/deployment.md`.
- Modificación del `README.md` para incluir la referencia al runbook de producción.
- Sin cambios en la lógica de negocio ni componentes de la aplicación web.
