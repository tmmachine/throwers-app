# Design

## Context

Véase `proposal.md` — Why. Estado actual relevante:

- `src/app/layout.tsx` define `metadata` (título, descripción, `applicationName`) y `viewport` (`themeColor: "#08080a"`, `width: "device-width"`), con cabecera, `main` y pie; las páginas de datos viven bajo `src/app/(protected)/` con `requirePageSession()`, son `force-dynamic` y acceden a SQLite en servidor.
- `public/` solo contiene los SVG de plantilla (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`); no hay manifest, iconos, service worker ni página offline.
- `next.config.ts` solo declara `output: "standalone"`, `serverExternalPackages: ["better-sqlite3"]` y la regla de Tailwind para Turbopack. No hay configuración de headers ni integración PWA.
- `package.json` usa `next` 16.5.3, React 19.3.1, TypeScript estricto, `tsx` como devDependency y scripts `build: "next build"`, `check: "npm run lint && npm run typecheck && npm run build"`. No hay Serwist ni `next-pwa`.
- `src/app/actions.ts` concentra todas las Server Actions (mutaciones por POST) y no hay rutas API. Las páginas se renderizan en servidor; las navegaciones cliente de App Router usan peticiones RSC.
- La autenticación de [#48](https://github.com/tmmachine/throwers-app/issues/48) ya está implementada: `src/proxy.ts` redirige a `/login` las rutas no excluidas por su matcher (excluye `login`, `_next/static`, `_next/image`, `favicon.ico` y extensiones `svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2`). Por tanto `/sw.js` e `/icons/*.png` ya son públicos, pero `/manifest.webmanifest` y `/offline.html` hoy quedan protegidos y redirigen a `/login`.
- El despliegue de [#43](https://github.com/tmmachine/throwers-app/issues/43)/[#54](https://github.com/tmmachine/throwers-app/issues/54) ya está implementado con `Dockerfile` multi-etapa y `output: "standalone"`; la etapa `builder` ejecuta `npm run build` y la etapa `runner` copia `/app/public` del builder. La etapa `builder` no copia `scripts/` en la actualidad.
- `.gitignore` ignora `.env`, `data/*.db` y artefactos de build; no ignora aún `/public/sw.js`, que debe añadirse para no versionar el service worker generado.

## Goals / Non-Goals

**Goals:**
- Instalabilidad en Chrome/Edge/Android y “Añadir a pantalla de inicio” en iOS con manifest, iconos y metadatos correctos.
- Service worker en producción con precache versionado de estáticos mínimos/iconos/página offline, sin interferir con HMR.
- Navegación offline a una página propia en español, sin errores de red no controlados.
- Cero caché de datos personales, HTML autenticado, RSC, respuestas de acciones o mutaciones; mutaciones offline fallidas de forma comprensible y nunca encoladas.
- Indicador de conectividad y bloqueo/aviso en formularios sin conexión.
- Estrategia de actualización de caché clara y documentada.

**Non-Goals:**
- Offline CRUD, IndexedDB, Background Sync, resolución de conflictos o caché de datos dinámicos.
- Push, Share Target, app nativa, tiendas.
- Autenticación o despliegue/infraestructura.
- Añadir una librería PWA pesada si un service worker propio cubre el alcance.

## Decisions

### 1. Service worker propio versionado en lugar de Serwist u otra librería

Se implementa un service worker nativo en `scripts/sw-template.js` y un generador `scripts/build-sw.mjs` que se ejecuta al final de `npm run build` (`"build": "next build && node scripts/build-sw.mjs"`), escribe `public/sw.js` (ignorado en git) e inyecta un objeto `__SW_BUILD__` con `version` y `precache`.

El generador:

1. Lee la versión de `package.json`.
2. Recorre `.next/static` y recopila todos los archivos estáticos con hash (`/_next/static/...`), excluyendo `.map` si no son necesarios.
3. Añade los recursos públicos estables: `/offline.html`, `/manifest.webmanifest`, `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/icon-maskable-512.png`, `/icons/apple-touch-icon.png`.
4. Verifica que los archivos públicos referenciados existen en `public/` y falla el build con un mensaje claro si falta alguno, para que `cache.addAll` no falle en producción por un 404.
5. Calcula la versión de caché como `${versionPaquete}-${hashContenido}` usando `node:crypto` sobre la lista de URLs y el contenido de los recursos públicos/estáticos relevantes; cualquier cambio de build genera una versión nueva.
6. Escribe el `public/sw.js` final sin secretos ni datos de entorno.

El archivo generado se sirve desde `public/sw.js`; en `next start` el servidor escanea `public/` al arrancar, después de que `npm run build` haya generado el archivo. En la imagen de contenedor de #54 el build se ejecuta en la etapa `builder` y la etapa `runner` copia `/app/public` del builder, así que hay que añadir `COPY scripts ./scripts` a la etapa `builder` del `Dockerfile` para que `node scripts/build-sw.mjs` exista durante `npm run build`. Se añade `/public/sw.js` a `.gitignore`.

**Alternativas descartadas:**
- **Serwist (`@serwist/next` + `serwist`):** aporta precache automático y helpers, pero añade dependencias, configuración de bundler y rutas por defecto que cachean navegaciones/HTML de Next si no se restringen con cuidado; en esta app la mayoría de páginas son dinámicas y autenticadas, y el alcance offline se limita a una página estática. Se descarta para minimizar superficie y mantener control explícito de lo que nunca se cachea.
- **`next-pwa` u otro plugin:** mantenimiento irregular y menos transparencia sobre qué se precachea; mismo riesgo de cachear HTML sensible.
- **`public/sw.js` estático con lista manual:** sencillo, pero las URLs con hash de `_next/static` cambian en cada build y una versión manual quedaría obsoleta o requeriría mantenimiento manual; el generador garantiza versión y precache correctos en cada `npm run build`.
- **Cachear el shell HTML de las páginas:** las páginas son dinámicas y contienen datos de atletas; cachearlas violaría privacidad y mostraría datos obsoletos o de otra sesión. Se descarta.

### 2. Manifest e iconos

Se elige un `public/manifest.webmanifest` estático enlazado desde `metadata.manifest = "/manifest.webmanifest"` en `src/app/layout.tsx`. Contenido previsto:

```json
{
  "name": "Throwers · Entrenamiento de lanzamientos",
  "short_name": "Throwers",
  "description": "Planificación y registro de lanzamientos, fuerza y estado físico.",
  "lang": "es",
  "dir": "ltr",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#08080a",
  "theme_color": "#08080a",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

`metadata.icons` declara los iconos 192/512 y `apple: "/icons/apple-touch-icon.png"` (180x180); `metadata.appleWebApp = { capable: true, title: "Throwers", statusBarStyle: "black-translucent" }` cubre iOS; `viewport.themeColor` se mantiene `#08080a` coherente con el fondo oscuro. Los PNG se generan con fondo oscuro y marca naranja existente, con zona segura amplia en el maskable; no se usan imágenes remotas.

Se descarta `src/app/manifest.ts` porque el manifest estático es verificable por el generador del service worker, se sirve como recurso público sin depender de una ruta dinámica de Next y mantiene el JSON explícito para revisión. (Si en el futuro se necesita generación tipada, el cambio es directo.)

### 3. Página offline estática

Se crea `public/offline.html` con HTML autocontenido, CSS inline acorde al modo oscuro (`#08080a`, tarjeta zinc, acento naranja), texto en español claro («Sin conexión» y explicación de que los datos se guardarán cuando vuelva la conexión, sin simular guardado) y un botón/enlace «Reintentar» que recarga la ruta. No usa JavaScript de aplicación ni chunks de Next, por lo que se renderiza completa sin red y sin errores de consola.

Se descarta crear una ruta Next `/offline` (`src/app/offline/page.tsx`) porque su HTML depende de chunks JS/CSS con hash, CSS global y del proxy de autenticación de #48; una página estática en `public/offline.html` es autocontenida, precacheable sin parsear el build y pública sin abrir una ruta de aplicación. El service worker la usa como fallback de navegación y como recurso cache-first.

### 4. Estrategia del service worker

`scripts/sw-template.js` implementa:

- **Instalación:** abre la caché `throwers-${version}`, ejecuta `cache.addAll(precache)` con la lista generada y llama `self.skipWaiting()`.
- **Activación:** elimina las cachés con prefijo `throwers-` que no correspondan a la versión actual, llama `self.clients.claim()` y queda lista para controlar pestañas abiertas. Al publicar una versión nueva, el navegador detecta el cambio de `/sw.js` (registro con `updateViaCache: "none"` y cabecera `no-cache`), activa el nuevo worker y borra la caché antigua; no se sirve indefinidamente una versión vieja.
- **Fetch:**
  - Solo responde a peticiones `GET` del mismo origen. Cualquier otro método (`POST`, `PUT`, `DELETE`, etc.) y cualquier petición con cabecera RSC/Next-Action/`next-router-prefetch` se deja pasar sin `respondWith` ni caché.
  - **Navegaciones** (`request.mode === "navigate"`): intenta `fetch(request)`; si la red falla (offline), devuelve `caches.match("/offline.html")`. Nunca guarda la respuesta de navegación en caché, sea `/`, `/athletes/...`, `/login` o un redirect de autenticación. Si el servidor responde un redirect o HTML, se devuelve tal cual sin almacenarlo.
  - **Estáticos permitidos:** solo si `pathname` empieza por `/_next/static/` o `/icons/`, o es exactamente `/manifest.webmanifest` u `/offline.html` (y no hay cabeceras RSC/Next-Action). Estrategia cache-first: intenta `caches.match`; si no está, `fetch`, guarda una copia solo si `response.ok` y misma origen, y devuelve. Los assets con hash de `.next/static` son inmutables por build; manifest/offline/iconos cambian con la versión de caché.
  - **Resto de peticiones** (HTML de datos, RSC, fetch de datos, `/login`, APIs futuras): network-only sin `respondWith` ni caché. Si la red falla, el error llega a la UI; no se almacena ni se sirve nada.
- No se usa IndexedDB, Background Sync ni cola de reintentos; ninguna mutación se intercepta o simula.

Caché esperada en DevTools: solo URLs de la allowlist (por ejemplo `/_next/static/...`, `/icons/*.png`, `/manifest.webmanifest`, `/offline.html`); nunca `/athletes/*`, URLs con `_rsc`, respuestas de acciones ni datos de atletas. Al cerrar sesión no hay datos de atletas que limpiar porque nunca entraron en caché; las cachés estáticas públicas son inocuas y se eliminan al cambiar de versión (o manualmente desde DevTools).

**Alternativas descartadas:**
- **Network-first con caché de respuestas HTML:** acelera navegación, pero puede filtrar datos autenticados o mostrar contenido obsoleto entre sesiones; se descarta.
- **Cache-first para todo lo same-origin:** cachearía RSC, fuga de datos y páginas protegidas; además impediría ver cambios. Se descarta.
- **Interceptar POST para “guardar y reintentar”:** simularía éxito o requeriría IndexedDB/Background Sync, fuera de alcance; se descarta.

### 5. Registro solo en producción

`src/components/pwa-register.tsx` es un componente cliente sin render visible que en `useEffect`:

- Comprueba `process.env.NODE_ENV === "production"`, `"serviceWorker" in navigator` y `window.isSecureContext` (HTTPS o localhost).
- Registra `/sw.js` con `{ scope: "/", updateViaCache: "none" }`.
- Escucha errores de registro solo para `console.warn` genéricos sin datos sensibles (o ignora si no procede) y no registra nada en desarrollo, evitando interferir con HMR/Turbopack.
- Opcionalmente fuerza `registration.update()` en `visibilitychange` cuando la pestaña vuelve a ser visible para detectar versiones nuevas antes; no recarga la página automáticamente para no interrumpir formularios.

Se monta en `src/app/layout.tsx` (sin bloquear SSR). `next.config.ts` añade cabecera `Cache-Control: no-cache, no-store, must-revalidate` para `/sw.js` (y `Service-Worker-Allowed: /` si se requiere); el archivo está en la raíz de `public/`, por lo que su ámbito por defecto ya es `/`.

### 6. Conectividad y bloqueo de mutaciones offline

Se añade un hook cliente `useOnlineStatus()` basado en `navigator.onLine` y eventos `online`/`offline`, con snapshot de servidor `true` para evitar desajustes de hidratación y actualización tras montaje.

- `OfflineGuard`/`NetworkStatus` montado una vez en `src/app/layout.tsx`:
  - Muestra un indicador no intrusivo (`role="status"`, `aria-live="polite"`) en la cabecera o banda superior: al perder conexión «Sin conexión · Los cambios no se guardan»; al recuperarla muestra brevemente «Conexión restaurada» y luego desaparece.
  - Sincroniza `document.documentElement.dataset.offline` para que CSS reduzca la opacidad/`pointer-events` de botones de guardado y muestre el aviso.
  - Instala un listener global de `submit` en fase de captura: si `!navigator.onLine`, llama `event.preventDefault()` y anuncia mediante la región de estado que no se puede guardar sin conexión. Cubre todos los formularios SSR existentes (`createAthlete`, `markSessionCompleted`, `deleteSession`, `saveReadiness`, `addNiggle`, `resolveNiggle`, `saveMaxes`) sin convertirlos en cliente ni rediseñarlos.
- Componentes cliente que invocan Server Actions directamente (`workout-builder.tsx` en creación, `session-form.tsx` en edición y el formulario de `/login`) usan `useOnlineStatus()` para deshabilitar el botón de guardar y mostrar un aviso inline; antes de invocar la acción comprueban `navigator.onLine` y, si es `false`, devuelven `{ error: "Sin conexión. No se han guardado los cambios." }` sin llamar a la acción. Si la petición falla por red a mitad de envío, el `catch` existente muestra el error comprensible y nunca encola ni simula éxito. El listener global también impide enviar el formulario de logout offline; no se simula cierre de sesión.
- No se escribe en IndexedDB/localStorage ni se registra Background Sync.

**Alternativas descartadas:**
- **Un componente offline por formulario:** multiplica cambios en todas las páginas y deja fuera formularios futuros; el listener global + hook en componentes cliente cubre todos los casos con menos código.
- **Deshabilitar botones solo con CSS:** no impide Enter/teclado ni envíos programáticos; el listener de captura y las comprobaciones en componentes cliente son necesarios.
- **Mostrar banner fijo grande o modal:** intrusivo y molesto en móvil; se usa banda/indicador discreto y un aviso en la acción de guardado.

### 7. Coordinación con autenticación (#48) y despliegue (#43/#54)

- El proxy de #48 (`src/proxy.ts`) ya protege las rutas de datos; #52 no altera esa protección. Los recursos de la PWA (`/manifest.webmanifest`, `/sw.js`, `/icons/*.png`, `/offline.html`) son estáticos, no contienen datos de atletas y deben quedar accesibles sin sesión para que la instalación y el cacheo funcionen también en la pantalla de login y con la sesión caducada. `/sw.js` y los iconos ya están excluidos del matcher por su extensión; hay que añadir explícitamente `manifest.webmanifest` y `offline.html` (o rutas exactas `/manifest.webmanifest` y `/offline.html`) al matcher de `src/proxy.ts` sin abrir ninguna ruta de aplicación. Verificar que `/`, `/athletes/...` y `/login` mantienen su comportamiento actual.
- `/login`, `/logout` y todas las navegaciones autenticadas son network-only; no se cachean. Al cerrar sesión no queda información de atletas en Cache Storage porque nunca se almacenó; el siguiente acceso sin red muestra `/offline.html`, no una página autenticada.
- Service workers y cookies `Secure` requieren HTTPS o `localhost`; en producción lo aporta el proxy inverso/TLS de #43/#54, ya implementados. En desarrollo no se registra el service worker.
- El `Dockerfile` de #54 debe recibir `COPY scripts ./scripts` en la etapa `builder` para que el build genere `public/sw.js`; no se requieren cambios en la etapa `runner`, que ya copia `/app/public`.
- No se importa `better-sqlite3` ni código de servidor en el service worker, el generador ni componentes cliente.

### 8. Documentación y verificación

`README.md` añade una sección PWA con: manifest/instalación, registro solo en producción, qué se precachea y qué nunca se cachea, comportamiento offline y bloqueo de formularios, actualización de versión/caché y limpieza manual (DevTools → Application → Storage → Clear site data; o en consola `navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister()))` y borrar claves de `caches`), y verificación en `npm run build && npm start`.

Verificación reproducible:

1. `npm run check` (genera `public/sw.js`; comprobar que queda ignorado por git), `npm run openspec:validate` y `./scripts/post-edit-hook.sh`.
2. `npm run build && npm start` con las variables de auth de #48. Sin cookie, `curl -I` a `/manifest.webmanifest`, `/offline.html`, `/sw.js` y `/icons/icon-192.png` devuelve 200 sin redirección a `/login`, mientras `/` y `/athletes/1` siguen redirigiendo a `/login`. En DevTools → Application: manifest válido con nombre, iconos 192/512/maskable, `start_url`, `scope`, `display: standalone`; iconos sirviéndose 200; service worker activo con scope `/`.
3. Lighthouse/DevTools confirma manifest/instalabilidad; en móvil/emulador se puede instalar o añadir a inicio; iOS muestra `apple-touch-icon` y `appleWebApp`.
4. Online: login/logout y navegación normal funcionan; Cache Storage solo contiene URLs de la allowlist (ninguna `/athletes/*`, `/login`, RSC o respuesta de acción). Navegar por varias páginas no añade HTML a la caché.
5. Offline: activar `Offline` en DevTools y navegar a una ruta no cacheada (por ejemplo `/athletes/1`) → se muestra `offline.html` en español, estilizada y sin errores de red no controlados en consola. El indicador muestra «Sin conexión»; los formularios no envían y muestran el aviso; el botón de guardar del builder, del formulario de edición y el login se deshabilita; no se encola ninguna petición. Volver online → indicador de conexión restaurada y las acciones vuelven a funcionar.
6. Actualización: con un build nuevo (versión/hash distinto), al recargar se activa el nuevo worker, aparece una caché `throwers-<nueva>` y se eliminan las anteriores; `/sw.js` responde con `Cache-Control: no-cache`.
7. Tras logout (con #48) y sin conexión, cualquier navegación muestra la página offline, nunca datos de atletas cacheados; al volver online el login funciona normal.
8. En la imagen Docker de #54: `docker build` termina y `public/sw.js` existe en el contenedor (`docker run --rm --entrypoint ls <imagen> /app/public/sw.js`); el endpoint `/login` del HEALTHCHECK sigue respondiendo.

## Risks / Trade-offs

- **Caché de datos sensibles por error en el service worker** → allowlist positiva mínima (solo `/_next/static/`, `/icons/`, manifest y offline), navegaciones network-only nunca cacheadas, sin interceptar POST/RSC y verificación explícita de Cache Storage en DevTools. Las pruebas de #52 deben incluir navegación autenticada y logout.
- **Service worker antiguo sirviendo assets obsoletos** → versión derivada del build inyectada en `public/sw.js`, cabecera `no-cache`, `updateViaCache: "none"`, `skipWaiting`/`clients.claim` y limpieza de cachés antiguas en `activate`; se documenta limpieza manual en README.
- **`cache.addAll` falla si un recurso precacheado no existe** → el generador verifica los archivos de `public/` y los assets escaneados antes de escribir `sw.js` y falla el build; la lista estable es pequeña y conocida.
- **`public/sw.js` generado no se sirve en `next start` o en la imagen** → el script se ejecuta dentro de `npm run build` antes de `npm start` y del empaquetado; el `Dockerfile` copia `scripts/` en `builder` y `runner` copia `/app/public` del builder; se verifica con `npm run build && npm start` y con un `docker build` de prueba. El archivo está ignorado por git.
- **HMR/desarrollo roto por caché** → registro condicionado a `NODE_ENV === "production"` y `isSecureContext`; en desarrollo no hay service worker activo (si quedara uno de una prueba manual, README explica cómo desregistrarlo).
- **Página offline sin estilos o con errores si depende de Next** → `public/offline.html` autocontenida con CSS inline y sin JS de app; el SW la precachea y la devuelve como fallback.
- **Mutaciones offline simuladas o encoladas** → listener de captura bloquea submits sin conexión, componentes cliente comprueban `navigator.onLine`, no se usa Background Sync/IndexedDB y los errores de red se muestran al usuario; nunca se afirma éxito.
- **Falsos positivos/negativos de `navigator.onLine`** → el indicador es una ayuda UX; el service worker decide el fallback por fallo real de `fetch` y las acciones fallan de forma controlada si la red cae a mitad de envío.
- **Recursos PWA bloqueados por `src/proxy.ts`** → ampliar su matcher para `/manifest.webmanifest` y `/offline.html` (sw e iconos ya quedan excluidos por extensión), sin abrir rutas de aplicación; verificación explícita sin sesión y comprobación de que `/` y `/athletes/*` siguen redirigiendo a `/login`.
- **Service worker requiere HTTPS** → en producción depende del TLS ya aportado por #43/#54; en local funciona en `localhost`. Si se accede por HTTP a una IP en producción, el registro no ocurre y no se cachea nada (comportamiento seguro).
- **Build de la imagen Docker roto por el nuevo script** → añadir `COPY scripts ./scripts` a la etapa `builder` del `Dockerfile` y verificar el `docker build` y la presencia de `/app/public/sw.js` en la imagen.
- **Peso de precachear todos los assets `_next/static`** → la app es pequeña y los assets tienen hash inmutable; si el build crece, el generador puede filtrar por tipo/extensión o excluir `.map`; se documenta el criterio en el script.
- **iOS con limitaciones PWA** → se cubren `appleWebApp`, `apple-touch-icon`, manifest y colores; no se promete instalación automática ni funciones no soportadas por Safari fuera de alcance.
- **Olvido de limpiar caché en pruebas locales** → README documenta comandos y DevTools; cada build cambia la versión de caché y la activación limpia versiones antiguas automáticamente.
