# production-deployment-implementation Specification

## ADDED Requirements

### Requirement: Dockerfile multi-stage standalone con better-sqlite3
El sistema SHALL contar con un `Dockerfile` multi-stage basado en Node 24 (Debian bookworm slim) que compile Next.js 16 en modo standalone, compile e incluya correctamente los binarios nativos de `better-sqlite3` para las arquitecturas de destino (amd64 y arm64), corra como usuario no root e incorpore un healthcheck operativo.

#### Scenario: Compilación standalone e inclusión de better-sqlite3
- **WHEN** se construye la imagen Docker
- **THEN** se compila correctamente la aplicación en modo standalone, se incluyen las dependencias nativas de `better-sqlite3` y la aplicación arranca sin errores de módulos nativos en Linux amd64 o arm64.

#### Scenario: Usuario no root y healthcheck
- **WHEN** se ejecuta el contenedor de la aplicación
- **THEN** el proceso principal se ejecuta como un usuario sin privilegios y el contenedor responde al healthcheck configurado.

### Requirement: Orquestación con Docker Compose
El sistema SHALL incluir un fichero `compose.yaml` que gestione los servicios `app`, `migrate` (one-shot de migración y seed con `drizzle-kit` y tsx) y `caddy`, montando un volumen persistente local para SQLite y configurando variables de entorno seguras y healthchecks.

#### Scenario: Arranque coordinado con migrate
- **WHEN** se ejecuta `docker compose up -d`
- **THEN** el servicio `migrate` se ejecuta y completa con éxito antes de que el servicio `app` empiece a servir tráfico.

#### Scenario: Persistencia local y aislamiento
- **WHEN** se recrean los contenedores
- **THEN** los datos de la base de datos permanecen intactos en el volumen persistente montado en `/srv/throwers/data`.

### Requirement: Proxy Caddy con TLS y autenticación provisional
El sistema SHALL incluir un `Caddyfile` para configurar el proxy inverso con TLS automático (Let's Encrypt), redirección de HTTP a HTTPS y autenticación HTTP Basic Auth provisional basada en variables de entorno, protegiendo todas las rutas de la aplicación web.

#### Scenario: Redirección y TLS
- **WHEN** un cliente accede por HTTP o HTTPS al dominio de producción
- **THEN** Caddy redirige HTTP a HTTPS y sirve la aplicación mediante TLS automático con cabeceras de seguridad.

#### Scenario: HTTP Basic Auth provisional
- **WHEN** un usuario no autenticado intenta acceder a cualquier ruta de la app
- **THEN** Caddy exige credenciales HTTP Basic Auth válidas antes de permitir el acceso.

### Requirement: Workflow de GitHub Actions para GHCR
El proyecto SHALL incluir un workflow de GitHub Actions que valide el código (lint/typecheck/build) y construya y publique la imagen multi-arquitectura en GitHub Container Registry (GHCR) con etiquetas inmutables (versión y SHA) ante tags o releases en `main`.

#### Scenario: Publicación en GHCR ante release
- **WHEN** se publica un tag o release en `main`
- **THEN** el workflow ejecuta las verificaciones, construye la imagen y la publica en GHCR con etiquetas de versión y SHA.

### Requirement: Automatización de backups y verificación
El sistema SHALL proporcionar scripts para realizar un backup online consistente de SQLite sin interrumpir el servicio (`scripts/backup-sqlite.sh`), comprimirlo, verificar su integridad con `PRAGMA integrity_check` (`scripts/verify-sqlite-backup.sh`) y subirlo de forma automática a Oracle Cloud Object Storage (S3 compatible), además de ejecutar un backup previo a cada despliegue.

#### Scenario: Backup online y subida a Object Storage
- **WHEN** se ejecuta el script de backup programado o previo al despliegue
- **THEN** se genera un snapshot consistente, se verifica su integridad, se comprime y se sube de forma segura al bucket externo.

#### Scenario: Retención y control de fallos
- **WHEN** se ejecutan múltiples backups
- **THEN** se mantiene la retención configurada (7 diarios y 4 semanales) y, si falla la subida externa, se conserva la copia local y se registra el error.

### Requirement: Runbook de operaciones y despliegue
El repositorio SHALL incluir un runbook detallado en `docs/deployment.md` que documente la provisión inicial, configuración de Cloudflare, gestión de variables de entorno, despliegue, actualización, rollback por etiqueta y procedimientos de recuperación ante desastres.

#### Scenario: Documentación completa de operaciones
- **WHEN** un operador consulta `docs/deployment.md`
- **THEN** dispone de todos los pasos necesarios para desplegar, actualizar, hacer rollback y restaurar backups ante desastres en Oracle Cloud Always Free.
