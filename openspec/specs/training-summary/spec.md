# training-summary Specification

## Purpose

Definir el comportamiento del resumen semanal de entrenamiento de un atleta: rango cerrado de lunes a domingo, volumen calculado solo con sesiones completadas, contadores que excluyen canceladas y medias de check-in acotadas a la semana.

## Requirements

### Requirement: Rango semanal cerrado
El resumen semanal SHALL calcular todas sus métricas con el rango cerrado `weekStart <= date <= weekEnd`, donde `weekEnd` es el domingo de la misma semana. Ninguna sesión, bloque o check-in fuera de ese intervalo SHALL contribuir a los totales ni a los contadores.

#### Scenario: Sesiones de otra semana quedan excluidas
- **WHEN** se solicita el resumen de una semana concreta
- **THEN** las sesiones anteriores al lunes o posteriores al domingo no aparecen en los contadores ni suman carga

#### Scenario: Fin de semana calculado desde el lunes
- **WHEN** `weekStart` es un lunes válido en formato `YYYY-MM-DD`
- **THEN** `weekEnd` es exactamente seis días después y el rango incluye lunes y domingo

### Requirement: Carga de lanzamientos completada
Los totales de bloques de lanzamiento e intentos SHALL calcularse únicamente con sesiones en estado `completada` dentro del rango semanal. Los bloques de sesiones `planificada` o `cancelada` MUST NOT sumar intentos ni bloques al resumen.

#### Scenario: Solo la sesión completada suma lanzamientos
- **WHEN** en la misma semana existen una sesión completada, una planificada y una cancelada, todas con bloques de lanzamiento
- **THEN** solo los intentos y bloques de la sesión completada se acumulan en el resumen

#### Scenario: Sesión completada de otra semana no suma
- **WHEN** existe una sesión completada con lanzamientos en la semana siguiente
- **THEN** sus intentos y bloques no se incluyen en el resumen de la semana consultada

### Requirement: Carga de fuerza completada
Los totales de bloques de fuerza, series y tonelaje SHALL calcularse únicamente con sesiones en estado `completada` dentro del rango semanal. Las sesiones `planificada` o `cancelada` MUST NOT aportar series ni tonelaje.

#### Scenario: Tonelaje solo de sesiones completadas
- **WHEN** hay bloques de fuerza en sesiones completadas, planificadas y canceladas de la misma semana
- **THEN** el tonelaje y las series mostrados corresponden solo a la sesión completada

#### Scenario: Semana sin sesiones completadas
- **WHEN** la semana solo contiene sesiones planificadas o canceladas
- **THEN** los totales de lanzamientos, series y tonelaje son cero

### Requirement: Contadores de sesiones sin canceladas
El resumen SHALL devolver `sessionCount` como la suma de sesiones planificadas y completadas, `plannedCount` como las planificadas y `completedCount` como las completadas. Las sesiones `cancelada` MUST NOT formar parte de ninguno de esos contadores.

#### Scenario: Conteo de una semana mixta
- **WHEN** la semana contiene dos sesiones completadas, una planificada y una cancelada
- **THEN** `completedCount` es 2, `plannedCount` es 1 y `sessionCount` es 3

#### Scenario: Semana solo con canceladas
- **WHEN** todas las sesiones de la semana están canceladas
- **THEN** `completedCount`, `plannedCount` y `sessionCount` son cero

### Requirement: Medias de check-in acotadas
Las medias de energía, sueño y agujetas SHALL calcularse con check-ins dentro del rango semanal. Los check-ins sin sesión (`sessionId IS NULL`) SHALL contar; los vinculados a una sesión SHALL contar solo si la sesión está `completada`.

#### Scenario: Check-in rápido incluido
- **WHEN** existe un check-in rápido sin sesión dentro de la semana
- **THEN** sus valores participan en las medias semanales

#### Scenario: Check-in de sesión no completada excluido
- **WHEN** un check-in está vinculado a una sesión planificada o cancelada
- **THEN** sus valores no participan en las medias semanales

#### Scenario: Check-in de otra semana excluido
- **WHEN** existe un check-in con fecha posterior al domingo de la semana consultada
- **THEN** no participa en las medias de esa semana

### Requirement: Presentación de carga completada
La ficha del atleta SHALL indicar que los totales de lanzamientos y tonelaje corresponden a carga completada y SHALL mostrar por separado sesiones planificadas y completadas. Las sesiones canceladas MUST NOT aparecer como volumen realizado.

#### Scenario: Tarjetas del resumen
- **WHEN** se muestra el resumen semanal de un atleta
- **THEN** las tarjetas de lanzamientos y tonelaje usan etiquetas de carga completada y la tarjeta de sesiones muestra `completedCount` con el desglose de planificadas y totales no cancelados

#### Scenario: Cabecera del resumen
- **WHEN** la semana tiene sesiones planificadas y completadas
- **THEN** la cabecera muestra `completedCount/sessionCount` sesiones completadas, sin incluir canceladas en el denominador

### Requirement: Verificación reproducible
El cambio SHALL poder verificarse con un escenario documentado que combine sesiones completadas, planificadas, canceladas y de otra semana, además de un check-in rápido y otro vinculado a una sesión no completada.

#### Scenario: Escenario de verificación
- **WHEN** se preparan una sesión completada en la semana actual, una planificada en la misma semana, una cancelada en la misma semana y una completada en la semana siguiente
- **THEN** solo la sesión completada de la semana actual suma carga, los contadores reflejan una planificada y una completada, y las medias solo incluyen el check-in rápido de la semana
