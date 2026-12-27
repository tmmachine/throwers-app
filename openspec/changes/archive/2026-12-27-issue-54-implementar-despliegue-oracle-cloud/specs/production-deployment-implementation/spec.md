# production-deployment-implementation Specification

## Purpose

Definir los artefactos y procedimientos de implementación del despliegue en producción de throwers-app sobre Oracle Cloud Always Free (Docker Compose + Caddy), concretando la arquitectura aprobada en `production-deployment-architecture`.

## ADDED Requirements

### Requirement: Imagen Docker multi-stage standalone con better-sqlite3
El sistema SHALL incluir un `Dockerfile` multi-stage basado en Node 24 (Debian bookworm slim) que compile Next.js 16 en modo standalone, incluya `better-sqlite3` funcionando en Linux amd64 y arm64, ejecute el proceso como usuario no root e incorpore un healthcheck operativo. El contexto de build MUST excluir `.env`, credenciales, bases de datos y artefactos de build mediante `.dockerignore`.

#### Scenario: Compilación standalone e inclusión de better-sqlite3
- **WHEN** se construye la imagen Docker para Linux amd64 o arm64
- **THEN** se compila correctamente la aplicación en modo standalone, se incluyen los binarios/dependencias nativas de `better-sqlite3` y la aplicación arranca sin errores de módulos nativos

#### Scenario: Usuario no root y healthcheck
- **WHEN** se ejecuta el contenedor de la aplicación
- **THEN** el proceso principal corre como un usuario sin privilegios y el healthcheck configurado comprueba una ruta pública de la aplicación y responde correctamente

#### Scenario: Imagen sin secretos ni base de datos
- **WHEN** se inspecciona el contexto de build o la imagen resultante
- **THEN** no contiene `.env`, contraseñas, claves de backup, `data/*.db` ni artefactos de build locales

### Requirement: Etapa de migraciones y seed sin descargas en ejecución
La imagen SHALL incluir una etapa/servicio de migraciones que contenga `drizzle-kit`, `tsx` y el seed idempotente, ejecutándose sin `npx` ni descargas de paquetes en tiempo de ejecución. Un fallo de migración o seed MUST impedir que la nueva versión de la aplicación empiece a servir tráfico y MUST quedar registrado.

#### Scenario: Migración y seed incluidos en la imagen
- **WHEN** se ejecuta la etapa de migraciones en un entorno sin acceso a Internet
- **THEN** `drizzle-kit` y `tsx` están disponibles localmente y las migraciones y el seed idempotente se completan sin descargar paquetes

#### Scenario: Fallo de migración o seed
- **WHEN** una migración o el seed devuelve un error
- **THEN** el servicio de migraciones termina con código distinto de 0, el fallo queda registrado y el servicio `app` no arranca ni recibe tráfico

### Requirement: Orquestación con Docker Compose
El sistema SHALL incluir un fichero `compose.yaml` con servicios `app`, `migrate` (one-shot) y `caddy`, volumen persistente local `/srv/throwers/data:/app/data`, `DATABASE_PATH=/app/data/throwers.db`, `NODE_ENV=production`, healthchecks y variables/secretos desde `.env` fuera de git. `app` MUST depender de que `migrate` complete con éxito y no MUST exponer el puerto interno 3000 fuera de la red de Compose.

#### Scenario: Arranque coordinado con migrate
- **WHEN** se ejecuta `docker compose up -d` con una base existente o vacía
- **THEN** el servicio `migrate` se ejecuta y completa con éxito antes de que `app` empiece a servir tráfico y `caddy` espera a que `app` esté healthy

#### Scenario: Persistencia local tras reinicio
- **WHEN** se reinician o recrean los contenedores
- **THEN** los atletas, sesiones, marcas y check-ins permanecen intactos en el volumen persistente montado en `/srv/throwers/data`

#### Scenario: Variables y secretos fuera de git
- **WHEN** se revisa el repositorio o el fichero Compose
- **THEN** los valores sensibles no están versionados y se inyectan desde `.env` con los permisos y variables documentados en el runbook

### Requirement: Proxy Caddy con TLS, cabeceras y autenticación provisional
El sistema SHALL incluir un Caddyfile para el subdominio configurado en Cloudflare con TLS automático de Let's Encrypt, redirección HTTP→HTTPS, cabeceras de seguridad básicas y HTTP Basic Auth provisional basada en variables de entorno, protegiendo todas las rutas de la aplicación.

#### Scenario: Redirección y TLS
- **WHEN** un cliente accede por HTTP o HTTPS al dominio de producción
- **THEN** Caddy redirige HTTP a HTTPS, sirve la aplicación con certificado TLS válido y añade las cabeceras de seguridad configuradas

#### Scenario: HTTP Basic Auth provisional
- **WHEN** un usuario sin credenciales intenta acceder a cualquier ruta de la app
- **THEN** Caddy exige credenciales HTTP Basic Auth válidas antes de permitir el acceso y el hash de la contraseña se toma de una variable de entorno, no del repositorio

#### Scenario: Configuración DNS en Cloudflare documentada
- **WHEN** se revisa el runbook de despliegue
- **THEN** se documenta el subdominio con registro A en modo DNS only y, si se activa el proxy, la configuración Full (strict) con Origin Certificate o DNS-01

### Requirement: Workflow de GitHub Actions para GHCR
El proyecto SHALL incluir un workflow de GitHub Actions que valide el código con lint, typecheck y build, construya la imagen multi-arquitectura (amd64 y arm64) y la publique en GitHub Container Registry (GHCR) con etiquetas inmutables de versión de release y SHA del commit ante tags o releases de `main`, sin secretos de aplicación en el repositorio o workflow.

#### Scenario: Publicación en GHCR ante release
- **WHEN** se publica un tag o release en `main`
- **THEN** el workflow ejecuta lint, typecheck y build antes de construir y publicar la imagen en GHCR con etiquetas de versión y SHA del commit

#### Scenario: Sin secretos ni mutabilidad de etiquetas
- **WHEN** se revisa el workflow y las imágenes publicadas
- **THEN** el workflow usa permisos mínimos y `GITHUB_TOKEN` para GHCR sin secretos de producción y no publica imágenes mutables como `latest`

### Requirement: Backups automáticos, retención y aviso de fallos
El sistema SHALL proporcionar `scripts/backup-sqlite.sh` para realizar un backup online consistente de SQLite sin interrumpir el servicio, comprimirlo, aplicar retención de 7 copias diarias y 4 semanales, subirlo automáticamente a un bucket privado de Oracle Cloud Object Storage (API S3 compatible) con credenciales de `.env` y avisar si falla la copia externa. El backup MUST ejecutarse antes de cada despliegue y conservar la copia local si falla la subida externa.

#### Scenario: Backup online y subida a Object Storage
- **WHEN** se ejecuta el script de backup programado o previo al despliegue
- **THEN** se genera un snapshot consistente de SQLite sin detener la aplicación, se comprueba su integridad, se comprime y se sube al bucket privado externo

#### Scenario: Retención de copias
- **WHEN** se ejecutan múltiples backups y transcurre la retención configurada
- **THEN** se conservan 7 copias diarias y 4 semanales y se eliminan las más antiguas solo tras verificar las copias más recientes

#### Scenario: Fallo de la copia externa
- **WHEN** falla la subida al bucket de Object Storage
- **THEN** el script registra el error real, emite un aviso, conserva la copia local, termina con código distinto de 0 y no marca el backup como exitoso

### Requirement: Verificación y restauración de backups
El sistema SHALL proporcionar scripts para verificar una copia restaurándola en una ubicación temporal y comprobar `PRAGMA integrity_check` y el contenido esperado, y para restaurar una copia desde Object Storage o local con verificación previa. La prueba de restauración desde Object Storage MUST documentarse y ejecutarse antes del go-live.

#### Scenario: Verificación de integridad y contenido
- **WHEN** se ejecuta el script de verificación sobre una copia comprimida
- **THEN** la copia se descomprime en un directorio temporal, pasa `PRAGMA integrity_check`, contiene las tablas principales y el resultado queda registrado en la salida y el código de salida

#### Scenario: Restauración desde Object Storage
- **WHEN** se ejecuta el script de restauración con una copia indicada
- **THEN** descarga la copia desde Object Storage o la toma de una ruta local, la verifica antes de aplicar, hace copia de seguridad del estado previo, restaura la base con la aplicación detenida y vuelve a arrancar los servicios

#### Scenario: Prueba de restauración documentada
- **WHEN** se completa la preparación del go-live
- **THEN** el runbook registra la prueba de restauración desde Object Storage, el resultado y el tiempo de recuperación antes de abrir el servicio

### Requirement: Runbook operativo y documentación
El repositorio SHALL incluir un runbook en `docs/deployment.md` con provisión inicial de la VM/origen de red, configuración del subdominio y firewall en Cloudflare/Oracle Cloud, variables de entorno, despliegue, actualización, rollback por etiqueta de imagen, restauración por desastre y smoke test documentado. `README.md` MUST actualizarse con el enlace al runbook y las variables de entorno de producción.

#### Scenario: Documentación completa de operaciones
- **WHEN** un operador consulta `docs/deployment.md`
- **THEN** dispone de los pasos necesarios para provisionar la VM y la security list, configurar Cloudflare y `.env`, desplegar, actualizar con backup previo, hacer rollback por etiqueta de imagen y restaurar backups ante desastres

#### Scenario: Smoke test documentado
- **WHEN** se sigue el smoke test del runbook sobre el despliegue
- **THEN** se verifica acceso HTTPS con certificado válido, rechazo `401` sin credenciales, creación y lectura de datos, persistencia tras reiniciar el contenedor y que `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh` pasan

#### Scenario: README con enlace y variables
- **WHEN** se revisa `README.md`
- **THEN** incluye el enlace a `docs/deployment.md` y la referencia a las variables de entorno de producción sin credenciales reales
