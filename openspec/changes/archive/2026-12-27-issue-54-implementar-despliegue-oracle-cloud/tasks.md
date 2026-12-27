# Tasks

## 1. Imagen Docker standalone y build

- [x] 1.1 Añadir `output: "standalone"` en `next.config.ts` sin alterar el resto de configuración y verificar con `npm run build` que se genera `.next/standalone/server.js`.
- [x] 1.2 Crear `.dockerignore` excluyendo `.env*`, `data`, bases SQLite, `.next`, `node_modules`, `.git`, `openspec` y artefactos locales; verificar que `git check-ignore`/inspección no incluye secretos ni bases en el contexto.
- [x] 1.3 Crear `Dockerfile` multi-stage (`deps`, `builder`, `migrate`, `runner`) sobre `node:24-bookworm-slim` con `npm ci`, build standalone, etapa `migrate` con `drizzle-kit`/`tsx` y binarios locales, usuario no root `nextjs` (UID/GID 1001) y `HEALTHCHECK` contra `/login`; verificar con `npm run build` y, si Docker está disponible, `docker build --target runner` y `--target migrate`.
- [x] 1.4 Verificar que el build standalone incluye `better-sqlite3` y que la etapa `migrate` ejecuta migraciones y seed con `DATABASE_PATH` temporal sin usar `npx`; documentar/ajustar si el binario nativo requiere herramientas de compilación.

## 2. Orquestación Compose, Caddy y publicación GHCR

- [x] 2.1 Crear `compose.yaml` con servicios `migrate` one-shot, `app` (sin publicar 3000, `depends_on` `service_completed_successfully`, healthcheck, volumen persistente `/srv/throwers/data:/app/data`) y `caddy` (80/443, Caddyfile en solo lectura, volúmenes de datos/config); validar con `docker compose config` usando variables de prueba.
- [x] 2.2 Crear `deploy/Caddyfile` con TLS automático, redirección HTTP→HTTPS, cabeceras de seguridad y `basic_auth` mediante `BASIC_AUTH_USER`/`BASIC_AUTH_PASSWORD_HASH`; validar sintaxis con Caddy si está disponible o revisión de configuración.
- [x] 2.3 Crear `.github/workflows/publish-image.yml` con validación (`npm ci` + `npm run check`), permisos mínimos, publicación multi-arquitectura `linux/amd64,linux/arm64` en GHCR con etiquetas inmutables de versión y SHA para `runner` y `migrate`, y smoke de `better-sqlite3`/migraciones por plataforma; verificar YAML y coherencia con `release.yml`.

## 3. Backups, verificación y restauración de SQLite

- [x] 3.1 Crear `scripts/backup-sqlite.sh` con backup online (`.backup`), `PRAGMA integrity_check`, verificación con el script de verificación, compresión gzip, retención local/remota 7 diarios + 4 semanales, subida a Object Storage con AWS CLI, aviso webhook y fallo con código distinto de 0 conservando la copia local; verificar con base temporal, stub de `aws`/`curl` y prueba de fallo de subida.
- [x] 3.2 Crear `scripts/verify-sqlite-backup.sh` que descomprima en temporal, compruebe `PRAGMA integrity_check`, tablas principales y muestre recuentos; verificar con backup real y con fichero corrupto.
- [x] 3.3 Crear `scripts/restore-sqlite-backup.sh` que descargue de S3 o use ruta local, verifique antes de restaurar, pida confirmación explícita, pare `app`/`caddy`, guarde copia previa, sustituya la base eliminando `-wal`/`-shm`, ajuste permisos y rearranque; verificar con stub de composición y base temporal.

## 4. Runbook y documentación

- [x] 4.1 Crear `docs/deployment.md` con provisión Oracle/Ubuntu/firewall/cloud, Cloudflare, variables `.env`, despliegue inicial, actualización con backup previo, rollback por etiqueta, restauración por desastre, prueba de restauración desde Object Storage y smoke test reproducible; revisar que todos los comandos referencian scripts y variables existentes.
- [x] 4.2 Actualizar `README.md` y `.env.example` con enlace al runbook y variables de producción sin credenciales reales; verificar referencias y `npm run openspec:validate`.

## 5. Verificación de integración

- [x] 5.1 Ejecutar `./scripts/post-edit-hook.sh`, `npm run check`, `npx --yes @fission-ai/openspec@2.4.1 validate --all --strict` y las pruebas de los scripts de backup/verificación/restauración; corregir cualquier fallo y registrar resultados.
- [x] 5.2 Revisar el diff completo contra la spec (`production-deployment-implementation`) y el `design.md`, comprobar que no se incluyen `.env`, bases ni artefactos y actualizar la propuesta/design si algo difiere.

## Workflow follow-up

- Archivar el change en `openspec/changes/archive/` y actualizar la spec `production-deployment-implementation`.
- Abrir PR a `develop` con `Closes #54` y `Spec: #54`, esperar checks en verde y fusionar con merge commit.
