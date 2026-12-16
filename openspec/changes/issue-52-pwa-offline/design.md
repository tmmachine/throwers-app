# Design

## Context

La aplicación carece de soporte PWA. Ver `proposal.md` para la motivación. El proyecto usa Next.js 16 (App Router), React 19, TypeScript y Tailwind CSS 4.

## Goals / Non-Goals

**Goals:**
- Hacer la aplicación instalable como PWA en Android e iOS.
- Proveer service worker básico para precacheo del shell y página offline en `/offline`.
- Indicador de estado de red en cliente.
- Evitar cachear datos personales o respuestas de Server Actions.

**Non-Goals:**
- CRUD offline completo con IndexedDB o sincronización en segundo plano (explícitamente fuera de alcance según la issue #52).
- Notificaciones push o Web Share Target.

## Decisions

1. **Estrategia de Service Worker / Manifest:**
   - Se creará un `manifest.webmanifest` estático en `public/`.
   - Se implementará un Service Worker registrado mediante un script ligero en cliente o usando una solución madura compatible con Next.js 16 (como `serwist` o service worker personalizado limpio). Un service worker personalizado o integración ligera evita dependencias pesadas y permite un control absoluto sobre la política de exclusión de datos sensibles.
   - Páginas y rutas protegidas (`/athletes`, `/sessions`, etc.) y Server Actions (`POST`) nunca se cachean en el service worker (estrategia Network-Only para datos y mutaciones).

2. **Página Offline:**
   - Se creará `src/app/offline/page.tsx` con el diseño responsive y oscuro habitual de la app, informando al usuario de la falta de conexión.

3. **Iconos PWA:**
   - Se generarán iconos PNG de 192x192 y 512x512 ubicados en `public/icons/`.

## Risks / Trade-offs

- [Riesgo] Service worker interfiriendo con HMR en desarrollo.
  → *Mitigación:* Registrar el service worker únicamente en entorno de producción (`process.env.NODE_ENV === 'production'`).
- [Riesgo] Caché de datos sensibles de atletas.
  → *Mitigación:* Excluir explícitamente rutas de API y Server Actions, cacheando únicamente assets estáticos (`_next/static`, estilos, iconos y shell público).
