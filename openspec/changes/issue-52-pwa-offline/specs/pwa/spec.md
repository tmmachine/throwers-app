# Spec Delta

## Purpose

Definir la capacidad PWA de throwers-app: manifest e instalabilidad, iconos y metadatos móviles, service worker de producción versionado con página offline estática, exclusión estricta de datos sensibles y mutaciones, indicador de conectividad y bloqueo de guardado sin conexión.

## ADDED Requirements

### Requirement: Manifest e instalabilidad

La aplicación SHALL servir `manifest.webmanifest` válido y enlazado desde los metadatos de Next.js con `name`, `short_name`, `description`, `lang: "es"`, `start_url`, `scope`, `display: "standalone"`, colores oscuros coherentes y iconos PNG 192x192, 512x512 y 512x512 maskable.

#### Scenario: Manifest y enlace en metadatos
- **WHEN** el navegador solicita `/manifest.webmanifest` y revisa el HTML de la aplicación
- **THEN** recibe JSON válido y el enlace `<link rel="manifest">` correspondiente a los metadatos de Next.js

#### Scenario: Instalación en Android y escritorio
- **WHEN** se abre la aplicación en Chrome o Edge compatibles y se comprueban los requisitos de instalación
- **THEN** el manifest y los iconos 192, 512 y maskable son válidos y la aplicación es instalable

#### Scenario: Instalación en iOS
- **WHEN** se abre la aplicación en Safari iOS y se usa Añadir a pantalla de inicio
- **THEN** se dispone de `apple-touch-icon`, `appleWebApp` con título y estado capaces y se abre en modo standalone con el tema oscuro

### Requirement: Registro de service worker sólo en producción

La aplicación SHALL registrar `/sw.js` con ámbito raíz únicamente en producción y en contexto seguro, sin registrarlo en desarrollo ni interferir con HMR. El archivo MUST servirse con cabeceras que permitan detectar actualizaciones.

#### Scenario: Desarrollo sin service worker
- **WHEN** se ejecuta `npm run dev` y se abre la aplicación
- **THEN** no se registra ningún service worker ni se interceptan peticiones, y HMR sigue funcionando

#### Scenario: Producción con service worker activo
- **WHEN** se ejecuta `npm run build && npm start` sobre HTTPS o localhost y se abre la aplicación
- **THEN** se registra `/sw.js` con scope `/`, `updateViaCache` desactivado y la respuesta de `/sw.js` no queda cacheada de forma prolongada

### Requirement: Precaché y página offline propia

El service worker SHALL precachear en instalación los recursos estáticos mínimos, el manifest, los iconos y `public/offline.html`, y SHALL servir esa página como fallback cuando falle una navegación sin conexión. La página offline MUST ser estática, autocontenida, en español, con tema oscuro y sin datos de atletas.

#### Scenario: Navegación offline no cacheada
- **WHEN** el usuario está sin conexión y navega a una ruta no cacheada como `/athletes/1`
- **THEN** el service worker responde con la página offline en español, completamente estilizada, y no aparecen errores de red no controlados

#### Scenario: Recursos estáticos precacheados
- **WHEN** el usuario está sin conexión después de una primera carga correcta
- **THEN** los iconos, el manifest, la página offline y los assets estáticos precacheados se sirven desde la caché sin requerir red

#### Scenario: Generación de precache en build
- **WHEN** se ejecuta `npm run build`
- **THEN** se genera `public/sw.js` con la lista de precache y una versión derivada del build, y el archivo generado permanece ignorado por git

### Requirement: Exclusión de datos sensibles y mutaciones

El service worker SHALL cachear únicamente recursos estáticos públicos permitidos. MUST NOT cachear navegaciones HTML, páginas autenticadas, respuestas RSC, datos de atletas, respuestas de Server Actions ni peticiones no GET. Las mutaciones sin conexión MUST NOT encolarse ni simular éxito.

#### Scenario: Navegación autenticada sin caché
- **WHEN** un usuario autenticado navega por `/`, `/athletes/1` y otras páginas protegidas y se inspecciona Cache Storage
- **THEN** no existe ninguna entrada de HTML, RSC, datos de atletas, sesión o respuesta de acción; solo recursos estáticos públicos permitidos

#### Scenario: Intento de mutación sin conexión
- **WHEN** el usuario intenta guardar un formulario o invocar una Server Action sin conexión
- **THEN** la acción no se ejecuta, no se encola ninguna petición, no se muestra un éxito falso y se indica un error comprensible de falta de conexión

#### Scenario: Logout sin datos residuales
- **WHEN** el usuario cierra sesión (con #48) y después se queda sin conexión
- **THEN** cualquier navegación muestra la página offline y nunca una página protegida ni datos de atletas desde caché

### Requirement: Indicador de conectividad y bloqueo de guardado

La interfaz SHALL mostrar un indicador no intrusivo y accesible al perder o recuperar la conexión, y SHALL advertir o impedir el envío de formularios y acciones de guardado mientras no haya conexión.

#### Scenario: Pérdida de conexión
- **WHEN** el dispositivo pierde la conexión durante el uso de la aplicación
- **THEN** aparece un indicador de estado sin conexión y los formularios de guardado no se envían, mostrando un aviso comprensible

#### Scenario: Recuperación de conexión
- **WHEN** el dispositivo recupera la conexión
- **THEN** el indicador se actualiza o desaparece y los formularios y acciones de guardado vuelven a estar disponibles sin recargar obligatoriamente la aplicación

### Requirement: Actualización y versionado de caché

Las cachés del service worker SHALL estar versionadas por build y el service worker MUST activar la versión nueva y eliminar las cachés antiguas al publicar una nueva versión, sin servir indefinidamente una versión vieja. La limpieza manual de cachés SHALL documentarse.

#### Scenario: Publicación de nueva versión
- **WHEN** se despliega un build con versión o contenido estático distinto y el usuario recarga la aplicación
- **THEN** el navegador detecta el nuevo `/sw.js`, activa la nueva versión, crea la caché nueva y elimina las cachés antiguas de versiones previas

#### Scenario: Limpieza documentada
- **WHEN** se consulta `README.md`
- **THEN** se explica cómo actualizar el service worker y cómo limpiar las cachés o desregistrarlo manualmente desde DevTools o consola

### Requirement: Coordinación con autenticación y recursos públicos

Los recursos públicos de la PWA (`manifest.webmanifest`, `sw.js`, iconos y `offline.html`) SHALL ser accesibles sin sesión y MUST NOT contener datos de atletas. La PWA MUST NOT interferir con el login, logout ni la protección de rutas de #48.

#### Scenario: Recursos PWA sin sesión
- **WHEN** un cliente sin sesión solicita el manifest, el service worker, los iconos o la página offline
- **THEN** los recibe correctamente y ninguno incluye datos de atletas ni requiere autenticación

#### Scenario: Login y logout normales
- **WHEN** el usuario inicia o cierra sesión con la PWA instalada o activa
- **THEN** el flujo de autenticación funciona con normalidad y las páginas protegidas siguen sin cachearse

### Requirement: Verificación reproducible en producción

El change SHALL documentar una verificación reproducible con `npm run build && npm start`, DevTools/Lighthouse, pruebas online, offline y reconexión, inspección de cachés y actualización de versión, además de `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh`.

#### Scenario: Prueba completa online/offline/reconexión
- **WHEN** se sigue el procedimiento documentado en el README con el build de producción
- **THEN** se confirma manifest e instalabilidad, ausencia de datos sensibles en caché, página offline correcta sin errores de consola, bloqueo de mutaciones sin conexión, recuperación al reconectar y limpieza de cachés antiguas tras un build nuevo

#### Scenario: Comprobaciones del repositorio
- **WHEN** se ejecutan `npm run check`, `npm run openspec:validate` y `./scripts/post-edit-hook.sh`
- **THEN** todos terminan correctamente sin errores de lint, tipos, build ni OpenSpec
