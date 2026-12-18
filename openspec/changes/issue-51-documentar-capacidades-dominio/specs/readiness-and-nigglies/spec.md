# Spec Delta

## Purpose

Controla el estado diario del atleta (check-in de bienestar) y registra molestias articulares o tendinosas para adaptar las cargas de entrenamiento.

## ADDED Requirements

### Requirement: Check-in diario de preparación
El sistema SHALL permitir registrar indicadores diarios de bienestar como sueño, energía, estrés y agujetas (readiness).

#### Scenario: Guardado de check-in rápido
- **WHEN** el atleta completa los valores de check-in diario
- **THEN** el sistema almacena el registro asociado a la fecha y al atleta

### Requirement: Registro de molestias (nigglies)
El sistema SHALL permitir registrar molestias físicas especificando zona, nivel de molestia y notas para monitorización de lesiones.

#### Scenario: Reporte de molestia articular
- **WHEN** se registra una molestia con su severidad
- **THEN** el sistema la añade al historial de seguimiento del atleta
