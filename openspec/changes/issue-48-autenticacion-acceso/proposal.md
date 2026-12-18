# Proposal

## Why

La aplicación no tiene autenticación ni ningún control de acceso: cualquier persona que conozca la URL puede consultar datos sensibles de los atletas (rendimiento, check-ins, molestias) y ejecutar Server Actions que crean, modifican o eliminan registros. Antes de exponer la aplicación en producción es imprescindible proteger todo el acceso con credenciales del cuerpo técnico configuradas fuera del repositorio.

La issue [#48](https://github.com/tmmachine/throwers-app/issues/48) pide un modelo de acceso de credenciales de entorno, página de login, logout, cookie de sesión segura, protección de todas las rutas y Server Actions, mitigación básica de fuerza bruta y documentación de variables de entorno, coordinando el HTTPS con la decisión de despliegue de la issue [#43](https://github.com/tmmachine/throwers-app/issues/43).

## What Changes

- Definir las credenciales de acceso mediante variables de entorno del servidor: `AUTH_USERNAME`, `AUTH_PASSWORD_HASH` (hash `scrypt` con sal) y `AUTH_SECRET` (secreto de firma). Nunca se almacenan usuarios ni contraseñas en la base de datos ni en el repositorio, y no existen credenciales por defecto.
- Validar la configuración de autenticación en tiempo de petición con Zod y **fallar cerrado** si falta o es inválida en producción: las rutas protegidas responden 503 sin datos, el login no emite cookie y las Server Actions se rechazan sin escribir. La validación perezosa permite que `npm run build` en CI siga funcionando sin secretos.
- Añadir un helper `npm run auth:hash` que genera `AUTH_PASSWORD_HASH` con `node:crypto` sin mostrar la contraseña en el historial.
- Crear la página `/login` (mobile-first, tema oscuro) con formulario accesible, acción `login` y acción `logout`. Los errores de acceso son genéricos y no revelan si un usuario existe ni detalles internos.
- Emitir una cookie de sesión firmada con HMAC-SHA256 (`HttpOnly`, `SameSite=Lax`, `Secure` en producción, `Path=/`) con caducidad absoluta de 12 horas y verificación en servidor; el logout la elimina.
- Proteger todas las rutas de la aplicación con `src/proxy.ts` (convención Proxy de Next.js 16, runtime Node.js) y con un guard de servidor en cada página protegida antes de consultar la base de datos; solo quedan públicas `/login` y los recursos estáticos.
- Exigir una sesión válida al inicio de todas las Server Actions existentes y nuevas (excepto `login`, que queda limitado por rate limit, y `logout`), antes de validar o acceder a SQLite. Las acciones tipadas devuelven un error controlado y las acciones de formulario redirigen a `/login` sin escribir datos.
- Añadir mitigación de fuerza bruta en el login: límite de intentos fallidos por IP, bloqueo temporal, retardo progresivo acotado, mapa en memoria con limpieza y verificación en tiempo constante.
- Reorganizar las páginas existentes bajo el route group `(protected)` con un layout que incluye cabecera, navegación y botón «Salir», manteniendo intactas todas las URLs actuales y el tema oscuro.
- Documentar las variables, la generación de secretos, el arranque y la dependencia de HTTPS en `.env.example` y `README.md`, sin versionar `.env` ni secretos reales.
- Añadir la capacidad nueva `user-auth` en OpenSpec con la delta spec correspondiente.

## Capabilities

### New Capabilities
- `user-auth`: autenticación del cuerpo técnico mediante credenciales de entorno, sesión en cookie firmada, protección de rutas y Server Actions, login/logout, mitigación de fuerza bruta y configuración documentada.

### Modified Capabilities

(ninguna)

## Impact

- **Código previsto:** `src/proxy.ts`, `src/lib/auth.ts` (configuración, sesión, hash y guards), `src/lib/auth-rate-limit.ts`, `src/app/login/page.tsx` y su formulario cliente, `src/app/actions.ts` (acciones `login`/`logout` y guard en las acciones existentes), `src/app/(protected)/layout.tsx` y el movimiento de las páginas protegidas a `(protected)` sin cambiar sus URLs, `src/app/layout.tsx`, `scripts/auth-hash.mjs`, `package.json`, `.env.example` y `README.md`.
- **Dependencias y esquema:** sin dependencias nuevas (solo `node:crypto` y Zod ya instalado) y sin migraciones ni tablas nuevas; no se persisten sesiones ni usuarios en SQLite.
- **Compatibilidad:** las rutas y el comportamiento funcional existentes se conservan una vez autenticado; las páginas siguen siendo dinámicas. Las sesiones activas se invalidan al rotar `AUTH_SECRET`.
- **Coordinación:** la issue [#43](https://github.com/tmmachine/throwers-app/issues/43) y la issue [#54](https://github.com/tmmachine/throwers-app/issues/54) aportan HTTPS, dominio, proxy inverso y checklist de variables de despliegue; la cookie `Secure` requiere ese HTTPS. El HTTP Basic Auth de Caddy es una salvaguarda provisional hasta desplegar #48 y no se configura en este change. No se modifica el alcance de #50, #52 ni #53.

## Out of Scope

- Cuentas multiusuario, roles/permisos diferenciados, registro, recuperación de contraseña, 2FA, portal de atletas o auditoría detallada.
- OAuth/SSO y proveedores externos de identidad.
- Sesiones persistidas en SQLite, revocación individual en servidor, rate limit distribuido o persistente entre reinicios.
- Cifrado en reposo de SQLite, gestión de secretos de infraestructura, TLS, Caddy, DNS, firewall o backups (issues #43/#54).
- Cambios funcionales de entrenamientos, PWA/offline, analítica o workflows de CI ajenos a #48.
