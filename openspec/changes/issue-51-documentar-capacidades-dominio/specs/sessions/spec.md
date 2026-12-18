# Spec Delta

## Purpose

Registra y gestiona las sesiones de entrenamiento de lanzamientos y fuerza/potencia para cada atleta.

## ADDED Requirements

### Requirement: Registro de sesiones de lanzamientos
El sistema SHALL permitir registrar sesiones específicas de lanzamientos detallando implemento, tipo de lanzamiento, número de lanzamientos, nulos, distancia máxima, RPE y notas.

#### Scenario: Guardado de bloque de lanzamientos
- **WHEN** se ingresan los datos de lanzamientos con un peso e implemento válidos
- **THEN** la sesión registra correctamente el bloque de lanzamientos asociado al atleta

### Requirement: Registro de sesiones de fuerza y potencia
El sistema SHALL permitir registrar bloques de fuerza y potencia detallando ejercicio, series, repeticiones, carga en kg o porcentaje de 1RM, y RPE.

#### Scenario: Guardado de bloque de fuerza
- **WHEN** se registran series y repeticiones con su respectiva carga
- **THEN** la sesión almacena el bloque de fuerza para el cálculo de tonelaje
