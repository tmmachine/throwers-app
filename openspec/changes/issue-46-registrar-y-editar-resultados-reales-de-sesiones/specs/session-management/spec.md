# Spec Delta

## Purpose
Manages training sessions, workout planning, and actual result tracking for athletes.

## ADDED Requirements

### Requirement: Session Management and Workout Recording
The system SHALL allow viewing, creating, updating, and completing training sessions with associated throw and strength blocks.

#### Scenario: Edit session metadata and blocks
- **WHEN** user updates session details or modifies throw and strength blocks from the session detail page and saves
- **THEN** the system validates inputs, updates the session and its blocks transactionally, and renders the updated totals and marks.

#### Scenario: Mark session as completed
- **WHEN** user marks an existing session as completed
- **THEN** the session status is updated to completed while retaining all performance data.
