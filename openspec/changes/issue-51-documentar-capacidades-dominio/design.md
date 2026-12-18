# Design

## Context

El proyecto utiliza OpenSpec para documentar la especificación de comportamiento del sistema. Actualmente, `openspec/specs/` carece de especificaciones para las capacidades de dominio principales (`athletes`, `sessions`, `training-metrics`, `athlete-maxes`, `readiness-and-nigglies`, `weekly-summary`). Ver proposal.md - Why.

## Goals / Non-Goals

**Goals:**
- Definir especificaciones claras y estructuradas en OpenSpec que reflejen el comportamiento actual del dominio de lanzamientos y fuerza.
- Cumplir estrictamente con la validación de OpenSpec (`openspec validate`).

**Non-Goals:**
- Modificar el código de producción de la aplicación.
- Cambiar la lógica de negocio actual ni implementar nuevas características en esta fase.

## Decisions

- **Estructura de specs**: Se han creado 6 carpetas bajo `openspec/specs/` (representadas en el change mediante sus delta specs) que cubren de forma cohesiva los dominios funcionales identificados en el código y esquemas (`athletes`, `sessions`, `training-metrics`, `athlete-maxes`, `readiness-and-nigglies`, `weekly-summary`), siguiendo la estructura establecida en `openspec/config.yaml`.

## Risks / Trade-offs

- [Desfase temporal entre documentación y código] → Mitigación: Las specs se basan estrictamente en la inspección de `src/db/schema.ts`, `src/lib/` y componentes existentes sin asumir comportamientos futuros.
