# Spec Delta

## Purpose

Administra las marcas personales (1RM) por atleta y ejercicio como base para la planificación de cargas.

## ADDED Requirements

### Requirement: Registro y actualización de 1RM
El sistema SHALL permitir registrar y actualizar el 1RM de cada ejercicio para cada atleta de forma independiente.

#### Scenario: Actualización de marca personal
- **WHEN** se introduce un nuevo valor de 1RM para un ejercicio
- **THEN** el sistema actualiza la marca base utilizada para los cálculos de porcentajes
