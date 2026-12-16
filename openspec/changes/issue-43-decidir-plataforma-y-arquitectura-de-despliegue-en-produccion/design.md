# Design

## Context

Véase `proposal.md` - Why. La aplicación utiliza Next.js 16 (App Router), TypeScript, SQLite con Drizzle ORM y `better-sqlite3` (que requiere compilación de binario nativo C++). Al ser una aplicación monousuario/multiatleta autohospedada o de uso privado para entrenadores/atletas, la persistencia local de ficheros es indispensable y los entornos serverless puros (como Vercel Serverless Functions con disco efímero o AWS Lambda sin EFS) no son viables directamente sin modificar el motor de base de datos a PostgreSQL/Turso. Mantener SQLite simplifica radicalmente el despliegue y los backups si se elige una plataforma con volumen persistente o VPS.

## Goals / Non-Goals

**Goals:**
- Comparar tres arquitecturas viables para producción (ej. VPS Dockerizado propio, PaaS con volumen persistente tipo Fly.io con volumes / Railway con volumes, y Docker Swarm / Coolify).
- Seleccionar la opción óptima para throwers-app equilibrando simplicidad, costo (idealmente bajo o gratuito/económico) y seguridad.
- Definir la estrategia exacta de volúmenes, variables de entorno, migraciones en arranque, backups automatizados y control de acceso (TLS/Reverse Proxy).

**Non-Goals:**
- Provisionar la infraestructura real, cuentas cloud o dominios en esta fase.
- Modificar el código fuente de la aplicación (`src/`) ni el esquema de base de datos (`drizzle/`).
- Implementar pipelines de despliegue automatizado (CI/CD de deploy) o migrar a PostgreSQL/Turso.

## Decisions

### Decisión 1: Selección de Arquitectura de Producción (VPS con Docker vs PaaS con Volumen)
- **Alternativa A:** VPS autohospedado (ej. Hetzner, DigitalOcean, Linode) con Docker Compose y Caddy como reverse proxy automático con TLS.
  - *Ventajas:* Control total, volumen NVMe persistente nativo, costo fijo muy bajo (~4€/mes), soporte perfecto de `better-sqlite3` al compilar en contenedor Linux estándar, backups sencillos mediante `sqlite3 .backup` + rsync/S3.
  - *Desventajas:* Requiere mantenimiento básico de seguridad del sistema operativo.
- **Alternativa B:** PaaS con soporte de volúmenes persistentes (ej. Fly.io con volumen EBS montado o Railway con volumen persistente).
  - *Ventajas:* Despliegue directo desde git/docker, gestión de infraestructura delegada, certificados TLS automáticos.
  - *Desventajas:* Costos variables superiores a un VPS pequeño, restricciones de concurrencia de I/O en volúmenes de red (en algunos proveedores gratuitos/bajos), soporte de binarios nativos requiere Dockerfile personalizado.
- **Alternativa C:** Servidor propio / Mini-PC local (Self-hosted en la pista de atletismo o casa del entrenador) con Tailscale + Docker.
  - *Ventajas:* Costo cero de hardware adicional si se aprovecha equipo existente, control absoluto de los datos.
  - *Desventajas:* Dependencia de conectividad local o NAT (mitigable con Tailscale), sin acceso público directo abierto a internet (lo cual puede ser deseable para privacidad de datos de atletas).

**Decisión Adoptada:** **Alternativa A (VPS con Docker Compose + Caddy) o Alternativa B (Fly.io con Persistent Volume)** como opción cloud principal. Se recomienda **VPS con Docker Compose + Caddy** por simplicidad de coste, rendimiento de I/O directo sobre disco local para SQLite y control absoluto de los backups, dejando Fly.io como alternativa PaaS equivalente si se prefiere no administrar servidores.

### Decisión 2: Empaquetado y Ejecución (Docker)
- Se usará un `Dockerfile` multi-stage oficial de Next.js (standalone output) que incluya las herramientas de compilación necesarias para `better-sqlite3` durante el build y las dependencias de ejecución en Node.js 24 Alpine o Debian-slim.
- El directorio de datos `/app/data` (donde reside `throwers.db`) se montará como un volumen Docker persistente (`volumes: - thrower_data:/app/data`).

### Decisión 3: Estrategia de Backups y Restauración de SQLite
- **Backup diario automático:** Script cron que ejecute `sqlite3 /app/data/throwers.db ".backup '/app/backups/throwers_$(date +%Y%m%d_%H%M%S).db'"` para garantizar consistencia transaccional en caliente (Hot Backup sin bloquear escrituras).
- **Retención:** Mantener los últimos 7 backups diarios y 4 semanales, comprimidos (`.gz`) y opcionalmente sincronizados con un almacenamiento externo (ej. S3 compatible, rsync a otro servidor o almacenamiento cifrado).
- **Restauración:** Documentar el procedimiento de parada de servicio, sustitución del fichero activo por el snapshot y reinicio.

### Decisión 4: Seguridad y Control de Acceso
- Dado que la app maneja datos de salud/rendimiento de deportistas, el acceso público directo sin autenticación externa debe protegerse mediante:
  1. HTTPS forzado (TLS gestionado por Caddy).
  2. Opcionalmente, red privada VPN (Tailscale) si es de uso exclusivamente interno del cuerpo técnico, o un middleware de autenticación HTTP Basic / OAuth si es accesible públicamente.

## Risks / Trade-offs

- [Pérdida de datos por fallo de disco en VPS individual] → Mitigación: Copias de seguridad diarias automatizadas fuera de la máquina virtual (S3 / almacenamiento remoto o descarga periódica).
- [Corrupción de base de datos SQLite por concurrencia de I/O o apagado brusco] → Mitigación: Uso del modo WAL (Write-Ahead Logging) en SQLite y comandos nativos de `.backup` transaccional.
- [Problemas de compilación de binarios nativos (`better-sqlite3`) en contenedores Alpine] → Mitigación: Usar imagen base Debian-slim o asegurar `python3 make g++` en el build stage de Alpine.
