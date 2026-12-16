# Proposal

## Why

La aplicación web progresiva (PWA) throwers-app es totalmente funcional en local con Next.js 16 y SQLite (con Drizzle ORM y `better-sqlite3`), pero carece de una decisión de arquitectura y plataforma de despliegue en producción. Dado que SQLite requiere un sistema de ficheros persistente para evitar la pérdida de datos y que `better-sqlite3` depende de un binario nativo de Node.js, es necesario evaluar las alternativas, definir el modelo operativo, el almacenamiento persistente, la estrategia de backups, la seguridad y el proceso de actualización antes de implementar ningún componente de infraestructura.

## What Changes

- Establecer la evaluación y comparativa técnica de al menos 3 alternativas de despliegue para una aplicación Next.js con SQLite persistente y binarios nativos (`better-sqlite3`).
- Seleccionar y documentar formalmente la plataforma de producción recomendada, justificando costos, mantenimiento, soporte de Node 24+, persistencia de volúmenes de SQLite, backups, dominios/HTTPS y seguridad.
- Definir los requisitos de configuración de entorno en producción (variables de entorno como `DATABASE_PATH`, secretos, volúmenes Docker/mounts).
- Definir la política operativa de copias de seguridad (backups), retención, pruebas de restauración y control de accesos/TLS.
- Definir el checklist de despliegue y rollback, junto con el alcance de la siguiente issue para su implementación.

## Capabilities

### New Capabilities
- `production-deployment-architecture`: Definición de la plataforma, arquitectura de despliegue, persistencia de SQLite, estrategia de backups y requisitos operativos de producción para throwers-app.

### Modified Capabilities
- 

## Impact

- Ningún cambio en código de producción (`src/**`, `drizzle/**`, etc.) en esta fase; únicamente artefactos de planificación de OpenSpec y documentación de arquitectura.
- Establece la base técnica y los requisitos operativos para el despliegue real en una issue posterior.
