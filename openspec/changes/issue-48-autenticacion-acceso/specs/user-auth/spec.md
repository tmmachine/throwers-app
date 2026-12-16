# Spec Delta

## Purpose

Proteger el acceso a la aplicación de planificación de entrenamientos mediante credenciales de entorno y sesión cifrada, asegurando que solo personal autorizado pueda visualizar datos o ejecutar operaciones.

## ADDED Requirements

### Requirement: Autenticación mediante credenciales de entorno
El sistema SHALL requerir credenciales de acceso configuradas mediante variables de entorno del servidor (`AUTH_USERNAME` y un hash o clave de acceso segura) y fallar al arrancar o rechazar el login si no están configuradas correctamente en producción.

#### Scenario: Login exitoso con credenciales correctas
- **WHEN** el usuario introduce el usuario y contraseña correctos en la página de login
- **THEN** el sistema valida las credenciales, establece una cookie de sesión firmada y HttpOnly, y redirige a la página principal de la aplicación.

#### Scenario: Login fallido con credenciales incorrectas
- **WHEN** el usuario introduce credenciales incorrectas
- **THEN** el sistema rechaza el acceso, muestra un mensaje genérico sin revelar detalles internos y aplica un retardo o bloqueo temporal para mitigar ataques de fuerza bruta.

### Requirement: Protección de rutas y Server Actions
El sistema SHALL interceptar todas las peticiones a páginas protegidas y Server Actions mediante un middleware de seguridad y guards en servidor, denegando el acceso a usuarios no autenticados.

#### Scenario: Acceso sin sesión a página protegida
- **WHEN** un usuario no autenticado intenta acceder a cualquier ruta protegida (como la vista de atletas o sesiones)
- **THEN** el sistema redirige automáticamente a la página de login.

#### Scenario: Invocación sin sesión de Server Action
- **WHEN** se invoca una Server Action de modificación o consulta de datos sin una sesión válida
- **THEN** el sistema rechaza la ejecución devolviendo un error de no autorizado (401 / error controlado).

### Requirement: Cierre de sesión (Logout)
El sistema SHALL permitir al usuario finalizar su sesión activa invalidando la cookie de sesión.

#### Scenario: Ejecución de logout
- **WHEN** el usuario pulsa el botón de cerrar sesión
- **THEN** el sistema elimina la cookie de sesión y redirige al usuario a la página de login.
