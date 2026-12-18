# Design

## Context & Scope

Esta especificación cubre la implementación de los componentes de infraestructura y despliegue en producción para **throwers-app** sobre Oracle Cloud Always Free (arquitectura aprobada en la issue #43). El sistema se basa en contenedores Docker gestionados mediante Docker Compose, con Caddy como proxy inverso y terminación TLS, SQLite persistente en volumen local, y scripts de backup automatizados hacia Oracle Cloud Object Storage (S3 compatible).

## Proposed Architecture & Components

### 1. Dockerfile (`Dockerfile`)
- **Base:** `node:24-bookworm-slim` para compatibilidad nativa con binarios ARM64 (Oracle Ampere A1) y AMD64.
- **Estrategia multi-stage:**
  1. `deps`: instala dependencias de producción (`npm ci --omit=dev` y compilación de `better-sqlite3`).
  2. `builder`: compila la aplicación Next.js 16 en modo standalone (`output: "standalone"` en `next.config.ts`).
  3. `runner`: imagen final limpia que copia los ficheros standalone, assets públicos, migraciones de Drizzle y scripts de soporte, ejecutándose con usuario no root (`nextjs` UID 1001).
- **Healthcheck:** comprobación periódica sobre `/api/health` o endpoint raíz.

### 2. Orquestación (`compose.yaml`)
- **Servicios:**
  - `app`: contenedor principal de Next.js, puerto interno 3000, volumen `/app/data` apuntando a `/srv/throwers/data` en el host, reinicio `unless-stopped`.
  - `migrate`: servicio one-shot que ejecuta `npm run db:migrate` y `npm run db:seed` antes de que la app arranque o reciba tráfico.
  - `caddy`: proxy inverso Caddy con volúmenes para configuración y certificados Let's Encrypt persistentes, exponiendo puertos 80 y 443.
- **Redes y Volúmenes:** red bridge interna y volumen nombrado o bind-mount persistente local en el host `/srv/throwers/data`.

### 3. Proxy Caddy (`deploy/Caddyfile`)
- Gestión automática de certificados TLS (Let's Encrypt).
- Redirección HTTP a HTTPS.
- Protección mediante `basicauth` provisional basada en hashes generados por Caddy para las credenciales definidas en variables de entorno (`BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD_HASH`).

### 4. Automatización de Backups y Verificación (`scripts/`)
- `scripts/backup-sqlite.sh`:
  - Realiza un backup online consistente usando el comando `.backup` de SQLite o copia segura del archivo con bloqueo temporal mínimo.
  - Comprime el fichero resultante con timestamp.
  - Aplica políticas de retención local (7 diarios, 4 semanales).
  - Sube la copia al bucket S3 de Oracle Cloud Object Storage usando `aws-cli` o cliente compatible S3 (`rclone` / `curl` / `s3cmd`).
- `scripts/verify-sqlite-backup.sh`:
  - Restaura la copia en un directorio temporal.
  - Ejecuta `sqlite3 <db> "PRAGMA integrity_check;"` y verifica recuentos básicos de tablas principales.

### 5. CI/CD GitHub Actions (`.github/workflows/publish-image.yml`)
- Disparador en tags de release (`v*`) o manual (`workflow_dispatch`).
- Pasos:
  1. Lint, typecheck y test (`npm run check`).
  2. Configuración de Docker Buildx para soporte multi-arquitectura (`linux/amd64`, `linux/arm64`).
  3. Login a GitHub Container Registry (`ghcr.io`).
  4. Build y push de la imagen con tags inmutables (versión y SHA).

### 6. Runbook Operativo (`docs/deployment.md`)
- Documento guía paso a paso para:
  - Provisión de la VM Ubuntu 24.04 en Oracle Cloud y configuración de Security Lists (puertos 80, 443, SSH).
  - Configuración del dominio y DNS en Cloudflare.
  - Clonado y configuración de variables en `.env`.
  - Primer despliegue con Docker Compose (`docker compose up -d`).
  - Actualización de versión y procedimiento de rollback rápido por etiqueta.
  - Ejecución manual y restauración de backups ante desastres.

## Security & Compliance

- Ningún secreto ni fichero `.env` ni base de datos (`data/*.db`) se incluye en el repositorio ni en la imagen Docker.
- Credenciales de acceso (Basic Auth) y claves de Object Storage inyectadas exclusivamente mediante variables de entorno en producción.
- Ejecución como usuario no root en contenedores.
- Superficie de red minimizada con puertos abiertos estrictamente necesarios (80, 443 y SSH restringido).

## Verification Plan

1. **Validación OpenSpec:**
   - Ejecutar `npx @fission-ai/openspec@2.4.1 validate issue-54-implementar-despliegue-oracle-cloud --strict`.
2. **Validación de código y build:**
   - Ejecutar `npm run check` (lint, typecheck y build local).
   - Ejecutar `./scripts/post-edit-hook.sh`.
3. **Validación de artefactos:**
   - Comprobar sintaxis de `compose.yaml` (`docker compose config`).
   - Comprobar sintaxis y funcionamiento de scripts de backup y verificación en entorno local/test.
