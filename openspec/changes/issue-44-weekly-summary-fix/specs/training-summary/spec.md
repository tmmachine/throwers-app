# Spec Delta

## Purpose

Define el comportamiento del resumen semanal de entrenamiento de los atletas, asegurando que las métricas de carga y volumen reflejen estrictamente las sesiones completadas dentro del rango semanal de lunes a domingo.

## ADDED Requirements

### Requirement: Rango semanal cerrado de fechas
El sistema SHALL calcular el resumen semanal considerando únicamente las fechas comprendidas entre el lunes (`weekStart`) y el domingo (`weekEnd`) de la semana seleccionada, excluyendo cualquier sesión, registro de carga o check-in fuera de dicho intervalo.

#### Scenario: Sesiones de semanas futuras o pasadas son excluidas
- **WHEN** se solicita el resumen semanal de una semana específica
- **THEN** las sesiones con fechas anteriores al lunes o posteriores al domingo no se incluyen en el cálculo ni en el conteo de la semana.

### Requirement: Restricción de carga a sesiones completadas
El sistema SHALL sumar volumen de carga (bloques de lanzamiento, intentos, series, tonelaje) únicamente para las sesiones cuyo estado sea `completada`. Las sesiones `planificada` o `cancelada` no deben aportar carga real al volumen semanal.

#### Scenario: Sesiones planificadas o canceladas no suman tonelaje ni lanzamientos
- **WHEN** existen sesiones planificadas o canceladas en la semana actual junto con sesiones completadas
- **THEN** solo el tonelaje, número de lanzamientos y series de las sesiones completadas se acumulan en los totales de carga de la semana.

### Requirement: Conteo y filtrado de sesiones en el resumen
El sistema SHALL excluir las sesiones canceladas de los contadores y listados del resumen semanal, y distinguir entre sesiones completadas y planificadas sin contabilizar estas últimas como completadas.

#### Scenario: Sesiones canceladas no aparecen como volumen realizado
- **WHEN** una sesión está marcada como cancelada en la semana
- **THEN** no se contabiliza como sesión realizada ni infla los contadores de entrenamiento.
