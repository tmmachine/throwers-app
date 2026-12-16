# Proposal

## Why

La aplicación carece de autenticación y middleware de acceso, lo que expone datos sensibles de atletas (rendimiento, check-ins, molestias) y permite la ejecución de Server Actions sin verificar identidad. Antes de su exposición en producción, es necesario implementar un mecanismo de autenticación robusto y basado en variables de entorno para proteger todo el acceso.

## What Changes

- Introducción de un sistema de autenticación basado en credenciales del cuerpo técnico configuradas por variables de entorno (`AUTH_USERNAME` y `AUTH_PASSWORD_HASH` o contraseña de acceso).
- Creación de una página de login (`/login`) y su respectiva acción de inicio y cierre de sesión (`logout`).
- Implementación de un middleware de seguridad (Next.js Middleware) y guards en Server Actions para verificar la sesión activa mediante cookie firmada (`HttpOnly`, `SameSite=lax`, `Secure` en producción).
- Protección de todas las rutas y Server Actions de la aplicación, dejando accesibles únicamente recursos estáticos y la ruta de login.
- Incorporación de protección básica frente a ataques de fuerza bruta en el login (backoff / rate limiting básico).
- Documentación de las variables de entorno necesarias en `.env.example` y `README.md`.

## Capabilities

### New Capabilities
- `user-auth`: Sistema de autenticación de acceso mediante credenciales de entorno y cookies de sesión seguras para proteger todas las rutas y Server Actions de la aplicación.

## Impact

- **Código:** Se añade middleware en Next.js, rutas de login en `src/app/login/`, utilidades de cifrado/cookies en `src/lib/auth.ts`, y verificación en Server Actions existentes.
- **Dependencias:** Posible uso de utilidades criptográficas nativas de Node.js (`crypto`) para hashing y firma de tokens de sesión, sin requerir dependencias pesadas adicionales.
- **Configuración:** Nuevas variables de entorno requeridas en despliegue (`AUTH_USERNAME`, `AUTH_PASSWORD_HASH`, `AUTH_SECRET`).
