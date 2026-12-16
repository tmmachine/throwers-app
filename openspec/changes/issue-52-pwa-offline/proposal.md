# Proposal

## Why

La aplicación actual (`throwers-app`) es una aplicación web responsive construida con Next.js 16 App Router, pero carece de capacidades de Progressive Web App (PWA). Esto impide que los atletas y entrenadores puedan instalarla en sus dispositivos móviles (Android/iOS) y utilizarla offline o en condiciones de conectividad intermitente en las pistas de atletismo y salas de fuerza.

## What Changes

- Se añade soporte completo de PWA para permitir la instalación de la aplicación en dispositivos móviles y de escritorio.
- Se incorpora un manifiesto web (`manifest.webmanifest`) con metadatos de identidad, iconos, colores y configuración de pantalla `standalone`.
- Se implementan iconos y elementos gráficos estáticos necesarios para la instalabilidad en Android y Apple touch.
- Se registra un Service Worker en producción para precachear el shell de la aplicación, recursos estáticos y proporcionar una página de fallback offline.
- Se añade una página offline (`/offline`) informativa en español.
- Se establece una estrategia de manejo de red y caché robusta que evita cachear datos personales, peticiones POST o páginas autenticadas sensibles.
- Se añade un indicador visual de estado de red (online/offline) no intrusivo en la interfaz para advertir sobre la pérdida de conectividad.

## Capabilities

### New Capabilities
- `pwa`: Capacidades de Progressive Web App, manifest, iconos, service worker para shell estático y página offline, e indicador de conectividad.

### Modified Capabilities
- (Ninguna capability existente modifica sus requisitos funcionales actuales).

## Impact

- **Código:** Modificaciones en `src/app/layout.tsx`, creación de `src/app/offline/page.tsx`, `public/manifest.webmanifest`, archivos de Service Worker, iconos PWA en `public/` y componentes de cliente para el estado de red.
- **Dependencias:** Posible uso de una librería ligera o Service Worker nativo optimizado para Next.js 16 (ver `design.md`).
- **Seguridad / Privacidad:** Garantizar que los datos personales de atletas, sesiones y marcas no se almacenen en cachés del service worker.
- **Rendimiento:** Carga instantánea del shell y funcionamiento fluido en modo offline estático.
