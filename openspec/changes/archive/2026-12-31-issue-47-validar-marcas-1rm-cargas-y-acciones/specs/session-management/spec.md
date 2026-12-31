# Spec Delta

## ADDED Requirements

### Requirement: Bloques porcentuales requieren 1RM en sesiones

Al crear o actualizar una sesión mediante `createSession` o `updateSession`, el servidor SHALL rechazar los bloques de fuerza con `loadMode = "percent"` cuando el atleta no tenga una marca 1RM registrada para ese ejercicio, de modo que no persista un bloque porcentual con `weightKg = null`.

#### Scenario: Bloque porcentual sin 1RM en sesión
- **WHEN** se intenta crear o actualizar una sesión con un bloque de fuerza en modo `percent` para un ejercicio sin 1RM registrada del atleta
- **THEN** la acción rechaza el guardado con un error controlado sin escribir la sesión ni sus bloques

#### Scenario: Bloque porcentual con 1RM disponible
- **WHEN** el atleta tiene 1RM registrada para el ejercicio y se crea o actualiza un bloque en modo `percent` con un porcentaje válido
- **THEN** la acción guarda el bloque con `weightKg` calculado mediante `percentToKg` usando el 1RM del atleta
