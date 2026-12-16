# Design

## Context

El proyecto utiliza un flujo riguroso basado en OpenSpec, hooks locales y GitHub Actions. Los errores comunes y su solución residen en `AGENTS.md`. Ver propuesta para la motivación de trasladar esta sección al `README.md`.

## Goals / Non-Goals

**Goals:**
- Proporcionar una guía clara y autónoma en el `README.md` para resolver los 4 problemas principales del ecosistema del proyecto.

**Non-Goals:**
- Modificar el comportamiento de la aplicación, scripts de automatización o workflows existentes.

## Decisions

- **Ubicación:** Añadir la sección de solución de problemas al final del `README.md` para mantener la lectura principal limpia y ofrecer soporte a los desarrolladores con problemas.
- **Formato:** Formato de preguntas/problemas frecuentes con comandos exactos en bloques de código.

## Risks / Trade-offs

- [Riesgo] Desactualización de los comandos si cambian los scripts del proyecto. → Mitigación: Mantener los comandos alineados con `package.json` y los scripts oficiales.
