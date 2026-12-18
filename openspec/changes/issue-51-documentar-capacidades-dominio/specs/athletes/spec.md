# Spec Delta

## Purpose

Define y gestiona los atletas registrados en la aplicación para permitir instalaciones multi-atleta con aislamiento de datos por atleta.

## ADDED Requirements

### Requirement: Registro de atletas
El sistema SHALL permitir registrar atletas con su nombre y opcionalmente categoría u otras propiedades básicas.

#### Scenario: Creación exitosa de atleta
- **WHEN** se proporciona un nombre válido de atleta
- **THEN** el sistema persiste el atleta y lo muestra en el selector de la instalación

### Requirement: Selección activa de atleta
El sistema SHALL permitir cambiar el atleta activo para filtrar las sesiones, marcas y métricas mostradas en la interfaz.

#### Scenario: Cambio de atleta activo
- **WHEN** el usuario selecciona un atleta diferente en el selector superior
- **THEN** la vista se actualiza mostrando exclusivamente los datos asociados a ese atleta
