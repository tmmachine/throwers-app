# Spec Delta

## Purpose

Proporciona funciones robustas para el cálculo de la fecha y semana actual en la zona horaria local configurada, asegurando que los formularios y registros coincidan con el día civil del usuario.

## ADDED Requirements

### Requirement: Local date calculation
The system SHALL compute current ISO dates and start of week using the configured local timezone rather than UTC.

#### Scenario: Date calculation in local timezone
- **WHEN** a user or server requests the current date via `todayISO()` during early morning hours in Europe/Madrid
- **THEN** the returned date corresponds to the local calendar date in Europe/Madrid rather than the UTC date.

#### Scenario: Start of week calculation
- **WHEN** `startOfWeekISO()` is called
- **THEN** it returns the Monday of the current week according to the local timezone.
