# Proposal

## Why

`AGENTS.md` define la aplicación como PWA, pero hoy solo existe una web SSR responsive con tema oscuro: `src/app/layout.tsx` no declara manifest, no hay iconos PWA, `public/` solo contiene SVGs de plantilla y no existe service worker ni estrategia offline. En móvil no se puede instalar como aplicación ni abrir una pantalla útil sin conexión en pista o gimnasio.

La issue [#52](https://github.com/tmmachine/throwers-app/issues/52) pide convertir la aplicación en una PWA instalable con offline básico, sin cachear datos personales de atletas ni romper la autenticación ya implementada en [#48](https://github.com/tmmachine/throwers-app/issues/48) ni la infraestructura HTTPS de [#43](https://github.com/tmmachine/throwers-app/issues/43)/[#54](https://github.com/tmmachine/throwers-app/issues/54), también ya fusionada.

## What Changes

- Añadir `public/manifest.webmanifest` con `name`, `short_name`, `description`, `lang: "es"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, colores oscuros coherentes con `#08080a` e iconos PNG 192x192, 512x512 y 512x512 `maskable`.
- Enlazar el manifest y los metadatos de instalación desde `src/app/layout.tsx` (`metadata.manifest`, `metadata.icons`, `metadata.appleWebApp`, icono Apple touch 180x180) y generar los iconos estáticos en `public/icons/`.
- Añadir una página offline estática `public/offline.html`, con estilos inline, tema oscuro, mensaje claro en español y acción para reintentar, que no depende de chunks JS/CSS de Next.js ni contiene datos de atletas.
- Implementar un service worker propio versionado en `scripts/sw-template.js`, generado a `public/sw.js` durante `npm run build` mediante `scripts/build-sw.mjs`:
  - Precachea en instalación los recursos estáticos mínimos: `/offline.html`, `/manifest.webmanifest`, iconos y los assets con hash de `.next/static`.
  - Cachea en runtime solo estáticos permitidos (`/_next/static/*`, `/icons/*`, manifest y offline) con estrategia cache-first e ignora el resto.
  - Las navegaciones son siempre network-only y caen a `/offline.html` si la red falla; nunca se cachean HTML autenticado, respuestas RSC, datos de atletas, JSON personales ni `/login`.
  - No intercepta ni cachea POST/Server Actions, no encola mutaciones offline y no simula éxito.
  - Usa una versión de caché derivada de la versión de paquete y del hash del contenido; el nuevo service worker activa con `skipWaiting`/`clients.claim` y borra cachés antiguas versionadas.
- Configurar en `next.config.ts` cabeceras `Cache-Control: no-cache` para `/sw.js` y servir el service worker con ámbito raíz.
- Registrar el service worker solo en producción desde un componente cliente (`src/components/pwa-register.tsx`), con `updateViaCache: "none"` y sin interferir con HMR en desarrollo.
- Añadir un indicador global no intrusivo de conectividad (`role="status"`) y un mecanismo cliente que, sin conexión, deshabilita/previene el envío de formularios y muestra un aviso comprensible; los componentes cliente que invocan Server Actions comprueban la conexión y devuelven un error claro sin encolar ni simular éxito.
- Actualizar el matcher de `src/proxy.ts` (autenticación de #48 ya implementada) para permitir sin sesión los recursos públicos de la PWA (`/manifest.webmanifest`, `/sw.js`, `/icons/*`, `/offline.html`); hoy `/sw.js` y los iconos quedan excluidos por extensión, pero `.webmanifest` y `.html` redirigen a `/login`. No se abrirá ninguna ruta de aplicación ni se servirá ninguna página protegida desde caché.
- Ajustar el `Dockerfile` para que la etapa `builder` copie `scripts/` antes de ejecutar `npm run build`, ya que el build generará `public/sw.js` con `scripts/build-sw.mjs`; la etapa `runner` ya copia `/app/public` del builder.
- Documentar en `README.md` el funcionamiento PWA, instalación, verificación online/offline, actualización de versión y cómo limpiar cachés/service worker.

## Capabilities

### New Capabilities
- `pwa`: manifest e instalabilidad, iconos y metadatos Apple, service worker de producción con precache/versionado, página offline estática, exclusión de datos sensibles y mutaciones, indicador de conectividad y bloqueo de guardado offline.

### Modified Capabilities

(ninguna)

## Impact

- **Código previsto:** `public/manifest.webmanifest`, `public/offline.html`, `public/icons/*.png`, `scripts/sw-template.js`, `scripts/build-sw.mjs`, `package.json` (script `build`), `.gitignore` (`/public/sw.js` generado), `next.config.ts` (cabeceras de `/sw.js`), `src/proxy.ts` (allowlist de `/manifest.webmanifest` y `/offline.html` sin abrir rutas de app), `Dockerfile` (`COPY scripts` en la etapa `builder`), `src/app/layout.tsx` (metadatos PWA y componentes de registro/estado), `src/components/pwa-register.tsx`, `src/components/offline-guard.tsx` (o equivalente), `src/lib/network.ts` (hook `useOnlineStatus`), posibles ajustes mínimos en componentes cliente existentes (`workout-builder.tsx` y `session-form.tsx`) y en `/login`, `README.md`.
- **Sin dependencias nuevas:** service worker nativo y utilidades Node (`node:fs`, `node:crypto`, `node:path`) en el script de build; no se añade Serwist ni otra librería. Sin cambios de esquema ni migraciones.
- **Seguridad y privacidad:** solo se almacenan recursos públicos estáticos y la página offline; nunca HTML autenticado, datos de atletas, RSC, respuestas de acciones ni tokens. Las mutaciones sin conexión fallan de forma comprensible y no se encolan, incluido login/logout sin red.
- **Autenticación y despliegue:** el service worker requiere contexto seguro (HTTPS, ya aportado por #43/#54) o `localhost` en desarrollo; se actualiza la allowlist pública de `src/proxy.ts` (manifest, offline, iconos y sw) sin tocar la protección de rutas de datos.
- **Build y CI:** `npm run build` (y `npm run check`) ejecutan la generación de `public/sw.js`, que queda ignorado por git; el `Dockerfile` debe copiar `scripts/` en la etapa `builder` para que el build en imagen funcione; el resto de scripts y el flujo SDD no cambian.

## Out of Scope

- CRUD offline completo con IndexedDB, sincronización en segundo plano, Background Sync y resolución de conflictos.
- Notificaciones push, Web Share Target, app nativa o publicación en tiendas.
- Cambios de esquema SQLite o rediseño funcional de sesiones, check-ins, molestias o marcas.
- Modificar la autenticación de #48 más allá de la allowlist de recursos públicos de la PWA ni el despliegue HTTPS de #43/#54 más allá de copiar `scripts/` en el `Dockerfile`.
- Cachear páginas dinámicas o datos de atletas, aunque sea explícitamente, o añadir una pantalla offline con datos.
- Añadir dependencias PWA de terceros, telemetría o analítica.
