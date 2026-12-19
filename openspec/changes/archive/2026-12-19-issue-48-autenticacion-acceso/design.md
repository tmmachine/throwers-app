# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `src/app/actions.ts` contiene las Server Actions `createAthlete`, `createSession`, `markSessionCompleted`, `deleteSession`, `saveReadiness`, `addNiggle`, `resolveNiggle` y `saveMaxes`, todas invocables sin ninguna comprobación de identidad y con acceso directo a SQLite.
- `src/app/layout.tsx` renderiza la cabecera, el enlace «Atletas» y el pie para todas las páginas; existen cinco páginas protegidas (`/`, `/athletes/[athleteId]`, `/athletes/[athleteId]/maxes`, `/athletes/[athleteId]/sessions/new`, `/athletes/[athleteId]/sessions/[sessionId]`), todas `force-dynamic` y con acceso directo a `src/db/queries.ts`.
- No existen middleware/proxy, cookies de sesión, login, dependencias de autenticación ni variables de entorno de acceso; `.env.example` solo documenta `DATABASE_PATH` y `.gitignore` ignora `.env` y `.env.local`.
- Next.js 16.5.1 ha renombrado la convención `middleware` a `proxy` (`src/proxy.ts`, export `proxy` o default, runtime Node.js por defecto y sin opción `runtime`). El `matcher` debe excluir explícitamente recursos estáticos y `/login`. Next.js desaconseja usar el proxy como única capa de autorización: debe combinarse con comprobaciones en servidor.
- `openspec/specs/production-deployment-architecture/spec.md` (issue #43) exige HTTPS gestionado en el despliegue, instancia única escribiendo SQLite y autenticación de aplicación; mientras #48 no esté desplegado, Caddy aplica HTTP Basic Auth. Este change no decide ni provisiona infraestructura.

## Goals / Non-Goals

**Goals:**
- Autenticación del cuerpo técnico con credenciales de entorno, sin usuarios ni secretos en el repositorio.
- Fallo cerrado en producción si faltan o son inválidos los secretos, sin romper el build de CI sin variables.
- Cookie de sesión firmada, `HttpOnly`, `SameSite=Lax`, `Secure` en producción, con caducidad y verificación en servidor.
- Protección de todas las rutas de página y de todas las Server Actions, incluidas invocaciones directas.
- Página de login y acción de logout usables en móvil y coherentes con el tema oscuro.
- Mitigación básica de fuerza bruta y errores genéricos.
- Documentación de variables y secretos en `.env.example` y `README.md`.

**Non-Goals:**
- Multiusuario, roles, registro, recuperación de contraseña, 2FA, OAuth/SSO.
- Sesiones persistidas en SQLite, revocación individual o rate limit distribuido.
- Cifrado en reposo o gestión de secretos/HTTPS/proxy inverso (issues #43/#54).
- Cambiar el comportamiento funcional de atletas, sesiones, marcas, check-ins o molestias una vez autenticado.

## Decisions

### 1. Credenciales de entorno y hash de contraseña

`src/lib/auth.ts` expone `getAuthConfig()` que lee y valida perezosamente `process.env` con Zod:

- `AUTH_USERNAME`: cadena no vacía (recortada, máximo 200 caracteres).
- `AUTH_PASSWORD_HASH`: formato `scrypt$N$r$p$salBase64Url$hashBase64Url`. Se validan parámetros numéricos dentro de rangos seguros y acotados (`N` entre 16384 y 131072, `r` entre 8 y 16, `p` entre 1 y 4) y un hash derivado de 32 a 64 bytes. La verificación usa `crypto.scryptSync` y compara con `crypto.timingSafeEqual`.
- `AUTH_SECRET`: cadena de al menos 32 caracteres (se recomienda `openssl rand -base64 48` o equivalente con `crypto.randomBytes`).

No se evalúa ni lanza error en el nivel superior del módulo: la configuración se valida cuando llega una petición o se ejecuta una acción. Así `npm run build` y CI pueden compilar sin secretos; en ejecución, cualquier configuración ausente o inválida se trata como «autenticación no disponible» y falla cerrado, sin credenciales por defecto ni modo abierto en desarrollo. Los mensajes de log solo indican qué variable falta o es inválida, nunca su valor.

Se añade `npm run auth:hash` (`scripts/auth-hash.mjs`) que lee la contraseña de forma no visible por TTY o por entrada estándar, exige longitud mínima de 12 caracteres y genera el valor `scrypt$...` con sal aleatoria, sin escribir la contraseña en el historial de shell. No se versiona ninguna contraseña, hash real ni `.env`.

**Alternativas descartadas:**
- **`AUTH_PASSWORD` en texto plano:** expone la contraseña en entorno, volcados y configuración del despliegue. Se descarta.
- **Usar `bcrypt` u otra dependencia nativa:** añade una dependencia y compilación nativa innecesarias; `scrypt` de `node:crypto` es suficiente y ya está disponible.
- **Validar y lanzar en tiempo de importación:** rompería `npm run build` en CI sin secretos y dificultaría el despliegue. La validación perezosa con fallo cerrado cumple ambos requisitos.
- **Usuarios en SQLite:** requiere migración, gestión de altas y queda fuera de alcance; el cuerpo técnico usa una única credencial configurada.

### 2. Sesión sin estado en cookie firmada

La sesión es un token autocontenido en la cookie `throwers_session`:

- Payload JSON `{ v: 1, sub: username, iat, exp, jti }`, codificado en base64url; `exp = iat + 43200` segundos (12 horas) y `jti` es un valor aleatorio de 16 bytes.
- Firma `HMAC-SHA256(base64url(payload), AUTH_SECRET)` con `crypto.createHmac` y comparación en tiempo constante de longitud fija (`timingSafeEqual`).
- `leerSesion()` valida formato, versión, firma, que `exp` no haya pasado y que `sub` coincida exactamente con `AUTH_USERNAME`; cualquier fallo devuelve `null` sin lanzar detalles al cliente.

Atributos al establecer la cookie con `await cookies()` desde la Server Action de login: `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, `path: "/"`, `maxAge: 43200`. El logout sobrescribe la misma cookie con `maxAge: 0`. No hay renovación deslizante: a las 12 horas la sesión caduca y hay que iniciar sesión de nuevo. Rotar `AUTH_SECRET` invalida todas las sesiones.

La cookie es `Secure` en producción; el acceso por HTTPS y la redirección HTTP→HTTPS son responsabilidad de la infraestructura de #43/#54, documentada en `README.md`.

**Alternativas descartadas:**
- **Tabla `sessions` en SQLite:** permite revocación individual, pero añade migración, escrituras por petición y limpieza; no es necesaria para un único cuerpo técnico y queda fuera de alcance. Se documenta la limitación de revocación.
- **Librería JWT externa:** añade dependencia y configuración sin aportar nada frente a HMAC-SHA256 con `node:crypto`.
- **Cookie cifrada en lugar de firmada:** la confidencialidad no aporta protección adicional aquí (el payload no contiene secretos) y complica la rotación; firmar e impedir manipulación es suficiente.
- **Renovación deslizante:** amplía la ventana de robo sin necesidad; se prefiere caducidad absoluta simple.

### 3. Protección en tres capas: Proxy + páginas + Server Actions

1. **`src/proxy.ts` (optimista, capa de red):** exporta `proxy(request: NextRequest)` y `config.matcher` con una allowlist negativa que excluye `/login`, `_next/static`, `_next/image`, `favicon.ico` y recursos estáticos públicos (`svg`, `png`, `jpg`, `jpeg`, `gif`, `webp`, `ico`, `css`, `js`, `map`, `txt`, `woff`, `woff2`). El proxy solo importa utilidades de verificación de cookie (sin base de datos). Si la configuración no está disponible devuelve 503 genérico; si la petición no tiene sesión válida, redirige a `/login` las peticiones de página y responde 401 controlado a peticiones no GET o con cabecera `next-action` (Server Actions), sin ejecutar la acción ni devolver datos. Con sesión válida continúa con `NextResponse.next()`.
2. **Páginas protegidas (servidor):** cada una de las cinco páginas existentes llama a `await requirePageSession()` como primera instrucción, antes de leer parámetros que consulten la base de datos, y redirige a `/login` si no hay sesión válida. Se reorganizan bajo `src/app/(protected)/` con un `layout.tsx` que valida la sesión para la cabecera y muestra el botón «Salir»; las URLs públicas no cambian. El layout no es la única barrera: en Next.js los layouts no se vuelven a ejecutar en navegaciones cliente y pueden renderizarse junto a la página, por lo que cada página también comprueba la sesión antes de consultar SQLite.
3. **Server Actions (obligatorio, resistente a bypass):** todas las acciones exportadas de `src/app/actions.ts` salvo `login` (público pero con rate limit) y `logout` (idempotente) llaman a `requireActionSession()` en su primera línea, antes de validar la entrada o tocar la base de datos. Las acciones tipadas como `createSession` devuelven `{ error: "Sesión no válida o caducada" }`; las acciones de formulario redirigen a `/login` sin escribir. La comprobación se repite aunque el proxy ya haya cortado la petición, porque una Server Action puede invocarse directamente o el matcher/proxy podría cambiar en el futuro.

Se mantiene el runtime Node.js por defecto de `src/proxy.ts` (Next.js 16 no permite configurar `runtime` en Proxy) y no se importa `better-sqlite3` ni consultas en el proxy. El login/logout se implementan como Server Actions en `src/app/actions.ts` para reutilizar el patrón existente y las comprobaciones de origen de Next.js.

**Alternativas descartadas:**
- **Usar `middleware.ts`:** está deprecado en Next.js 16; se usa `proxy.ts` según la convención vigente.
- **Proteger solo con el proxy:** Next.js lo documenta como comprobación optimista, no como autorización completa; una invocación directa de Server Action o un fallo de matcher quedaría desprotegido. Se descarta.
- **Proteger solo dentro del layout protegido:** los layouts no se reejecutan en cada navegación cliente y pueden renderizar en paralelo con la página; no garantiza que la página no lea datos. Se descarta como única capa.
- **Guardar la sesión en `localStorage` o comprobar en cliente:** expone el token a JavaScript y no protege Server Actions ni SSR. Se descarta.

### 4. Route group `(protected)`, login y logout

- `src/app/layout.tsx` queda como layout raíz mínimo (`html`, `body`, tema oscuro y pie); la cabecera con el enlace «Atletas» y el formulario de logout se mueve a `src/app/(protected)/layout.tsx`. Las páginas existentes se mueven con `git mv` a `src/app/(protected)/page.tsx`, `src/app/(protected)/athletes/...`, conservando exactamente las rutas `/`, `/athletes/[athleteId]`, `/athletes/[athleteId]/maxes`, `/athletes/[athleteId]/sessions/new` y `/athletes/[athleteId]/sessions/[sessionId]`.
- `src/app/(protected)/layout.tsx` es un Server Component que llama a `requirePageSession()` y renderiza la cabecera con el botón de logout (formulario POST con `action={logout}`). No lee ni muestra datos de atletas.
- `src/app/login/page.tsx` (con `export const dynamic = "force-dynamic"` si es necesario para mostrar el estado) muestra una tarjeta centrada mobile-first con el formulario de credenciales. El formulario es un componente cliente que usa `useActionState(login, { error: null })`; los campos tienen `label`, `autocomplete="username"` y `autocomplete="current-password"`, `maxLength`, y el botón se deshabilita mientras la acción está pendiente. El error se muestra en una región con `role="alert"` sin detalles internos.
- `login(prevState, formData)`: valida el formulario con Zod, aplica el rate limit, verifica credenciales, y si son correctas establece la cookie y redirige a `/` (destino fijo, sin parámetro `next` para evitar redirecciones abiertas). Cualquier fallo devuelve el mismo mensaje genérico «No se pudo iniciar sesión» sin indicar usuario, contraseña ni configuración; si falta configuración devuelve el mismo error controlado sin emitir cookie.
- `logout()`: limpia la cookie de sesión y redirige a `/login`; es idempotente y no requiere sesión válida. Se invoca mediante POST desde el formulario de la cabecera, nunca por GET.

**Alternativas descartadas:**
- **Mantener la cabecera en el layout raíz:** mostraría el botón «Salir» en `/login` y obligaría a leer cookies en todas las rutas; el route group separa limpiamente el área pública y la protegida sin cambiar URLs.
- **Devolver el error por query string (`?error=`):** refleja texto en la URL y puede inducir mensajes falsos; `useActionState` mantiene el error en la respuesta de la acción.
- **Ruta API `/api/login` con fetch cliente:** amplía la superficie y duplica manejo de cookies/CSRF; las Server Actions ya aportan comprobaciones de origen.

### 5. Verificación en tiempo constante y mensajes genéricos

La comprobación de credenciales no revela si el usuario existe: se compara `AUTH_USERNAME` con una comparación en tiempo constante (digests SHA-256 de longitud fija con `timingSafeEqual`) y, aunque el usuario no coincida, se ejecuta igualmente una derivación `scrypt` contra un hash señuelo con los mismos parámetros para reducir diferencias de tiempo. Solo si ambas comprobaciones son correctas se emite la cookie. El resultado visible es siempre el mismo mensaje genérico y el mismo flujo (salvo el bloqueo temporal por rate limit, que no depende del usuario). No se registran contraseñas, tokens, cookies ni cuerpos de credenciales en logs.

### 6. Mitigación de fuerza bruta en el login

`src/lib/auth-rate-limit.ts` mantiene en memoria (módulo con estado en `globalThis` para sobrevivir al HMR en desarrollo) un mapa de intentos fallidos por IP:

- La IP se obtiene de la primera entrada de `x-forwarded-for` o de `x-real-ip`, confiando en que Caddy es el proxy inverso que fija esas cabeceras; si no existe, se usa una clave `"desconocida"`.
- Tras 5 intentos fallidos en una ventana de 15 minutos, la IP queda bloqueada durante 15 minutos; durante el bloqueo ni siquiera se ejecuta `scrypt` y se devuelve el error genérico/aviso de intentos excesivos sin pistas sobre credenciales.
- Antes del bloqueo se aplica un retardo progresivo acotado (por ejemplo 250 ms, 500 ms, 1000 ms y máximo 2000 ms) para frenar intentos automatizados sin permitir un DoS indefinido por petición.
- Un login correcto limpia el registro de esa IP. Los registros caducados se purgan y el mapa tiene un tamaño máximo acotado (por ejemplo 5000 entradas) para evitar crecimiento de memoria.

Es una mitigación básica para instancia única, coherente con la arquitectura de SQLite y la decisión de despliegue de #43; no sustituye un WAF ni un rate limit en el proxy inverso, que queda fuera de alcance. Se documenta que un reinicio limpia los contadores y que si en el futuro se escala horizontalmente haría falta un almacén compartido.

**Alternativas descartadas:**
- **Tabla de intentos en SQLite:** añade migración, escrituras y bloqueos de base de datos para una mitigación básica que no lo requiere. Se descarta.
- **Solo retardo sin bloqueo:** no frena ataques distribuidos ni repetidos; se combinan retardo y bloqueo por IP.
- **Confiar en un límite solo en Caddy:** no está configurado en este change y debe funcionar también en desarrollo/aplicación; se documenta como capa complementaria futura.

### 7. Fallo cerrado y comportamiento en producción

Estados de `getAuthConfig()`: `ok` con configuración válida o `unavailable` con motivo interno. Con `unavailable`:

- `src/proxy.ts` responde `503` con cuerpo genérico para cualquier ruta protegida, sin renderizar páginas ni datos.
- Las páginas protegidas y el layout, si el proxy no interviniera, redirigen a `/login` o fallan cerrado sin consultar la base de datos; las Server Actions devuelven error controlado/redirigen sin escribir.
- `/login` sigue siendo accesible para mostrar el formulario, pero cualquier intento de login devuelve el error genérico y no establece cookie.
- No hay credenciales por defecto ni comportamiento abierto cuando `NODE_ENV !== "production"`; en desarrollo el README indica cómo definir las variables. El fallo cerrado aplica en todos los entornos; en producción es obligatorio y verificable.

El build de Next.js no ejecuta las validaciones porque no se leen variables en tiempo de importación; CI compila sin secretos y la verificación de configuración ocurre en el smoke check de despliegue.

**Alternativas descartadas:**
- **Permitir acceso en desarrollo sin variables:** crearía un camino de fallo abierto que podría llegar a producción por error. Se descarta.
- **Fallar en `next build` si faltan secretos:** rompería CI y el build de la imagen sin aportar protección en ejecución; el fallo cerrado en petición es comprobable y seguro.

### 8. Documentación y compatibilidad

- `.env.example` incluye `AUTH_USERNAME`, `AUTH_PASSWORD_HASH` y `AUTH_SECRET` con valores de ejemplo vacíos o placeholders claramente no utilizables, junto a comentarios de generación y la advertencia de no versionar `.env`.
- `README.md` documenta el modelo de acceso, cómo generar el hash con `npm run auth:hash`, cómo generar `AUTH_SECRET`, las variables necesarias, el comportamiento de fallo cerrado, la dependencia de HTTPS para `Secure`, la limitación de sesiones sin revocación y el rate limit en memoria, y el flujo de verificación reproducible.
- No se modifica `src/db/schema.ts` ni se genera migración Drizzle: no hay tablas ni columnas nuevas. No se añaden dependencias a `package.json` salvo el script `auth:hash`.
- Se mantiene el diseño mobile-first y el tema oscuro usando `src/components/ui.tsx` y las clases existentes.

## Risks / Trade-offs

- **Robo o reutilización de la cookie de sesión** → `HttpOnly` impide lectura desde JavaScript, `SameSite=Lax` limita envío entre sitios, `Secure` exige HTTPS en producción y la caducidad absoluta es de 12 horas. No hay revocación individual; rotar `AUTH_SECRET` invalida todas las sesiones. La mitigación de XSS depende de no introducir HTML no confiable en la UI.
- **Pérdida o filtración de `AUTH_SECRET` o del hash** → se documenta generación segura y mínimos de longitud/parámetros; los secretos viven solo en `.env`/entorno no versionado y el repo/CI no los contienen. Si se filtra `AUTH_SECRET`, se rota y caducan todas las sesiones; si se filtra la contraseña, se rota el hash con `npm run auth:hash`.
- **Fuerza bruta o agotamiento de CPU por `scrypt`** → bloqueo tras 5 fallos por IP, retardo progresivo acotado, bloqueo sin derivar hash durante el bloqueo y parámetros de `scrypt` acotados. Un ataque distribuido con muchas IPs o un reinicio reinician contadores; se documenta como mitigación básica y Caddy/WAF queda como capa futura. La IP se basa en cabeceras del proxy inverso; si la app se expusiera directamente, `x-forwarded-for` sería falsificable (el despliegue de #43 mantiene la app detrás de Caddy).
- **Error en el `matcher` del proxy que deje rutas sin cubrir o bloquee assets** → allowlist negativa pequeña y explícita, prueba de todas las rutas y assets en verificación; además las páginas y acciones tienen guard propio como defensa en profundidad.
- **Fallo de configuración al desplegar** → validación perezosa evita romper el build, pero un despliegue sin variables quedaría inaccesible (fallo cerrado); `.env.example`, README y smoke check de rutas/login reducen el riesgo. El comportamiento es deliberado para no exponer datos.
- **Dependencia de HTTPS de #43/#54** → sin HTTPS la cookie `Secure` no se envía en producción y el login no funciona; se documenta como requisito de despliegue y se mantiene HTTP Basic Auth de Caddy hasta que #48 esté desplegado y verificado.
- **Reorganización a route group `(protected)`** → las URLs no cambian, pero un movimiento incorrecto podría romper imports o rutas; se verifica con `npm run check`, navegación por todas las rutas y `git diff` de los archivos movidos.
- **Coste de `cookies()` en layouts/páginas** → las páginas ya son `force-dynamic`; el layout protegido pasa a ser dinámico, sin impacto apreciable en el despliegue de instancia única.
- **Rate limit en memoria no compartido** → suficiente para la instancia única de SQLite documentada en #43; si se escala horizontalmente habrá que sustituirlo por un almacén compartido. Queda documentado.
