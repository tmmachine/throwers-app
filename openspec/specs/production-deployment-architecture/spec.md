# production-deployment-architecture Specification

## Purpose

Define las condiciones de plataforma, persistencia, configuración, backups, seguridad y actualización que debe cumplir el despliegue en producción de throwers-app manteniendo SQLite y un coste de hosting de 0 €/mes.

## Requirements

### Requirement: Selección justificada de la plataforma de despliegue
La decisión de despliegue SHALL incluir una comparativa documentada de al menos tres alternativas de hosting (coste aproximado, mantenimiento, persistencia de SQLite, backups, soporte de Node.js 24 y `better-sqlite3`, HTTPS/dominio y escalabilidad) y una única plataforma recomendada con alternativas descartadas y riesgos.

#### Scenario: Plataforma única recomendada
- **WHEN** se revisa la decisión de despliegue de la aplicación
- **THEN** existe una única plataforma recomendada, al menos tres alternativas comparadas con costes aproximados y los motivos de descarte y riesgos documentados

#### Scenario: Alternativa sin persistencia o coste cero descartada
- **WHEN** una alternativa no ofrece disco persistente o coste 0 €/mes para el uso previsto
- **THEN** se documenta como descartada y no se elige como plataforma de producción

### Requirement: Persistencia de SQLite en producción
El entorno de producción SHALL ejecutar una única instancia activa de la aplicación con un volumen persistente montado en el directorio de datos y `DATABASE_PATH` apuntando a él, de modo que SQLite sobreviva a reinicios, recreaciones del contenedor y actualizaciones, sin usar almacenamiento efímero ni volúmenes de red compartidos.

#### Scenario: Persistencia ante reinicio o actualización
- **WHEN** se reinicia la VM, se recrea el contenedor o se despliega una nueva imagen
- **THEN** los atletas, sesiones, bloques, marcas y check-ins siguen disponibles sin pérdida

#### Scenario: Una sola instancia escribiendo
- **WHEN** se despliega la aplicación
- **THEN** solo hay una instancia activa escribiendo en el fichero SQLite y el directorio de datos está montado en un volumen persistente local

### Requirement: Configuración y arranque de producción
El arranque SHALL aplicar las migraciones y el seed idempotente antes de servir tráfico, con las herramientas incluidas en la imagen sin descargas en tiempo de ejecución, y SHALL configurarse mediante variables de entorno y secretos fuera del repositorio (`NODE_ENV`, `DATABASE_PATH`, `PORT` y credenciales de acceso/backup).

#### Scenario: Arranque limpio
- **WHEN** se inicia una versión sobre una base existente o vacía
- **THEN** las migraciones y el seed idempotente se completan antes de aceptar peticiones y la aplicación responde por HTTPS

#### Scenario: Fallo de migración o seed
- **WHEN** una migración o el seed fallan
- **THEN** la nueva versión no empieza a servir tráfico y el fallo queda registrado

#### Scenario: Sin secretos ni base de datos en el repositorio o imagen
- **WHEN** se revisa el repositorio o la imagen de la aplicación
- **THEN** no contiene `.env`, contraseñas, claves de backup ni ficheros de base de datos

### Requirement: Actualización versionada y rollback
Cada despliegue SHALL usar una imagen inmutable versionada en un registro de contenedores; toda actualización SHALL crear un backup previo verificado, aplicar migraciones antes de exponer la nueva versión y permitir volver a la imagen anterior y, si la migración es incompatible, restaurar el backup previo según un checklist documentado.

#### Scenario: Rollback ante fallo de la nueva versión
- **WHEN** una nueva versión no supera el smoke check o el healthcheck
- **THEN** se vuelve a la etiqueta de imagen anterior y, si es necesario, se restaura el backup previo, manteniendo la aplicación recuperable

#### Scenario: Actualización ordenada
- **WHEN** se publica una nueva versión
- **THEN** se ejecutan en orden backup previo, migraciones, arranque y smoke check documentado, conservando la etiqueta anterior para rollback

### Requirement: Backups automáticos fuera de la VM
Producción SHALL generar backups diarios consistentes de SQLite mediante la API de backup online, retener al menos 7 diarios y 4 semanales, y copiarlos automáticamente fuera de la VM a un bucket privado de Oracle Cloud Object Storage, además de un backup previo a cada despliegue.

#### Scenario: Backup diario
- **WHEN** se ejecuta el backup programado
- **THEN** se obtiene un snapshot consistente sin detener la aplicación y se sube una copia comprimida al bucket externo privado

#### Scenario: Retención de copias
- **WHEN** transcurre la retención configurada
- **THEN** se conservan 7 copias diarias y 4 semanales y se eliminan las más antiguas solo tras verificar copias más recientes

#### Scenario: Fallo de la copia externa
- **WHEN** falla la subida al almacenamiento externo
- **THEN** se registra el error, se conserva la copia local y se reintenta sin marcar el backup como exitoso

### Requirement: Verificación y restauración de backups
Cada backup SHALL verificarse restaurándolo en una ubicación temporal y comprobando `PRAGMA integrity_check` y el contenido esperado; antes del go-live y al menos mensualmente SHALL ejecutarse una prueba de restauración desde Object Storage con resultado documentado.

#### Scenario: Verificación de integridad
- **WHEN** se genera un backup
- **THEN** la restauración en temporal pasa `PRAGMA integrity_check`, contiene las tablas principales y el resultado queda registrado

#### Scenario: Prueba de restauración periódica
- **WHEN** se ejecuta la prueba de restauración mensual
- **THEN** se descarga un backup desde Object Storage, se restaura en un entorno o directorio de prueba y se documenta el resultado y el tiempo de recuperación

### Requirement: Acceso HTTPS y protección de datos de atletas
El servicio SHALL exponerse solo por HTTPS con certificado válido emitido automáticamente en un subdominio del dominio de producción gestionado en Cloudflare y SHALL exigir autenticación de aplicación; mientras #48 no esté disponible, Caddy SHALL aplicar HTTP Basic Auth a todas las rutas. El firewall solo abrirá 80/443 y SSH restringido por clave/IP, sin exponer SQLite ni puertos internos.

#### Scenario: Acceso sin credenciales
- **WHEN** un cliente intenta acceder sin credenciales
- **THEN** no puede ver datos de atletas ni ejecutar Server Actions y recibe una respuesta de no autorizado o redirección al acceso

#### Scenario: Redirección a HTTPS
- **WHEN** un cliente accede por HTTP
- **THEN** se le redirige a HTTPS con certificado válido

#### Scenario: Superficie de red mínima
- **WHEN** se revisa el firewall o la security list
- **THEN** solo están permitidos 80/443 de forma pública y SSH restringido a la IP de administración; SQLite y el puerto interno de la app no son accesibles desde Internet

### Requirement: Planificación con checklist y siguiente change identificado
El change de decisión SHALL documentar el checklist de provisión, actualización y rollback, así como el siguiente issue o change responsable de implementar la infraestructura, sin provisionar recursos ni modificar código de producción durante la planificación.

#### Scenario: Planificación completa
- **WHEN** se revisa el change de decisión
- **THEN** incluye checklist de despliegue y rollback y referencia explícita al siguiente issue/change de implementación

#### Scenario: Sin implementación en la fase de decisión
- **WHEN** el change de decisión está en planificación
- **THEN** no se han modificado archivos de código de producción ni se han provisionado recursos reales
