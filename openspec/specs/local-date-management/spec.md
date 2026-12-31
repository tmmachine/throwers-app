# local-date-management Specification

## Purpose

Definir el cálculo de fechas y semanas en una zona horaria configurable y la validación en servidor de fechas ISO, para que los formularios y resúmenes usen el día civil correcto.

## Requirements

### Requirement: Zona horaria configurable y validada
El sistema SHALL obtener la zona horaria de la variable de entorno `APP_TIMEZONE` en tiempo de ejecución. Si está vacía o no es una zona IANA válida para `Intl`, SHALL usar `Europe/Madrid` sin lanzar errores ni interrumpir la petición.

#### Scenario: Valor válido
- **WHEN** `APP_TIMEZONE` contiene una zona IANA válida como `Europe/Madrid` o `America/Argentina/Buenos_Aires`
- **THEN** los cálculos de fecha y semana usan esa zona

#### Scenario: Valor vacío o inválido
- **WHEN** `APP_TIMEZONE` no está definida, está vacía o contiene un valor como `Madrid/NoExiste`
- **THEN** el sistema usa `Europe/Madrid` y las páginas siguen respondiendo sin errores

### Requirement: Cálculo de la fecha local actual
`todayISO()` SHALL devolver la fecha del calendario local en la zona configurada en formato `YYYY-MM-DD`, obteniendo año, mes y día con `Intl.DateTimeFormat` y sin usar la fecha UTC del servidor.

#### Scenario: Madrugada en Madrid
- **WHEN** la hora UTC es el día anterior a las 00:30 y en `Europe/Madrid` ya es el día siguiente
- **THEN** `todayISO()` devuelve el día local siguiente, no el día UTC

#### Scenario: Formularios y servidor comparten fecha
- **WHEN** una página dinámica de sesión, marcas o check-in solicita la fecha por defecto
- **THEN** la fecha propuesta coincide con `todayISO()` en la zona configurada

### Requirement: Cálculo del lunes de la semana
`startOfWeekISO(dateISO?)` SHALL devolver el lunes de la semana de la fecha indicada o, si se omite, el lunes de la semana de `todayISO()`. El cálculo SHALL usar aritmética de calendario independiente de la zona horaria del servidor.

#### Scenario: Lunes desde cualquier día
- **WHEN** se llama a `startOfWeekISO("2026-12-18")` (viernes)
- **THEN** devuelve `2026-12-14` (lunes)

#### Scenario: Lunes y domingo
- **WHEN** se llama a `startOfWeekISO` con un lunes o un domingo
- **THEN** devuelve respectivamente ese lunes o el lunes anterior de la misma semana

#### Scenario: Fecha por defecto
- **WHEN** se llama a `startOfWeekISO()` sin argumentos
- **THEN** devuelve el lunes de la semana de la fecha local calculada por `todayISO()`

### Requirement: Validación de fechas ISO en servidor
El sistema SHALL validar que una fecha ISO tiene formato `YYYY-MM-DD` y corresponde a un día de calendario existente. Las fechas inválidas MUST rechazarse de forma controlada en el servidor sin guardar datos ni lanzar errores 500.

#### Scenario: Fecha inexistente en sesión
- **WHEN** se envía una sesión con fecha `2026-02-31`
- **THEN** la validación de la sesión falla y no se crea la sesión

#### Scenario: Fecha inválida en check-in o marcas
- **WHEN** una Server Action recibe un campo de fecha no vacío que no supera `isValidISODate`
- **THEN** la acción termina sin insertar ni actualizar registros

#### Scenario: Campo vacío usa el fallback
- **WHEN** una Server Action recibe un campo de fecha vacío
- **THEN** se aplica el comportamiento existente de usar hoy o `null` según el campo

### Requirement: Documentación de la zona horaria
La documentación del repositorio SHALL describir `APP_TIMEZONE`, su valor por defecto `Europe/Madrid`, la validación con fallback y que las fechas de los formularios se calculan en servidor.

#### Scenario: Consulta de configuración
- **WHEN** un mantenedor consulta `.env.example` o `README.md`
- **THEN** encuentra `APP_TIMEZONE`, su valor por defecto y el comportamiento ante un valor inválido
