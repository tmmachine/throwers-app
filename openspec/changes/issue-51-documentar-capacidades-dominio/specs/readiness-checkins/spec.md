# Spec Delta

## Purpose

Definir la captura y presentación de check-ins de readiness: check-in rápido diario desde la ficha del atleta y check-in vinculado a una sesión. La unicidad y el upsert se rigen por `unique-daily-readiness`; las medias semanales, por `training-summary`.

## ADDED Requirements

### Requirement: Check-in rápido diario
La ficha del atleta SHALL ofrecer un formulario «Check-in rápido» con energía obligatoria en escala 1-5, calidad del sueño 1-5, agujetas 1-5 y notas opcionales de hasta 1000 caracteres, enviando la fecha local actual. `saveReadiness` MUST exigir sesión válida, guardar el registro sin `sessionId` y actualizarlo mediante upsert según `unique-daily-readiness`.

#### Scenario: Guardar check-in rápido
- **WHEN** el usuario envía energía 4, sueño 3, agujetas 2 y notas desde la ficha del atleta
- **THEN** se crea o actualiza un único check-in rápido para ese atleta y la fecha local actual

#### Scenario: Actualizar el check-in del día
- **WHEN** el atleta guarda un segundo check-in rápido el mismo día
- **THEN** se actualiza el registro existente con los nuevos valores sin crear otra fila

#### Scenario: Energía ausente
- **WHEN** se invoca `saveReadiness` sin un valor de energía válido
- **THEN** la acción no crea ni modifica check-ins

### Requirement: Check-in vinculado a una sesión
El detalle de una sesión SHALL ofrecer un formulario «Check-in de la sesión» con horas de sueño (0-24), peso corporal (20-250 kg), energía 1-5, calidad del sueño 1-5, estrés 1-5, agujetas 1-5 y notas. `saveReadiness` SHALL guardar o actualizar el check-in asociado a esa sesión y su fecha, conservando la unicidad por `session_id`.

#### Scenario: Guardar check-in de sesión
- **WHEN** el usuario envía el check-in desde el detalle de una sesión completada con la fecha de la sesión
- **THEN** se crea un check-in vinculado a esa sesión y fecha con los valores indicados

#### Scenario: Actualizar check-in de sesión
- **WHEN** ya existe un check-in para la sesión y el usuario guarda nuevos valores
- **THEN** se actualiza el mismo registro sin crear un duplicado

#### Scenario: Fecha de sesión por defecto
- **WHEN** el formulario de sesión se envía sin fecha explícita
- **THEN** la acción usa la fecha local actual como fecha del check-in

### Requirement: Presentación del último check-in
La ficha del atleta SHALL mostrar el último check-in por fecha descendente con fecha, energía, sueño y agujetas, o no mostrar bloque si nunca hubo check-in. El detalle de sesión SHALL precargar el check-in existente de esa sesión en el formulario y cambiar el botón entre «Guardar check-in» y «Actualizar check-in».

#### Scenario: Último check-in visible
- **WHEN** el atleta tiene varios check-ins en fechas distintas
- **THEN** la ficha muestra el de fecha más reciente con sus valores de energía, sueño y agujetas

#### Scenario: Sesión sin check-in
- **WHEN** el usuario abre una sesión sin check-in guardado
- **THEN** el formulario aparece vacío con los valores por defecto y el botón «Guardar check-in»

### Requirement: Relación con las specs existentes
`readiness-checkins` SHALL remitir la unicidad, migración y deduplicación de check-ins rápidos a `unique-daily-readiness` y el cálculo de medias semanales con check-ins elegibles a `training-summary`. Esta capability MUST NOT redefinir esas reglas.

#### Scenario: Guardado repetido en la misma fecha
- **WHEN** se guarda dos veces un check-in rápido del mismo atleta y fecha
- **THEN** el resultado es una única fila con el último valor conforme a `unique-daily-readiness`

#### Scenario: Media semanal de agujetas
- **WHEN** se consulta el resumen de la semana en la ficha del atleta
- **THEN** la media de agujetas considera solo check-ins elegibles según `training-summary`
