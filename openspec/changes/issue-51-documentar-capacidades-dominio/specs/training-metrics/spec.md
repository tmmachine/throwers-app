# Spec Delta

## Purpose

Calcula métricas clave de entrenamiento como tonelaje, 1RM estimado y conversión de porcentajes a kilogramos según las marcas del atleta.

## ADDED Requirements

### Requirement: Cálculo de tonelaje
El sistema SHALL calcular el tonelaje total de los bloques de fuerza multiplicando el peso levantado por el número de repeticiones de cada serie completada.

#### Scenario: Cálculo automático de tonelaje
- **WHEN** se consultan las métricas de una sesión de fuerza
- **THEN** el sistema retorna la sumatoria de (series * repeticiones * peso)

### Requirement: Estimación de 1RM y porcentajes
El sistema SHALL estimar el 1RM a partir de cargas y repeticiones y calcular los kilos correspondientes a porcentajes de entrenamiento.

#### Scenario: Conversión de porcentaje a kilos
- **WHEN** se selecciona un porcentaje de 1RM (ej. 80%) para un ejercicio con 1RM conocido
- **THEN** el sistema calcula el peso en kg redondeado al incremento disponible
