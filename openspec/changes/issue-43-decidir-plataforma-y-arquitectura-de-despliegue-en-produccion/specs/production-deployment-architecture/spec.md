# Spec Delta

## Purpose

Define los requisitos de arquitectura, persistencia, seguridad y operación para el despliegue en producción de throwers-app asegurando la integridad de la base de datos SQLite y la compatibilidad con Node.js y `better-sqlite3`.

## ADDED Requirements

### Requirement: Evaluación comparativa de plataformas de despliegue
El sistema de despliegue SHALL estar respaldado por una evaluación técnica documentada de al menos tres opciones que soporte Node.js 24+, `better-sqlite3` (binario nativo) y almacenamiento persistente de archivos en disco.

#### Scenario: Comparativa de opciones
- **WHEN** se evalúan las alternativas de despliegue para la aplicación
- **THEN** se comparan al menos tres alternativas evaluando costo, soporte de `better-sqlite3`, persistencia de volumen SQLite, backups y TLS

### Requirement: Persistencia y almacenamiento de SQLite en producción
El almacenamiento de producción SHALL garantizar la persistencia del archivo de base de datos SQLite (`data/throwers.db` o ruta configurada) frente a reinicios, actualizaciones o caídas del contenedor/servidor, prohibiendo arquitecturas serverless efímeras sin almacenamiento de bloques montado.

#### Scenario: Persistencia ante reinicios
- **WHEN** el contenedor o servidor de aplicación se reinicia o actualiza
- **THEN** el archivo de base de datos SQLite mantiene intactos todos los registros de atletas, sesiones y marcas

### Requirement: Política de copias de seguridad y restauración
El entorno de producción SHALL contar con un mecanismo automatizado o documentado para realizar copias de seguridad periódicas del archivo SQLite, almacenarlas de forma segura fuera de la ruta efímera y validar su capacidad de restauración.

#### Scenario: Ejecución de backup y restore
- **WHEN** se programa o ejecuta el respaldo de la base de datos
- **THEN** se genera un snapshot íntegro del archivo SQLite sin corromper la concurrencia de transacciones y se verifica su capacidad de restauración

### Requirement: Configuración de entorno y variables de producción
El despliegue en producción SHALL configurarse exclusivamente mediante variables de entorno estándar (tales como `DATABASE_PATH`, `NODE_ENV`, `PORT`) y volúmenes montados, sin incluir secretos ni credenciales en el código fuente o la imagen docker.

#### Scenario: Arranque con variables de entorno
- **WHEN** la aplicación arranca en el entorno de producción
- **THEN** lee las variables de entorno configuradas y utiliza el volumen persistente designado para la base de datos
