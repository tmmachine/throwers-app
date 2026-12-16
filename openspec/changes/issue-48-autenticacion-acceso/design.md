# Design

## Context

Ver `proposal.md` para la motivación y el contexto del problema (protección de la aplicación antes de producción sin requerir un sistema multiusuario complejo).

## Goals / Non-Goals

**Goals:**
- Autenticación única para el cuerpo técnico basada en credenciales estáticas de entorno (`AUTH_USERNAME` y `AUTH_PASSWORD_HASH` o contraseña).
- Middleware robusto en Next.js App Router para bloquear rutas no públicas.
- Verificación de sesión en cada Server Action para impedir bypass mediante llamadas directas.
- Cookies seguras (`HttpOnly`, `SameSite=lax`, `Secure` en producción).

**Non-Goals:**
- Sistema de registro de usuarios o gestión de múltiples roles en base de datos.
- Proveedores externos de identidad (OAuth / SSO).
- Cifrado en reposo de la base de datos SQLite.

## Decisions

1. **Almacenamiento de credenciales:** Se utilizará `AUTH_USERNAME` y `AUTH_PASSWORD_HASH` (usando `scrypt` o `bcrypt` nativo de Node.js `crypto`) para evitar almacenar contraseñas en texto plano en las variables de entorno.
2. **Gestión de Sesión:** Firma HMAC usando `crypto.subtle` o `crypto.createHmac` con un secreto `AUTH_SECRET` guardado en cookie firmada. Esto evita mantener un estado de sesiones en base de datos, simplificando la arquitectura en SQLite.
3. **Middleware de Next.js:** Interceptará todas las rutas excepto archivos estáticos (`_next/static`, `_next/image`, `favicon.ico`) y la ruta `/login`.
4. **Protección de Server Actions:** Función helper `requireAuth()` que valide la cookie de sesión al inicio de cada Server Action crítica.

## Risks / Trade-offs

- [Pérdida del secreto de sesión (`AUTH_SECRET`)] → Invalidará todas las sesiones activas, requiriendo un nuevo login del cuerpo técnico. Mitigación: Documentar claramente en `.env.example`.
- [Fuerza bruta sobre `/login`] → Mitigación mediante retardo progresivo (backoff) y limitación de intentos fallidos en memoria por IP/instancia.
