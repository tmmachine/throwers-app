# user-auth Specification

## Purpose

Definir la autenticación de acceso a throwers-app mediante credenciales configuradas por variables de entorno, cookie de sesión firmada, página de login/logout, protección de todas las rutas y Server Actions, mitigación básica de fuerza bruta y documentación de configuración.

## Requirements

### Requirement: Credenciales configuradas por variables de entorno

El sistema SHALL requerir `AUTH_USERNAME`, `AUTH_PASSWORD_HASH` y `AUTH_SECRET` para autenticar. El hash SHALL usar `scrypt` con sal y el secreto SHALL firmar la sesión. El sistema MUST NOT usar credenciales por defecto ni almacenar usuarios, contraseñas o secretos en el repositorio o en SQLite.

#### Scenario: Configuración válida
- **WHEN** las tres variables están definidas con un usuario no vacío, un hash `scrypt` válido y un secreto de al menos 32 caracteres
- **THEN** el sistema permite iniciar sesión con las credenciales correspondientes

#### Scenario: Configuración ausente o inválida en producción
- **WHEN** falta una variable o el hash/secreto no cumple el formato en producción
- **THEN** el sistema falla cerrado, no emite cookies, no permite leer ni modificar datos y responde con un error controlado sin revelar secretos

#### Scenario: Build sin secretos
- **WHEN** se ejecuta `npm run build` en CI sin variables de autenticación definidas
- **THEN** el build termina correctamente porque la validación de secretos ocurre en tiempo de petición y no en tiempo de importación

#### Scenario: Sin secretos en el repositorio
- **WHEN** se revisa el repositorio y el historial del diff
- **THEN** no aparecen contraseñas reales, hashes reales, `AUTH_SECRET` reales ni archivos `.env`

### Requirement: Cookie de sesión firmada y atributos de seguridad

El inicio de sesión SHALL emitir una cookie de sesión firmada en servidor con HMAC-SHA256 y caducidad absoluta de 12 horas. La cookie MUST ser `HttpOnly`, `SameSite=Lax`, `Path=/` y `Secure` en producción. El servidor MUST rechazar cookies manipuladas, caducadas o con usuario distinto al configurado.

#### Scenario: Emisión de cookie tras login correcto
- **WHEN** el usuario se autentica con credenciales válidas en producción
- **THEN** la respuesta establece la cookie de sesión con `HttpOnly`, `SameSite=Lax`, `Secure`, `Path=/` y caducidad de 12 horas

#### Scenario: Cookie manipulada o caducada
- **WHEN** un cliente envía una cookie con firma alterada, payload modificado o fecha de expiración pasada
- **THEN** el servidor considera la sesión inexistente y deniega el acceso sin escribir datos

#### Scenario: Rotación de secreto
- **WHEN** se cambia `AUTH_SECRET` en el entorno
- **THEN** las cookies emitidas con el secreto anterior dejan de ser válidas y el acceso requiere un nuevo login

### Requirement: Página de login y acción de inicio de sesión

El sistema SHALL ofrecer una página `/login` usable en móvil y coherente con el tema oscuro, con formulario accesible y Server Action de login. Un login correcto SHALL redirigir a `/`. Un login fallido MUST devolver un mensaje genérico sin revelar si el usuario existe ni detalles internos.

#### Scenario: Login correcto
- **WHEN** el usuario envía usuario y contraseña correctos en `/login`
- **THEN** el sistema verifica las credenciales, establece la cookie de sesión y redirige a `/` sin abrir redirecciones a URLs externas

#### Scenario: Credenciales incorrectas
- **WHEN** el usuario envía un usuario inexistente o una contraseña incorrecta
- **THEN** el sistema muestra el mismo mensaje genérico, no establece cookie y no registra la contraseña en logs

#### Scenario: Formulario accesible
- **WHEN** se inspecciona el formulario de login
- **THEN** los campos tienen etiquetas asociadas, atributos de autocompletado de credenciales y el botón se deshabilita mientras se procesa la acción

### Requirement: Cierre de sesión

El sistema SHALL exponer una Server Action de logout que elimina la cookie de sesión y redirige a `/login`. El logout MUST invocarse por POST y MUST ser idempotente.

#### Scenario: Logout con sesión activa
- **WHEN** un usuario autenticado pulsa «Salir»
- **THEN** la cookie de sesión se elimina, se redirige a `/login` y las peticiones posteriores a rutas protegidas vuelven a ser denegadas

#### Scenario: Logout sin sesión
- **WHEN** se invoca la acción de logout sin cookie válida
- **THEN** el sistema limpia cualquier cookie de sesión y redirige a `/login` sin revelar datos

### Requirement: Protección de rutas de página

El sistema SHALL exigir sesión válida en todas las páginas de la aplicación: `/`, `/athletes/[athleteId]`, `/athletes/[athleteId]/maxes`, `/athletes/[athleteId]/sessions/new` y `/athletes/[athleteId]/sessions/[sessionId]`. Sin sesión, una petición de página MUST redirigir a `/login` o responder 401 sin datos de atletas; cada página MUST comprobar la sesión antes de consultar la base de datos.

#### Scenario: Acceso sin sesión a ruta protegida
- **WHEN** un cliente sin cookie válida solicita `/` o la ficha de un atleta
- **THEN** el proxy responde con redirección a `/login` y la respuesta no contiene datos de atletas ni ejecuta consultas de la página

#### Scenario: Acceso con sesión válida
- **WHEN** un cliente con cookie de sesión válida solicita las rutas de la aplicación
- **THEN** las páginas se renderizan con normalidad y conservan sus URLs y comportamiento

#### Scenario: Navegación cliente y petición RSC
- **WHEN** un cliente sin sesión solicita una navegación RSC o un recurso de datos de una página protegida
- **THEN** la petición se rechaza o redirige al login y no devuelve contenido de la página protegida

### Requirement: Protección de Server Actions

Todas las Server Actions que leen o modifican datos SHALL exigir una sesión válida antes de validar la entrada o acceder a SQLite. Esto incluye `createAthlete`, `createSession`, `markSessionCompleted`, `deleteSession`, `saveReadiness`, `addNiggle`, `resolveNiggle` y `saveMaxes`. Sin sesión, la acción MUST rechazarse con error controlado o redirección al login, sin leer ni escribir datos. `login` y `logout` quedan fuera de esta exigencia de sesión previa.

#### Scenario: Invocación directa sin sesión de una Server Action
- **WHEN** un cliente sin cookie válida invoca directamente `createAthlete`, `createSession`, `deleteSession` o cualquier otra acción de datos
- **THEN** la acción se rechaza antes de tocar la base de datos y no se crea, modifica ni elimina ningún registro

#### Scenario: Acción de formulario sin sesión
- **WHEN** se envía un formulario existente sin sesión válida
- **THEN** la acción redirige a `/login` o devuelve error controlado sin modificar datos

#### Scenario: Acción tipada sin sesión
- **WHEN** se invoca `createSession` con datos válidos pero sin sesión
- **THEN** devuelve un error controlado de sesión no válida y no escribe en la base de datos

#### Scenario: Acción con sesión válida
- **WHEN** se invoca cualquier acción de datos con una sesión válida
- **THEN** la acción mantiene su comportamiento funcional anterior

### Requirement: Recursos públicos mínimos y login accesible

El sistema SHALL permitir el acceso sin autenticación únicamente a `/login` y a los recursos estáticos necesarios para la interfaz. La página de login y los recursos estáticos MUST NOT contener datos de atletas ni información de sesiones.

#### Scenario: Acceso a la página de login
- **WHEN** un cliente sin sesión solicita `/login`
- **THEN** recibe la página de login sin redirección y sin datos de atletas

#### Scenario: Acceso a recursos estáticos
- **WHEN** un cliente sin sesión solicita los archivos estáticos de la aplicación o de `public/`
- **THEN** los recursos se sirven correctamente sin exigir sesión

#### Scenario: Ruta desconocida sin sesión
- **WHEN** un cliente sin sesión solicita una ruta de la aplicación que no es `/login` ni un recurso estático público
- **THEN** no accede a contenido protegido y se le redirige al login o se le deniega el acceso

### Requirement: Mitigación de fuerza bruta en el login

El sistema SHALL limitar los intentos fallidos de login por IP con bloqueo temporal y retardo progresivo acotado, y MUST usar mensajes genéricos que no revelen si el usuario existe. Los intentos exitosos SHALL limpiar el contador de la IP.

#### Scenario: Bloqueo tras intentos fallidos
- **WHEN** una IP acumula 5 intentos fallidos en una ventana de 15 minutos
- **THEN** nuevos intentos desde esa IP se rechazan temporalmente durante 15 minutos incluso con credenciales correctas, sin ejecutar derivación de contraseña ni emitir cookie

#### Scenario: Retardo progresivo
- **WHEN** se producen intentos fallidos consecutivos antes del bloqueo
- **THEN** la respuesta aplica un retardo creciente acotado y no revela si el usuario existe

#### Scenario: Login correcto limpia el contador
- **WHEN** un usuario inicia sesión correctamente desde una IP con intentos fallidos previos por debajo del umbral
- **THEN** el contador de esa IP se reinicia

### Requirement: Documentación de variables y operación

El repositorio SHALL documentar las variables `AUTH_USERNAME`, `AUTH_PASSWORD_HASH` y `AUTH_SECRET` en `.env.example` y `README.md`, incluyendo la generación del hash con `npm run auth:hash` y del secreto. La documentación MUST indicar el fallo cerrado, la dependencia de HTTPS para la cookie `Secure` y las limitaciones de sesión sin revocación y rate limit en memoria.

#### Scenario: Configuración documentada
- **WHEN** se revisa `.env.example` y `README.md`
- **THEN** aparecen las tres variables con placeholders sin secretos reales, el comando de generación del hash y las instrucciones de generación del secreto

#### Scenario: Archivo de entorno ignorado
- **WHEN** se revisa `.gitignore` y el estado de git
- **THEN** `.env` y `.env.local` permanecen ignorados y ningún secreto real se incluye en el change

### Requirement: Compatibilidad sin migración ni dependencias nuevas

La implementación SHALL usar `node:crypto` y las dependencias existentes, y MUST NOT requerir migraciones de SQLite ni cambios de esquema. Las URLs, formularios y datos existentes MUST seguir siendo compatibles tras autenticarse.

#### Scenario: Arranque sobre base existente
- **WHEN** se aplica el cambio sobre una base existente con atletas, sesiones y marcas
- **THEN** no se requiere migración, los datos permanecen intactos y son accesibles tras login

### Requirement: Verificación reproducible

El change SHALL documentar y permitir una verificación reproducible de la protección: sin sesión no se abre la ficha de un atleta ni se ejecutan Server Actions; tras login se accede con normalidad; tras logout se deniega de nuevo. La verificación MUST incluir `npm run check`, `openspec validate --all --strict` y `./scripts/post-edit-hook.sh`.

#### Scenario: Flujo completo de acceso
- **WHEN** se sigue el procedimiento del README con una base preparada y variables de entorno válidas
- **THEN** las peticiones sin cookie redirigen a `/login` o devuelven 401/503 sin datos, el login correcto permite abrir las rutas y ejecutar acciones, y el logout vuelve a denegar el acceso

#### Scenario: Rechazo de acción directa sin sesión
- **WHEN** se intenta invocar una Server Action de modificación sin cookie válida y se comprueba la base de datos después
- **THEN** la acción devuelve error o redirección controlada y la base permanece exactamente igual

#### Scenario: Comprobaciones del repositorio
- **WHEN** se ejecutan `npm run check`, `openspec validate --all --strict` y `./scripts/post-edit-hook.sh`
- **THEN** todos terminan correctamente sin errores de lint, TypeScript, build u OpenSpec
