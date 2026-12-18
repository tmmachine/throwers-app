# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- Next.js 16 (App Router), React 19, TypeScript estricto y SQLite con Drizzle ORM + `better-sqlite3`. `src/db/index.ts` abre el fichero indicado por `DATABASE_PATH` (por defecto `data/throwers.db`) y activa `journal_mode = WAL`, `foreign_keys = ON` y `busy_timeout = 5000`.
- El acceso a SQLite es síncrono y solo en servidor (Server Components y Server Actions), con un único escritor lógico.
- `scripts/setup.mjs` aplica migraciones con `npx drizzle-kit migrate` y ejecuta el seed con `tsx`; hoy no hay `Dockerfile`, Compose, Caddy, workflow de imagen ni scripts de backup.
- No existe todavía autenticación de aplicación (#48); no hay PWA (#52) ni análisis con Recharts (#53). El despliegue debe habilitar HTTPS para la futura PWA y no asumir esas capacidades implementadas.
- Restricción acordada con el usuario: hosting gratuito (0 €/mes) para uso privado de un entrenador con varios atletas.

## Goals / Non-Goals

**Goals:**
- Elegir una única plataforma de hosting gratuito y justificar la decisión frente al menos tres alternativas con costes y criterios operativos.
- Definir una arquitectura que preserve SQLite y `better-sqlite3` sin cambiar de motor de base de datos.
- Definir arranque/migraciones/seed, actualización versionada, rollback, backups fuera de la VM, restauración verificada y acceso seguro por HTTPS.
- Dejar identificado el siguiente issue/change de implementación (#54) y los checklists de despliegue y rollback.

**Non-Goals:**
- Provisionar la VM, cuentas Oracle, DNS o certificados reales en esta fase.
- Modificar código de producción, esquema SQLite o crear el `Dockerfile`/Compose/Caddy (se implementa en #54).
- Alta disponibilidad, réplicas múltiples o migración a PostgreSQL/Turso.
- Implementar autenticación de aplicación (#48), PWA (#52) o analítica (#53).

## Decisions

### 1. Plataforma elegida: Oracle Cloud Always Free

Comparativa realizada el 2026-12-16 con la documentación oficial de cada proveedor (fuentes al final). Importes en USD, sin impuestos; los planes gratuitos cambian con frecuencia.

| Criterio | Oracle Cloud Always Free (elegida) | Fly.io Free | Railway Free | Google Cloud Free Tier | Render Free |
| --- | --- | --- | --- | --- | --- |
| Coste aproximado | **0 $/mes** dentro de Always Free: 1 VM Ampere A1 de 2 OCPU/12 GB (o hasta 2 E2.1.Micro), 200 GB de block/boot volume, 20 GB Object Storage y 10 TB de salida/mes. Tarjeta requerida para el alta; no se usa el crédito de prueba de 300 $/30 días. | 0 $ dentro de **5 $/mes** de uso con tarjeta. `shared-cpu-1x` 256 MB = 2,19 $/mes; 512 MB = 3,69 $/mes (Ashburn/Secaucus; otras regiones +3,8–19,2 %). Volumen 0,15 $/GB/mes (máx. 5 GB en Free). Ej.: 512 MB + 1 GB ≈ 3,84 $/mes. Al superar 5 $ pasa a Pay As You Go y factura el mes completo desde el primer céntimo. Sin tarjeta: 1 $ durante 7 días y las máquinas se paran a los 5 min. | 0 $ con **5 $/mes** de crédito, sin tarjeta; al agotarlo los servicios se paran hasta el siguiente ciclo. 1 vCPU / 0,5 GB RAM por servicio; 1 volumen de 0,5 GB. | 1 `e2-micro`/mes gratis en `us-west1`, `us-central1` o `us-east1`; 30 GB standard persistent disk; 1 GB de salida/mes. Requiere cuenta de facturación; la IPv4 externa se factura (~3,65 $/mes salvo la primera hora/mes) si se necesita IPv4; excesos facturados. | 0 $ para web service; spin-down tras 15 min de inactividad. |
| Mantenimiento | Medio: SO Ubuntu, Docker, Caddy, firewall, cron/systemd y actualizaciones de seguridad. | Bajo/medio: Dockerfile, `fly deploy`/CI y TLS gestionado; volumen ligado a una máquina. | Bajo/medio: deploy desde repo y TLS gestionado; sin cron jobs en Free; servicios que duermen a los 5–10 min sin tráfico saliente. | Medio: VM Linux autogestionada. | Bajo, pero no sirve para SQLite. |
| Persistencia SQLite | Disco local persistente (boot/block volume) con volumen montado en `/app/data`; sobrevive reinicios, recreaciones y actualizaciones. | Volumen persistente hasta 5 GB en Free, ligado a una sola máquina. | 1 volumen de 0,5 GB; suficiente para una BD pequeña pero ajustado. | 30 GB persistent disk. | **No**: filesystem efímero, se pierde en spin-down/redeploy/reinicio; Free no permite discos persistentes. |
| Backups fuera de la VM | Sí: cron/systemd + subida a OCI Object Storage Always Free (20 GB, API S3 compatible, bucket privado). | Primeros 10 GB de snapshots/mes gratis; copia externa (R2/B2) con job aparte a configurar y probar. | Sin cron jobs en Free; backups externos con GitHub Actions/script propio; sin snapshots incluidos. | No incluye almacenamiento externo en el free tier; haría falta otro proveedor y script propio. | No aplica para SQLite local. |
| Node 24 / `better-sqlite3` | Control total: imagen Docker `node:24-bookworm-slim` (arm64/x64); `better-sqlite3` 13.2.0 incluye binarios precompilados para Node 24 en Linux y hay fallback de compilación en el build multi-stage. | Dockerfile soportado y build remoto; 256–512 MB de RAM es justo para Next.js; 1 GB (6,70 $/mes) queda fuera del crédito. | Dockerfile con Node 24 y binario nativo compilable; 0,5 GB de RAM puede limitar build/ejecución. | Control total; 1 GB de RAM (conviene compilar en CI); x64. | Docker/Node 24 posible en build, pero el disco efímero invalida SQLite. |
| HTTPS / dominio | Caddy + Let's Encrypt sobre un subdominio del dominio existente gestionado en Cloudflare (p. ej. `throwers.<dominio>`); DNS A hacia la VM, DNS only en el MVP. | TLS y `*.fly.dev` gestionados; hasta 10 certificados de hostname propios gratis. | TLS y `*.up.railway.app`; dominio propio solo en Hobby (desde 5 $/mes). | Caddy/Let's Encrypt; DNS propio; el coste de IPv4 es el punto débil. | TLS y `*.onrender.com`; dominio propio según plan. |
| Escalabilidad | Vertical hasta 2 OCPU/12 GB ARM (o micro AMD); una sola VM; sin escalado horizontal con SQLite. | Vertical pagando; una máquina por volumen SQLite. | Hasta 1 vCPU/0,5 GB en Free y una réplica; más recursos en Hobby. | 1 VM muy limitada y solo en tres regiones de EE. UU. | No relevante con SQLite en Free; exigiría base externa o plan de pago con disco. |

**Decisión:** se elige **Oracle Cloud Always Free** con una VM Ubuntu 24.04 LTS, Docker Compose y Caddy. Es la única alternativa que ofrece 0 €/mes real sin depender de un crédito mensual que pueda agotarse y facturar automáticamente, con disco local persistente amplio, control sobre Node 24/`better-sqlite3`, TLS propio y Object Storage gratuito para copias fuera de la VM. Fly.io y Railway son opciones gestionadas cómodas, pero introducen riesgo de facturación (Fly) o límites de sueño/volumen/dominio (Railway); Google Cloud queda lastrada por IPv4/1 GB de RAM/regiones; Render Free es inviable por falta de disco persistente. El coste de Oracle es el mantenimiento del sistema operativo, que se acota con un runbook y actualizaciones desatendidas.

### 2. Arquitectura de cómputo y empaquetado

- **Instancia:** una única VM en la región home de la tenancy Oracle, shape preferente `VM.Standard.A1.Flex` con 2 OCPU y 12 GB (límite Always Free vigente) y Ubuntu 24.04 LTS. Fallback si no hay capacidad A1: `VM.Standard.E2.1.Micro` (1/8 OCPU, 1 GB RAM, x86_64). El build de la imagen se hace siempre en GitHub Actions para no depender de la RAM/CPU de la VM, especialmente con el fallback.
- **Contenedores:** Docker Engine + Compose plugin en la VM; servicios `app` (Next.js 16 en modo standalone sobre `node:24-bookworm-slim`, usuario no root, healthcheck), `migrate` (one-shot para migraciones y seed) y `caddy` (reverse proxy oficial con TLS). Solo Caddy publica 80/443; la app solo es accesible en la red interna de Compose (`PORT=3000`).
- **Imagen:** `ghcr.io/tmmachine/throwers-app`, construida y publicada por GitHub Actions en tags/releases de `main` con etiquetas inmutables (versión y SHA corto). El workflow de publicación y la verificación del build arm64/x64 se implementan en #54. El paquete puede ser público o privado con token de solo lectura en la VM.
- **Rutas persistentes:** `/srv/throwers/data` en la VM montado como bind mount en `/app/data`; `/srv/throwers/backups` para copias locales; `/srv/throwers/.env` (permisos 600) para configuración y secretos; `compose.yaml` y `Caddyfile` en `/srv/throwers`. El volumen de arranque (50 GB por defecto, dentro de los 200 GB Always Free) es persistente; opcionalmente se puede añadir un block volume dedicado, no necesario para el MVP.
- **Una sola réplica activa:** SQLite es un único escritor; no se despliegan réplicas ni balanceadores compartiendo el fichero. No se usa NFS/almacenamiento de red para SQLite.

### 3. Persistencia de SQLite

- La base vive en `/srv/throwers/data/throwers.db` (montado en `/app/data/throwers.db`) con `DATABASE_PATH=/app/data/throwers.db`. El código ya activa WAL, claves foráneas y `busy_timeout`, que se mantienen.
- La base sobrevive a reinicios de la VM, recreaciones de contenedores y despliegues de nuevas imágenes; solo se pierde si se destruye la VM, supuesto cubierto por los backups externos y el runbook de recuperación.
- No hay cambios de esquema en este change. Las migraciones versionadas de `drizzle/` se aplican en cada despliegue.

### 4. Arranque, migraciones, seed y actualización

- La imagen de despliegue debe incluir las herramientas de migración/seed sin descargar paquetes en tiempo de ejecución: una etapa/objetivo `migrate` (o imagen one-shot) con `drizzle-kit`, `tsx`, `drizzle/`, `src/db/seed.ts` y `scripts/setup.mjs`. No se dependerá de `npx` con red en producción. El seed es idempotente.
- **Secuencia de arranque/despliegue:**
  1. Se verifica la release y la imagen publicada en GHCR; se anota la etiqueta anterior para rollback.
  2. Backup previo de la base (local y subido a Object Storage) con verificación de integridad.
  3. `docker compose pull` de las imágenes fijadas.
  4. `docker compose run --rm migrate` ejecuta migraciones y seed contra el volumen persistente. Si falla, no se levanta la nueva versión de la app.
  5. `docker compose up -d app caddy` y espera a que el healthcheck de `app` esté sano (`depends_on: condition: service_healthy`).
  6. Smoke check: HTTPS válido, auth activa, lectura de atletas/sesiones y, si es seguro, creación/borrado de un registro de prueba; revisar logs.
- **Actualización:** solo mediante imágenes versionadas de GHCR; no se hace `git pull` ni build en la VM. Las migraciones deben ser compatibles hacia atrás cuando sea posible (expand/contract) para permitir rollback sin restaurar datos.
- **Rollback:**
  - Fallo de app sin migración destructiva: fijar `APP_IMAGE` a la etiqueta anterior y `docker compose up -d --no-deps app`; repetir smoke.
  - Migración incompatible o datos corruptos: parar la app, restaurar el backup previo al despliegue (verificar integridad, eliminar `throwers.db-wal`/`-shm` obsoletos), arrancar la imagen anterior y hacer smoke; conservar copia de la base fallida para diagnóstico.
  - Pérdida de la VM: recrear según runbook, instalar Docker/Compose, configurar `.env`, descargar el último backup de Object Storage, verificar, restaurar y arrancar.

### 5. Backups y restauración

- **Mecanismo:** script de backup en la imagen/repositorio que usa la API de backup online de SQLite a través de `better-sqlite3` (`db.backup(destino)`), consistente con WAL y sin detener la aplicación; nunca se copia el fichero en caliente con `cp`.
- **Frecuencia y retención:** backup diario a las 03:00 (Europe/Madrid) mediante cron/systemd timer en la VM, más backup previo a cada despliegue. Retención local y remota de **7 diarios + 4 semanales**; los snapshots se comprimen con gzip. Los antiguos se eliminan solo tras tener copias más recientes verificadas y subidas.
- **Destino externo:** bucket privado en Oracle Cloud Object Storage (Always Free: 20 GB y 50.000 peticiones/mes, API compatible con S3) en la región home. Credenciales con permiso limitado al bucket en `/srv/throwers/.env` (nunca en git); bucket sin acceso público; subida por HTTPS. Si la subida falla se registra el error, se conserva el backup local y se reintenta en la siguiente ejecución; no se informa de éxito silencioso.
- **Verificación:** tras cada backup se restaura el snapshot en un fichero temporal y se comprueba `PRAGMA integrity_check` y la presencia/recuento básico de tablas (`athletes`, `sessions`, `throw_blocks`, `strength_blocks`, `athlete_maxes`, `readiness_logs`, `niggle_reports`). Antes del go-live y al menos mensualmente se ejecuta una **prueba de restauración completa** desde un objeto de Object Storage (descarga, verificación, restauración en un directorio/entorno de prueba) y se documenta el resultado.
- **Procedimiento de restauración:** parar la app, descargar el backup elegido, descomprimirlo, verificar integridad, guardar la base actual como copia de emergencia, copiar el snapshot a `/srv/throwers/data/throwers.db`, borrar `throwers.db-wal`/`-shm` antiguos, arrancar y hacer smoke check.
- **Objetivos:** RPO ≤ 24 h en operación normal (mejor con backup previo a despliegue); RTO orientativo ≤ 1 h con la VM operativa y ≤ 4 h si hay que recrear la VM. Los backups están fuera de la VM, pero en la misma tenancy Oracle; como mitigación adicional recomendada (no bloqueante para el MVP) se documenta una copia periódica a un segundo proveedor (por ejemplo Cloudflare R2 o Backblaze B2, 10 GB gratuitos) o una descarga cifrada manual para protegerse de la pérdida total de la cuenta.

### 6. Acceso, TLS y seguridad

- **DNS y TLS:** se usará un subdominio del dominio existente del usuario, gestionado en Cloudflare (por ejemplo `throwers.<dominio>`), con un registro A (y AAAA si la VM tiene IPv6) apuntando a la IP pública de la VM. Para el MVP el registro se crea con el proxy de Cloudflare desactivado («DNS only», nube gris), de modo que Caddy obtiene y renueva el certificado Let's Encrypt directamente (HTTP-01/TLS-ALPN) y redirige HTTP a HTTPS. Si más adelante se activa el proxy de Cloudflare (nube naranja), se configurará SSL/TLS en modo **Full (strict)** y Caddy usará un Cloudflare Origin Certificate o DNS-01 con un API token de Cloudflare de permisos mínimos (`Zone:DNS:Edit` limitado al dominio); ese token se guardará fuera del repositorio. HTTPS es también requisito para la futura PWA (#52).
- **Autenticación:** el control principal es la autenticación de aplicación de #48; la app no debe quedar expuesta sin autenticación. Hasta que #48 esté desplegada, Caddy aplica **HTTP Basic Auth** a todas las rutas con una credencial de entrenador (hash bcrypt en `/srv/throwers/.env`; nunca contraseña en claro ni en el repositorio). Al llegar #48 se retirará o sustituirá el Basic Auth.
- **Red:** en Oracle Security List/NSG y firewall del host solo se permite 80/443 desde Internet y SSH 22 restringido a la IP de administración (o bastión/VPN), por clave y sin autenticación por contraseña. No se publican 3000 ni el fichero SQLite; la app solo escucha en la red interna de Compose. Se desactiva el acceso SSH con contraseña y se usa un usuario no root con sudo.
- **Secretos y datos:** `.env` en la VM con permisos 600, copia de seguridad de secretos fuera del repo; bucket de backups privado y claves limitadas a ese bucket; rotación en caso de sospecha; actualizaciones de seguridad del SO y de imágenes Docker; logs sin secretos ni datos personales innecesarios; `.env`, `data/*.db` y backups nunca se commitean.

### 7. Siguiente change e implementación

El siguiente issue/change es **[#54](https://github.com/tmmachine/throwers-app/issues/54) — Implementar el despliegue en Oracle Cloud Always Free (Docker Compose + Caddy)**, bloqueado hasta que #43 esté aprobada. En #54 se implementarán, con su propio change aprobado: `Dockerfile` multi-stage, `compose.yaml`, `Caddyfile`, workflow de publicación en GHCR, scripts de backup/verificación/restauración, runbook y pruebas. En #43 no se toca código de producción ni se provisionan recursos.

## Deployment y rollback checklist

### Provisión inicial / go-live

- [ ] Cuenta Oracle en región home con recursos Always Free verificados y alerta de presupuesto a 0 $; no se usan recursos fuera de Always Free ni el crédito de prueba como base de producción.
- [ ] Red/security list: 80/443 público; 22 solo IP de administración; VM Ubuntu 24.04 A1 2 OCPU/12 GB (o fallback E2.1.Micro), boot volume 50 GB, IP pública; en Cloudflare, registro A (y AAAA si aplica) del subdominio elegido apuntando a esa IP en modo «DNS only» (o «Full (strict)» con Origin Certificate/DNS-01 si se activa el proxy).
- [ ] Docker Engine + Compose instalados; directorios `/srv/throwers/{data,backups}`, `.env` con permisos 600, `compose.yaml` y `Caddyfile` desplegados; firewall del host configurado.
- [ ] Imagen fijada por etiqueta inmutable de GHCR; `migrate` ejecutado correctamente; `app` y `caddy` levantados; healthcheck sano; HTTPS válido; HTTP redirige a HTTPS; autenticación activa (Basic Auth o #48).
- [ ] Backup diario programado y bucket privado de Object Storage creado; subida externa probada; verificación de integridad automática; prueba de restauración completa desde Object Storage documentada.
- [ ] Smoke: acceso autenticado, lectura de atletas/sesiones, creación/lectura de datos si procede, reinicio de contenedor conserva datos, logs sin secretos.
- [ ] Runbook y credenciales guardados fuera del repositorio; siguiente issue #54 referenciado en la documentación.

### Actualización

- [ ] Release/CI en verde e imagen publicada en GHCR; etiqueta anterior anotada para rollback.
- [ ] Backup previo (local + Object Storage) verificado.
- [ ] `docker compose pull`; `docker compose run --rm migrate`; `docker compose up -d app caddy`.
- [ ] Smoke check (HTTPS, auth, lectura/escritura de prueba, logs) y documentar versión desplegada.

### Rollback

- [ ] Fallo de app: restaurar `APP_IMAGE` anterior y `docker compose up -d --no-deps app`; smoke.
- [ ] Fallo de migración/datos: parar app, restaurar backup previo verificado y eliminar `-wal`/`-shm`, arrancar imagen anterior, smoke; conservar copia de la base fallida y registrar el incidente.

## Risks / Trade-offs

- **Capacidad A1 agotada en la región home** → Fallback `VM.Standard.E2.1.Micro` (1 GB RAM) con build en GitHub Actions; reintentar en otro availability domain (si existe) o más tarde; documentar ambos caminos en el runbook. La app debe funcionar en 1 GB de RAM o valorar migrar a plan de pago.
- **Oracle puede reclamar instancias Always Free inactivas** (7 días con CPU p95 < 20 %, red < 20 % y, en A1, memoria < 20 %) o cuentas inactivas 30 días → Monitorizar y mantener uso real; aceptar que el free tier no garantiza permanencia; backups externos diarios, runbook de recreación rápida y alertas de fallo de backup. Si la disponibilidad pasa a ser crítica, reconsiderar un VPS pequeño de pago o Fly.io/Railway como alternativa documentada.
- **Cambios de términos del free tier** (por ejemplo, Oracle redujo la asignación A1 de 4 OCPU/24 GB a 2 OCPU/12 GB en 2026) → No dimensionar por encima de 2 OCPU/12 GB; revisar límites y etiquetas Always Free antes de provisionar; alerta de presupuesto; la decisión se revisará si cambian las condiciones.
- **Costes inesperados** (recurso fuera de Always Free, región incorrecta, exceso de Object Storage/egreso) → Provisión solo en región home, formas/volúmenes Always Free, presupuesto/alerta a 0 $, checklist de provisión y revisión periódica de facturación.
- **Pérdida de la cuenta Oracle o de la tenancy** → Copia externa en Object Storage y, recomendado, copia secundaria en otro proveedor o descarga cifrada periódica; runbook de recuperación con credenciales documentadas fuera del repo.
- **Fallo de la VM única o corrupción de SQLite** → Backup online diario y previo a despliegue, verificación de integridad, prueba de restauración mensual y procedimiento de restauración probado; WAL + `busy_timeout`; una sola réplica.
- **Problemas de compilación de `better-sqlite3` en ARM64/Node 24** → Imagen `node:24-bookworm-slim` (glibc), versión `better-sqlite3` 13.2.0 con binarios precompilados y fallback de compilación (`python3 make g++`) en el stage de build; CI construye para amd64/arm64 y prueba la carga del módulo.
- **Configuración DNS/Cloudflare incorrecta** (registro sin apuntar a la IP, proxy naranja con SSL Flexible o certificado de origen inválido) → En el MVP usar «DNS only» y verificar con `dig` y `curl` antes del go-live; si se activa el proxy, usar Full (strict) con Origin Certificate o DNS-01 y documentar la verificación en el runbook.
- **Exposición de datos de atletas** → HTTPS obligatorio, autenticación de aplicación (#48) o Basic Auth provisional en Caddy, firewall mínimo, bucket privado y secretos solo en el servidor; no exponer SQLite ni puertos internos.
- **Backups solo en la misma tenancy** → Copia secundaria opcional en R2/B2 o descarga cifrada; el riesgo se acepta para el MVP y se documenta.

## Fuentes consultadas (2026-12-16)

- Oracle Cloud Always Free Resources: https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm y https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- Oracle Object Storage, API compatible con S3: https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/s3compatibleapi.htm
- Fly.io Pricing y Free plan: https://fly.io/pricing y https://docs.fly.io/about/free-plan
- Railway Free Plan y Pricing: https://docs.railway.com/pricing/free-plan y https://docs.railway.com/pricing/plans
- Google Cloud Free Tier: https://cloud.google.com/free/docs/free-cloud-features
- Render Free: https://render.com/docs/free
- `better-sqlite3` (versión 13.2.0): https://www.npmjs.com/package/better-sqlite3
