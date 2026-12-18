# Proposal

## Why

Throwers funciona en local con Next.js 16 y SQLite (Drizzle ORM + `better-sqlite3`), pero no existe una decisión sobre dónde ni cómo desplegarlo en producción. La base de datos es un fichero local (`data/throwers.db` o `DATABASE_PATH`) y el driver nativo exige un entorno Node.js con disco persistente; además, la idea acordada es usar una opción de hosting gratuito para uso privado de un entrenador con varios atletas. La issue [#43](https://github.com/tmmachine/throwers-app/issues/43) pide cerrar esa decisión antes de implementar infraestructura.

Nota de alcance: la aplicación actual es una web SSR responsive con tema oscuro; la PWA (#52) y el análisis con Recharts (#53) están planificados como capacidades separadas y no se asumen implementados en esta decisión. El despliegue debe poder alojarlos en el futuro (HTTPS para el service worker, mismo stack Next.js/Node 24).

## What Changes

- Evaluar cinco alternativas de hosting (Oracle Cloud Always Free, Fly.io Free, Railway Free, Google Cloud Free Tier y Render Free) comparando coste aproximado, mantenimiento, persistencia de SQLite, backups, soporte de Node 24/`better-sqlite3`, HTTPS/dominio y escalabilidad.
- Seleccionar una única plataforma recomendada: **Oracle Cloud Always Free** (VM Ampere A1 con Ubuntu 24.04, Docker Compose y Caddy; fallback E2.1.Micro si no hay capacidad A1) y descartar el resto con motivos.
- Definir la arquitectura: imagen Docker versionada en GHCR, `docker compose` con la app Next.js 16 (Node 24), un servicio one-shot de migraciones/seed y Caddy como reverse proxy con TLS; volumen persistente para `/app/data`.
- Definir el arranque y la actualización: migraciones Drizzle y seed idempotente antes de exponer tráfico, variables de entorno, backup previo a cada despliegue y rollback por etiqueta de imagen.
- Definir el modelo de acceso: HTTPS público con Caddy y Let's Encrypt sobre un subdominio del dominio existente gestionado en Cloudflare apuntando a la VM, autenticación de aplicación (#48) como control principal y HTTP Basic Auth provisional en Caddy hasta que #48 esté disponible; firewall mínimo y secretos fuera del repositorio.
- Definir backups automáticos diarios con la API de backup online de SQLite, copia fuera de la VM en Oracle Cloud Object Storage (Always Free), retención de 7 diarios + 4 semanales y verificación/restauración documentada.
- Documentar el checklist de despliegue y rollback e identificar el siguiente change/issue ([#54](https://github.com/tmmachine/throwers-app/issues/54)) para implementar la infraestructura.

## Capabilities

### New Capabilities
- `production-deployment-architecture`: elección de plataforma y requisitos operativos de producción: persistencia de SQLite, configuración y arranque, backups y restauración, acceso/TLS, actualización y rollback.

### Modified Capabilities

(ninguna)

## Impact

- Sin cambios en código de producción (`src/**`, `drizzle/**`, `package.json`, etc.) en esta fase: solo artefactos de planificación en `openspec/changes/issue-43-decidir-plataforma-y-arquitectura-de-despliegue-en-produccion/`.
- Base para el siguiente change de implementación (#54): Dockerfile, Compose, Caddy, workflow de publicación en GHCR, scripts de backup/restore y runbook operativo.
- Dependencia funcional de #48 para autenticación de aplicación; #52 (PWA) y #53 (Recharts) podrán desplegarse sobre esta arquitectura sin cambiar de plataforma.
- No se provisionan recursos, cuentas ni dominios en esta fase.

## Fuera de alcance

- Provisionar la VM, cuentas Oracle, DNS o certificados reales; implementar el despliegue o el CI/CD de publicación/despliegue (se hará en #54).
- Cambiar de motor de base de datos (PostgreSQL/Turso) o rediseñar la autenticación de usuarios.
- Implementar PWA, Recharts, analítica o autenticación de aplicación en esta issue.
- Alta disponibilidad o escalado horizontal con SQLite.
