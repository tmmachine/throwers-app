# Spec Delta

## Purpose

Garantiza que el check-in diario de readiness sin sesión sea único por atleta y fecha, realizando un upsert y previniendo duplicados.

## ADDED Requirements

### Requirement: Unique daily readiness without session
The system SHALL ensure that a readiness log without an associated session is unique per athlete and date.

#### Scenario: Upsert readiness log
- **WHEN** an athlete submits a readiness check-in without a session for a date that already has a log
- **THEN** the existing log for that date and athlete is updated with the new values instead of creating a duplicate row.

#### Scenario: Database unique constraint
- **WHEN** migration runs or records are inserted
- **THEN** duplicate readiness logs without session for the same athlete and date are deduplicated, keeping the most recent one, and a unique constraint/index is enforced.
