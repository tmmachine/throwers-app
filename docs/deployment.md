# Despliegue en producción (Oracle Cloud Always Free)

Runbook operativo para desplegar `throwers-app` en una única VM de Oracle Cloud
Always Free con Docker Compose, Caddy (HTTPS automático + HTTP Basic Auth
provisional), SQLite persistente en el host y backups fuera de la VM en Oracle
Cloud Object Storage.

Arquitectura y decisiones de referencia:
`openspec/specs/production-deployment-architecture/spec.md` (issue #43) y
`openspec/changes/archive/2026-12-27-issue-54-implementar-despliegue-oracle-cloud/`
(issue #54).

Resumen de contenedores:

| Servicio | Imagen / etapa | Función |
| --- | --- | --- |
| `migrate` | etapa `migrate` del `Dockerfile` | One-shot: `drizzle-kit migrate` + seed idempotente. Si falla, `app` no arranca. |
| `app` | etapa `runner` del `Dockerfile` | Next.js 16 standalone, usuario no root, healthcheck contra `/login`. Solo red interna. |
| `caddy` | `caddy:2` | TLS Let's Encrypt, redirección HTTP→HTTPS, cabeceras y Basic Auth provisional. Publica 80/443. |

> **Aviso:** no guardes `.env`, tokens, contraseñas, bases de datos ni backups en
> el repositorio. Los valores de `.env` que contienen `$` (por ejemplo
> `AUTH_PASSWORD_HASH` y `BASIC_AUTH_PASSWORD_HASH`) deben ir entre comillas
> simples para que Docker Compose no los interprete.

## 1. Provisión de la VM y red en Oracle Cloud

1. Crea la cuenta y verifica que estás usando recursos **Always Free** en tu
   región home. Configura una alerta de presupuesto a 0 $ y no uses el crédito
   de prueba como base de producción.
2. Crea una VCN con subred pública y una instancia Ubuntu 24.04 LTS:
   - Shape preferente: `VM.Standard.A1.Flex` (2 OCPU / 12 GB, dentro de Always
     Free).
   - Alternativa si no hay capacidad A1: `VM.Standard.E2.1.Micro` (amd64, 1 GB
     RAM); la imagen se compila en CI.
   - Boot volume de 50 GB (dentro de los 200 GB Always Free) y par de claves
     SSH (sin contraseña).
3. Configura la **Security List / NSG** de la subred:
   - Entrada TCP 22 solo desde tu IP de administración (o bastión/VPN).
   - Entrada TCP 80 desde `0.0.0.0/0` (necesario para Let's Encrypt y
     redirección a HTTPS).
   - Entrada TCP 443 desde `0.0.0.0/0`.
   - Salida permitida para actualizaciones, descarga de imágenes GHCR, retos ACME
     y subida a Object Storage.
   - No abras el puerto 3000 ni ningún otro; SQLite nunca se expone por red.
4. Comprueba el firewall del sistema operativo de la VM (en imágenes Ubuntu de
   Oracle suele ser `iptables`): debe permitir 80/443 públicos y limitar SSH a
   tu IP de administración. Si usas `ufw`:
   ```bash
   sudo ufw default deny incoming
   sudo ufw allow from <TU_IP_ADMIN> to any port 22 proto tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```
5. Instala paquetes base y Docker Engine + Compose plugin, `sqlite3`, `gzip`,
   `curl` y AWS CLI (v1 o v2; sirve para la API S3 compatible de Oracle):
   ```bash
   sudo apt-get update
   sudo apt-get install -y docker.io docker-compose-v2 sqlite3 gzip curl ca-certificates awscli
   sudo systemctl enable --now docker
   ```
   Verifica: `docker --version`, `docker compose version`, `sqlite3 --version`,
   `aws --version`.

## 2. DNS en Cloudflare

1. Crea un registro `A` para el subdominio elegido (por ejemplo
   `throwers.<tu-dominio>`) apuntando a la IP pública de la VM.
2. Para el MVP déjalo en modo **DNS only** (nube gris). Caddy obtendrá y
   renovará el certificado de Let's Encrypt por HTTP-01/TLS-ALPN directamente.
3. Si más adelante activas el proxy de Cloudflare (nube naranja):
   - Configura SSL/TLS en **Full (strict)**.
   - Instala en Caddy un **Cloudflare Origin Certificate** o usa DNS-01 con un
     API token de permisos mínimos (`Zone:DNS:Edit` limitado al dominio) y
     guárdalo fuera del repositorio.
   - Comprueba siempre con `curl -I http://<subdominio>` y
     `curl -I https://<subdominio>`.

## 3. Preparar la VM

```bash
# Usuario de despliegue con acceso a docker (sin root para operar compose)
sudo adduser deploy
sudo usermod -aG docker deploy

# Directorios persistentes
sudo mkdir -p /srv/throwers/data /srv/throwers/backups
sudo chown -R 1001:1001 /srv/throwers/data   # UID/GID de nextjs en la imagen
sudo chown -R deploy:deploy /srv/throwers/backups
sudo chmod 750 /srv/throwers/data /srv/throwers/backups

# Código/configuración de despliegue (compose.yaml, deploy/Caddyfile, scripts)
sudo git clone https://github.com/tmmachine/throwers-app.git /srv/throwers
sudo chown -R deploy:deploy /srv/throwers
```

Si el repositorio es privado, usa una deploy key SSH o un PAT de solo lectura
(`read:packages`, `contents:read`) para el clonado. En actualizaciones normales
no se hace `git pull` ni build en la VM: solo se actualizan las etiquetas de
imagen en `.env` (si cambian `compose.yaml`, `deploy/Caddyfile` o los scripts,
actualiza esos ficheros de forma controlada).

Configura el acceso a GHCR (si el paquete es privado; si lo haces público,
omite este paso):

```bash
sudo -iu deploy
echo "<TU_PAT_CON_READ_PACKAGES>" | docker login ghcr.io -u <tu-usuario> --password-stdin
```

## 4. Variables de entorno (`.env`)

Crea `/srv/throwers/.env` (propietario `deploy:deploy`, permisos `600`) con:

```bash
# Dominio público y Basic Auth provisional de Caddy
DOMAIN=throwers.example.com
BASIC_AUTH_USER=entrenador
BASIC_AUTH_PASSWORD_HASH='<hash-bcrypt-generado-con-caddy>'

# Autenticación de aplicación (#48)
AUTH_USERNAME=entrenador
AUTH_PASSWORD_HASH='<hash-scrypt-generado-con-auth-hash>'
AUTH_SECRET='<openssl rand -base64 48>'

# Imágenes inmutables publicadas en GHCR por el workflow Publish image
THROWERS_IMAGE=ghcr.io/tmmachine/throwers-app:v0.3.2
THROWERS_MIGRATE_IMAGE=ghcr.io/tmmachine/throwers-app:v0.3.2-migrate

# Ruta persistente del host y base de datos para los scripts de backup/restore
DATABASE_PATH=/srv/throwers/data/throwers.db
BACKUP_DIR=/srv/throwers/backups

# Oracle Cloud Object Storage (API S3 compatible)
BACKUP_S3_ENDPOINT=https://<namespace>.compat.objectstorage.<region>.oraclecloud.com
BACKUP_S3_BUCKET=throwers-backups
BACKUP_S3_REGION=<region>
AWS_ACCESS_KEY_ID=<access-key-s3>
AWS_SECRET_ACCESS_KEY=<secret-key-s3>

# Opcional: webhook para avisos de fallo de backup (recibe {"text":"..."})
BACKUP_ALERT_WEBHOOK_URL=
```

Notas importantes:

- Los valores con `$` van entre comillas simples (como se muestra) para evitar
  interpolación de Docker Compose. `compose.yaml` fija dentro del contenedor
  `DATABASE_PATH=/app/data/throwers.db`; el valor del `.env` es para los scripts
  del host que operan sobre `/srv/throwers/data/throwers.db`.
- Genera el hash de Basic Auth con:
  ```bash
  docker run --rm caddy:2 caddy hash-password --plaintext '<contraseña-basic-auth>'
  ```
- Genera el hash de la contraseña de aplicación con `npm run auth:hash` en tu
  máquina de desarrollo, o sin instalar Node en la VM:
  ```bash
  docker run --rm -it -v /srv/throwers/scripts:/scripts:ro node:24-bookworm-slim \
    node /scripts/auth-hash.mjs
  ```
  La contraseña debe tener al menos 12 caracteres.
- Genera `AUTH_SECRET` con `openssl rand -base64 48` (mínimo 32 caracteres).
- `THROWERS_IMAGE` y `THROWERS_MIGRATE_IMAGE` deben ser etiquetas inmutables de
  release (`vX.Y.Z` y `vX.Y.Z-migrate`). No uses `latest`.

Permisos y comprobación de Compose:

```bash
sudo chown deploy:deploy /srv/throwers/.env
sudo chmod 600 /srv/throwers/.env
cd /srv/throwers
docker compose config >/dev/null && echo "compose OK"
```

## 5. Object Storage y prueba de backup

1. En Oracle Cloud crea un bucket **privado** en Object Storage (por ejemplo
   `throwers-backups`) en tu región home.
2. Crea unas claves de acceso S3 compatibles (Customer Secret Keys) con permiso
   limitado al bucket y una política que permita `ListBucket`, `GetObject`,
   `PutObject` y `DeleteObject` solo sobre ese bucket. Guárdalas en `.env`; no
   en git.
3. Verifica las variables y el bucket:
   ```bash
   set -a; source /srv/throwers/.env; set +a
   aws s3 ls "s3://${BACKUP_S3_BUCKET}/" --endpoint-url "$BACKUP_S3_ENDPOINT" --region "$BACKUP_S3_REGION"
   ```
4. Con la aplicación ya arrancada al menos una vez (paso 6), ejecuta un backup
   manual y compruébalo:
   ```bash
   sudo /srv/throwers/scripts/backup-sqlite.sh
   sudo /srv/throwers/scripts/verify-sqlite-backup.sh /srv/throwers/backups/daily/<fichero>.db.gz
   ```
   Si la subida externa falla, el script deja la copia local, devuelve código
   distinto de 0 y lanza el webhook si está configurado.

## 6. Primer despliegue (go-live)

Desde `/srv/throwers` como usuario `deploy`:

```bash
cd /srv/throwers
docker compose pull
docker compose up -d
docker compose ps
docker compose logs migrate
docker compose logs app --tail=100
docker compose logs caddy --tail=100
```

Comportamiento esperado:

- `migrate` termina con código 0 tras aplicar migraciones y seed idempotente.
- `app` solo arranca si `migrate` terminó correctamente y su healthcheck queda
  `healthy`.
- `caddy` espera a que `app` esté `healthy`, obtiene el certificado y publica
  80/443; `app` no publica el puerto 3000 en el host.
- `docker compose ps` muestra `app` y `caddy` en ejecución y `migrate` como
  contenedor one-shot finalizado correctamente (`Exited (0)`).

## 7. Backup automático diario

Crea un systemd timer (recomendado; alternativa: cron de root a las 03:00):

```bash
sudo tee /etc/systemd/system/throwers-backup.service >/dev/null <<'EOF'
[Unit]
Description=Backup online SQLite throwers-app
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
User=root
Environment=ENV_FILE=/srv/throwers/.env
ExecStart=/srv/throwers/scripts/backup-sqlite.sh
EOF

sudo tee /etc/systemd/system/throwers-backup.timer >/dev/null <<'EOF'
[Unit]
Description=Backup diario throwers-app

[Timer]
OnCalendar=*-*-* 03:00:00 Europe/Madrid
Persistent=true
RandomizedDelaySec=5m

[Install]
WantedBy=timers.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now throwers-backup.timer
sudo systemctl list-timers throwers-backup.timer
sudo systemctl start throwers-backup.service
sudo systemctl status throwers-backup.service --no-pager
```

El script conserva 7 copias diarias y 4 semanales (locales y, tras subirlas,
también elimina las antiguas del bucket), usa la API de backup online de SQLite
(`.backup`, seguro con WAL), comprime con gzip, verifica integridad y contenido,
y falla de forma visible si la subida externa no se completa.

## 8. Actualización versionada

1. Anota las etiquetas de imagen actuales para un posible rollback:
   ```bash
   grep -E '^THROWERS_(IMAGE|MIGRATE_IMAGE)=' /srv/throwers/.env
   ```
2. Ejecuta y verifica un backup previo obligatorio:
   ```bash
   sudo /srv/throwers/scripts/backup-sqlite.sh
   sudo /srv/throwers/scripts/verify-sqlite-backup.sh /srv/throwers/backups/daily/<nuevo>.db.gz
   ```
3. Edita `/srv/throwers/.env` y fija las nuevas etiquetas inmutables
   (`THROWERS_IMAGE=vX.Y.Z`, `THROWERS_MIGRATE_IMAGE=vX.Y.Z-migrate`).
4. Despliega:
   ```bash
   cd /srv/throwers
   docker compose pull
   docker compose up -d
   docker compose ps
   docker compose logs migrate --tail=100
   ```
   `up -d` ejecuta `migrate` y solo arranca `app` si termina bien. Si la
   migración o el seed fallan, `app` no se levanta; conserva los logs y aplica
   el rollback.
5. Ejecuta el smoke test de la sección 11 y documenta la versión desplegada.

## 9. Rollback

- **Fallo de la aplicación sin migración destructiva:**
  1. En `/srv/throwers/.env`, restaura las etiquetas `THROWERS_IMAGE` y
     `THROWERS_MIGRATE_IMAGE` de la versión anterior.
  2. `cd /srv/throwers && docker compose pull && docker compose up -d`
  3. Repite el smoke test de la sección 11.
- **Migración incompatible o datos corruptos:**
  1. Restaura las etiquetas de imagen anteriores en `.env`.
  2. Restaura el backup previo verificado (sección 10) con
     `sudo /srv/throwers/scripts/restore-sqlite-backup.sh --yes <copia>`.
     El script detiene `app` y `caddy`, guarda una copia previa
     `throwers.db.pre-restore-*`, elimina `-wal`/`-shm` obsoletos y arranca de
     nuevo con las imágenes fijadas en `.env`.
  3. Conserva la base fallida y los logs para diagnóstico; repite el smoke test.

## 10. Restauración por desastre

### 10.1 Pérdida de datos en la VM

Antes del go-live y al menos una vez al mes, ejecuta una **prueba completa de
restauración desde Object Storage** y regístrala en la tabla de la sección 13.

```bash
cd /srv/throwers

# Ver restauración desde la última copia diaria del bucket:
sudo ./scripts/restore-sqlite-backup.sh daily/<fichero>.db.gz

# O indicando una URI completa:
sudo ./scripts/restore-sqlite-backup.sh s3://<bucket>/daily/<fichero>.db.gz

# Sin confirmación interactiva (solo en automatización controlada):
sudo ./scripts/restore-sqlite-backup.sh --yes daily/<fichero>.db.gz
```

El script descarga si procede, verifica la copia antes de tocar producción,
pide confirmación (`RESTAURAR`), detiene `app` y `caddy`, guarda la base actual
como `throwers.db.pre-restore-<fecha>`, sustituye la base, elimina
`-wal`/`-shm`/`-journal` obsoletos, ajusta propietario/permisos al UID/GID de la
imagen (`1001:1001` por defecto) y vuelve a arrancar `app` y `caddy`.

### 10.2 Pérdida total de la VM

1. Recrea la VM y la red siguiendo las secciones 1 a 3.
2. Restaura `/srv/throwers/.env` desde tu copia segura fuera de la VM (nunca
   desde git) y verifica permisos `600`.
3. Instala Docker/Compose, clona el repositorio en `/srv/throwers`, inicia
   sesión en GHCR y crea `/srv/throwers/data` y `/srv/throwers/backups` con los
   permisos de la sección 3.
4. Descarga/verifica la última copia desde Object Storage y restáurala antes de
   abrir el servicio:
   ```bash
   cd /srv/throwers
   docker compose pull
   sudo ./scripts/restore-sqlite-backup.sh --yes daily/<ultima-copia>.db.gz
   ```
   Si prefieres validar primero la copia descargada:
   ```bash
   aws s3 cp "s3://${BACKUP_S3_BUCKET}/daily/<fichero>.db.gz" /tmp/backup.db.gz \
     --endpoint-url "$BACKUP_S3_ENDPOINT" --region "$BACKUP_S3_REGION"
   ./scripts/verify-sqlite-backup.sh /tmp/backup.db.gz
   ```
5. Configura de nuevo el backup diario (sección 7) y ejecuta el smoke test.
   RTO orientativo: ≤ 1 h con la VM operativa y ≤ 4 h si hay que recrearla.

## 11. Smoke test reproducible

Ejecuta estos puntos tras el go-live, cada actualización y cada rollback:

```bash
DOMAIN_VALUE="$(grep -E '^DOMAIN=' /srv/throwers/.env | cut -d= -f2-)"

# 1) HTTP redirige a HTTPS
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' "http://${DOMAIN_VALUE}/"

# 2) Sin credenciales Basic Auth -> 401 (no se ven datos)
curl -sS -o /dev/null -w '%{http_code}\n' "https://${DOMAIN_VALUE}/"

# 3) Con Basic Auth, /login responde 200
curl -sS -o /dev/null -w '%{http_code}\n' \
  -u "${BASIC_AUTH_USER}:<contraseña-basic-auth>" \
  "https://${DOMAIN_VALUE}/login"

# 4) Estado de contenedores y logs sin secretos
cd /srv/throwers
docker compose ps
docker compose logs migrate --tail=50
```

Comprobaciones manuales en el navegador:

- Accede a `https://<DOMAIN>` con Basic Auth; la app redirige a `/login`.
- Inicia sesión con `AUTH_USERNAME` y la contraseña de aplicación.
- Crea un atleta o sesión de prueba y compruébalo en la interfaz.
- Reinicia el contenedor de la app (`docker compose restart app`) y verifica
  que los datos siguen disponibles (persistencia en `/srv/throwers/data`).
- Comprueba que no aparecen contraseñas, hashes, tokens ni claves en
  `docker compose logs`.
- Retira el registro de prueba si lo creaste solo para el smoke.

Verificación del repositorio (en tu máquina de desarrollo o CI, con Node 24):

```bash
npm run check
npm run openspec:validate
./scripts/post-edit-hook.sh
```

## 12. Seguridad y operación

- La aplicación de #48 sigue siendo la autenticación principal; Caddy mantiene
  HTTP Basic Auth como capa exterior provisional. Cuando valides el despliegue
  de #48, puedes retirar `basic_auth` de `deploy/Caddyfile`, manteniendo TLS,
  cabeceras y firewall.
- Mantén el sistema operativo y las imágenes actualizadas; revisa
  `docker compose logs` y `systemctl status throwers-backup.timer`.
- No publiques el puerto 3000 ni compartas el fichero SQLite por red. Una sola
  réplica de `app` escribe en SQLite.
- Guarda una copia de `.env` y de las credenciales de Object Storage en un
  gestor de secretos fuera de la VM y del repositorio.
- Si un backup falla repetidamente, revisa credenciales/permisos del bucket y
  el aviso del webhook antes de desplegar una nueva versión.

## 13. Registro de pruebas de restauración

Rellena una fila tras cada prueba de restauración (obligatoria antes del
go-live y después mensual):

| Fecha (UTC) | Backup restaurado | Origen | Resultado | Tiempo de recuperación | Operador |
| --- | --- | --- | --- | --- | --- |
| Pendiente antes del go-live | — | Object Storage | — | — | — |
