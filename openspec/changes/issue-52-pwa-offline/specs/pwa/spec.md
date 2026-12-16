# Spec Delta

## Purpose

Proporciona capacidad de Progressive Web App (PWA) instalable con experiencia offline básica, permitiendo a los usuarios instalar la aplicación y acceder de manera fiable al shell estático y página de aviso cuando no hay conexión a internet.

## ADDED Requirements

### Requirement: Manifiesto PWA e Instalabilidad
El sistema SHALL incluir un archivo `manifest.webmanifest` válido enlazado desde la cabecera de la aplicación, conteniendo `name`, `short_name`, `description`, `lang: "es"`, `start_url`, `scope`, `display: "standalone"`, colores de tema y fondo oscuros coherentes, e iconos PNG de 192x192 y 512x512 (incluyendo variantes maskable).

#### Scenario: Carga correcta del manifiesto e iconos
- **WHEN** el navegador inspecciona los metadatos de la aplicación
- **THEN** reconoce el manifest web, los iconos de alta resolución y permite la instalación de la PWA en dispositivos compatibles

### Requirement: Registro de Service Worker y Shell Offline
El sistema SHALL registrar un Service Worker en entornos de producción que precachee el shell estático de la aplicación, recursos críticos e iconos, y sirva una página de fallback offline cuando una navegación falle por falta de conectividad.

#### Scenario: Visualización de la página offline ante pérdida de red
- **WHEN** el usuario intenta navegar a una ruta no cacheada sin conexión a internet
- **THEN** el service worker intercepta la petición y muestra la página de fallback offline con un mensaje claro en español

### Requirement: Protección de Datos Sensibles y Exclusión de Mutaciones
El Service Worker SHALL excluir de la caché cualquier recurso dinámico, respuestas de Server Actions, peticiones POST/PUT/DELETE y datos personales de atletas o sesiones autenticadas.

#### Scenario: Intento de mutación o carga de datos offline
- **WHEN** el usuario realiza una acción de escritura o solicita datos de atletas sin conexión
- **THEN** el sistema no almacena ni simula éxito en caché y muestra un aviso de error comprensible en la interfaz

### Requirement: Indicador de Estado de Conectividad
La interfaz de usuario SHALL mostrar un indicador visual no intrusivo cuando se pierda o recupere la conexión a la red.

#### Scenario: Pérdida de conexión en la pista
- **WHEN** el dispositivo pierde la conexión a internet durante el uso de la aplicación
- **THEN** aparece un indicador visual advirtiendo el estado offline y deshabilitando temporalmente el envío de formularios de guardado
